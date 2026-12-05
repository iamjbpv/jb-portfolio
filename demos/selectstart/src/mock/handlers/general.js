/*
 * HomeController, UserController (/profile/*), TagController, CountryController,
 * LanguageController, FileController, GeneralController::contact.
 *
 * Also exports user serializers used by auth.js and by the page shell:
 *   authPayload(id)              -> AuthController::getAuth
 *   serializeProfile(id, viewer) -> UserController::show   (<meta name="profile">)
 *   serializeSettings(id, viewer)-> UserController::show2  (settings page)
 */
import { db, currentUser } from '../db.js';
import { route, abort, respond, paginate, sortBy, like, validationError, toBool } from '../http.js';
import { pickCols, userWith, userFull, country, tagsFor, hasRole, storeUpload } from '../serialize.js';

// ------------------------------------------------------------------ small helpers

/** MySQL AVG() on an int column: null when no rows, otherwise a DECIMAL string like "4.5000". */
export function avgStr(rows, col = 'rating') {
  const vals = rows.map((r) => r[col]).filter((v) => v != null && v !== '');
  if (!vals.length) return null;
  return (vals.reduce((s, v) => s + Number(v), 0) / vals.length).toFixed(4);
}
const avgOr0 = (rows) => avgStr(rows) || 0; // PHP: ->avg('rating') ?: 0

const liveUsers = () => db.table('users').filter((u) => !u.deleted_at);

/** Users of a list of ids, excluding soft-deleted ones. */
const userRow = (id) => {
  const u = db.find('users', id);
  return u && !u.deleted_at ? u : null;
};

// relation counts used across controllers
const followersCount = (uid) => db.count('user_follows', { profile_id: uid });
const profileReviews = (uid) => db.where('profile_revs', (r) => r.profile_id == uid && r.parent_id == null); // eslint-disable-line eqeqeq
const servicesCount = (uid) => db.count('services', { user_id: uid });

/** Simplified App\Rules\NotInStopWords */
function hasStopWord(value, category) {
  if (!value || typeof value !== 'string') return false;
  const types = category === 'user' ? ['user', 'username'] : ['content', 'topic'];
  const words = db.where('stop_words', (w) => types.includes(w.type)).map((w) => String(w.word).trim().toLowerCase()).filter(Boolean);
  let text = value;
  try {
    const j = JSON.parse(value);
    if (j && typeof j === 'object') {
      const parts = [];
      const walk = (o, k) => {
        if (typeof o === 'string') {
          if (!['type', 'url', 'version'].includes(k)) parts.push(o.replace(/<[^>]*>/g, ''));
        } else if (o && typeof o === 'object') Object.entries(o).forEach(([kk, v]) => walk(v, kk));
      };
      walk(j);
      text = parts.join(' ');
    }
  } catch (e) {
    /* plain text */
  }
  text = text.replace(/<[^>]*>/g, '').toLowerCase();
  return words.some((w) => {
    if (category === 'user') return w.length <= 2 ? text === w : text.includes(w);
    return new RegExp(`(?:\\b|_)${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\b|_)`, 'iu').test(text);
  });
}
export const stopWordMessage = (attr, category) =>
  category === 'user' ? `The ${attr} contains a reserved or prohibited username.` : `The ${attr} contains prohibited or inappropriate words.`;
export { hasStopWord };

/** Carbon::parse($v)->setTimezone('Asia/Manila')->format(...) (app timezone is Asia/Manila). */
function manila(v, withDate) {
  if (v == null || v === '' || v === 0) return null;
  const s = String(v);
  if (!withDate && /^\d{1,2}:\d{2}(:\d{2})?$/.test(s)) return s.length === 5 ? `${s}:00` : s;
  // a bare date / datetime without zone is already Manila local time
  if (/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}(:\d{2})?)?$/.test(s)) return withDate ? (s.length === 10 ? `${s} 00:00:00` : s) : s.slice(11) || '00:00:00';
  const d = new Date(s);
  if (isNaN(d)) return s;
  const m = new Date(d.getTime() + 8 * 3600 * 1000).toISOString(); // UTC+8, no DST
  return withDate ? `${m.slice(0, 10)} ${m.slice(11, 19)}` : m.slice(11, 19);
}

// ------------------------------------------------------------------ user relations

/** User::languages() (select name,id). NB the PHP relation has its pivot keys swapped; the seed stores them naturally. */
function languagesOf(uid) {
  return db
    .where('user_languages', { user_id: uid })
    .map((p) => {
      const l = db.find('languages', p.language_id);
      return l ? { name: l.name, id: l.id, pivot: { language_id: Number(uid), user_id: l.id } } : null;
    })
    .filter(Boolean);
}
const SOCIAL_COLS = ['user_id', 'facebook', 'twitter', 'youtube', 'instagram', 'twitch', 'discord_server', 'discord_id', 'tiktok', 'website'];
const socialsOf = (uid) => pickCols(db.find('user_socials', uid), SOCIAL_COLS);
function infoOf(uid) {
  const i = db.find('user_infos', uid);
  return i ? { ...i, country: country(i.country_id) } : null;
}
const galleryOf = (uid) => db.where('user_galleries', { user_id: uid }).map((g) => ({ ...g }));
const coverOf = (uid) => {
  const g = db.first('user_galleries', (r) => r.user_id == uid && toBool(r.is_cover)); // eslint-disable-line eqeqeq
  return g ? { ...g } : null;
};
const rolesSlugs = (uid) => db.where('user_roles', { user_id: uid }).map((r) => db.find('roles', r.role_id)?.slug).filter(Boolean);

/** AuthController::getAuth – User::with('languages','days','availTime') + roles (slug array). */
export function authPayload(uid) {
  const u = userRow(uid);
  if (!u) return null;
  return {
    ...userFull(u),
    languages: languagesOf(uid),
    days: db.find('user_days', uid) ? { ...db.find('user_days', uid) } : null,
    avail_time: db.where('user_times', { user_id: uid }).map((t) => ({ ...t })),
    roles: rolesSlugs(uid),
  };
}

/** Review row (ProfileRev / GroupRev) with recursive replies + user + upvotes_count ($with / $withCount). */
function revTree(table, upTable, upFk, row, viewer, depth = 0) {
  const out = {
    ...row,
    upvotes_count: db.count(upTable, { [upFk]: row.id }),
    replies: db.where(table, { parent_id: row.id }).map((r) => revTree(table, upTable, upFk, r, viewer, depth + 1)),
    user: userWith(row.user_id, ['username', 'id', 'state']),
  };
  return out;
}
const upvoted = (upTable, upFk, id, viewer) => (viewer ? db.exists(upTable, { [upFk]: id, user_id: viewer.id }) : null);

/** UserController::show($id) – the profile page payload. */
export function serializeProfile(uid, viewer = currentUser()) {
  const u = userRow(uid);
  if (!u) return null;
  const reviews = profileReviews(uid);
  const teams = db
    .where('group_members', { user_id: uid, status: 'member' })
    .map((m) => {
      const g = db.find('groups', m.group_id);
      if (!g) return null;
      const greviews = db.where('group_revs', (r) => r.group_id == g.id && r.parent_id == null); // eslint-disable-line eqeqeq
      return {
        ...g,
        followers_count: db.count('group_follows', { group_id: g.id }),
        rating: avgOr0(greviews),
        pivot: { user_id: Number(uid), group_id: g.id },
        members: db
          .where('group_members', { group_id: g.id, status: 'member' })
          .map((gm) => {
            const mu = userRow(gm.user_id);
            return mu ? { ...userFull(mu), pivot: { group_id: g.id, user_id: mu.id, status: gm.status, role: gm.role } } : null;
          })
          .filter(Boolean),
        reviews: greviews.map((r) => revTree('group_revs', 'group_rev_upvotes', 'group_rev_id', r)),
      };
    })
    .filter(Boolean);
  const followers = db
    .where('user_follows', { profile_id: uid })
    .map((f) => {
      const fu = userRow(f.user_id);
      if (!fu) return null;
      return {
        ...userWith(fu, ['username', 'id', 'state']),
        followers_count: followersCount(fu.id),
        services_count: servicesCount(fu.id),
        pivot: { profile_id: Number(uid), user_id: fu.id },
      };
    })
    .filter(Boolean)
    .sort(() => Math.random() - 0.5); // inRandomOrder()
  const desc = db.find('user_descriptions', uid);
  return {
    ...userFull(u),
    followers_count: followers.length,
    reviews_count: reviews.length,
    socials: socialsOf(uid),
    description: desc ? { ...desc } : null,
    info: infoOf(uid),
    gallery: galleryOf(uid),
    teams,
    followers,
    rating: avgStr(reviews),
    followed: viewer ? db.exists('user_follows', { profile_id: uid, user_id: viewer.id }) : null,
    reviewed: viewer ? reviews.some((r) => r.user_id == viewer.id) : null, // eslint-disable-line eqeqeq
  };
}

/** UserController::show2($id) – the settings page payload. */
export function serializeSettings(uid, viewer = currentUser()) {
  const u = userRow(uid);
  if (!u) return null;
  const reviews = profileReviews(uid);
  const posts = db.where('posts', { user_id: uid });
  const coms = db.where('post_coms', { user_id: uid });
  const counts = {
    followers_count: followersCount(uid),
    reviews_count: reviews.length,
    topics_count: posts.filter((p) => p.type === 'topic').length,
    videos_count: posts.filter((p) => p.type === 'video').length,
    events_count: posts.filter((p) => p.type === 'event').length,
    lfg_count: posts.filter((p) => p.type === 'lfg').length,
    comments_count: coms.filter((c) => c.parent_id == null).length,
    replies_count: coms.filter((c) => c.parent_id != null).length,
  };
  const desc = db.find('user_descriptions', uid);
  const days = db.find('user_days', uid);
  const notif = db.find('user_notifs', uid);
  const details = userFull(u).details;
  return {
    ...userFull(u),
    ...counts,
    socials: socialsOf(uid),
    description: desc ? { ...desc } : null,
    info: infoOf(uid),
    days: days ? { ...days } : null,
    languages: languagesOf(uid),
    notif: notif ? { ...notif } : null,
    gallery: galleryOf(uid),
    avail_time: db.where('user_times', { user_id: uid }).map((t) => ({ ...t })),
    rating: avgStr(reviews),
    level: details?.level ?? 0,
    totalActivities: Object.values(counts).reduce((s, v) => s + v, 0),
    followed: viewer ? db.exists('user_follows', { profile_id: uid, user_id: viewer.id }) : null,
    reviewed: viewer ? reviews.some((r) => r.user_id == viewer.id) : null, // eslint-disable-line eqeqeq
  };
}

// ------------------------------------------------------------------ content serializers (HomeController)

const BOARD_TAG_COLS = ['id', 'name', 'display', 'txt_color', 'bg_color'];
/** Board::reviews(): posts of type review tagged with the board's filter tag. */
const boardReviews = (b) => {
  const ids = db.where('post_tags', { tag_id: b.filter }).map((p) => p.post_id);
  return db.where('posts', (p) => p.type === 'review' && ids.some((i) => i == p.id)); // eslint-disable-line eqeqeq
};
const serviceReviews = (sid) => db.where('service_revs', (r) => r.service_id == sid && r.parent_id == null); // eslint-disable-line eqeqeq

/** Service + $with user + tags (all columns, with pivot) + reviews_count / upvotes_count + rating. */
function serviceRow(s, { upvotes = false } = {}) {
  const reviews = serviceReviews(s.id);
  const o = { ...s };
  if (upvotes) o.upvotes_count = db.count('service_upvotes', { service_id: s.id });
  o.reviews_count = reviews.length;
  o.rating = avgOr0(reviews);
  o.user = userWith(s.user_id);
  o.tags = tagsFor('service_tags', 'service_id', s.id);
  return o;
}

/** Post with withCount(upvotes, comments) + with(user, time, days, country, availTime). */
function postRow(p) {
  const times = db.where('post_times', { post_id: p.id }).map((t) => pickCols(t, ['post_id', 'start', 'end']));
  const days = db.find('post_days', p.id);
  return {
    ...p,
    upvotes_count: db.count('post_upvotes', { post_id: p.id }),
    comments_count: db.count('post_coms', (c) => c.post_id == p.id && c.parent_id == null), // eslint-disable-line eqeqeq
    user: userWith(p.user_id),
    time: times[0] || null,
    days: days ? pickCols(days, ['friday', 'monday', 'post_id', 'saturday', 'sunday', 'thursday', 'tuesday', 'wednesday']) : null,
    country: country(p.country_id),
    avail_time: times,
  };
}

const tagIdsMatching = (term) => db.where('tags', (t) => like(t.name, term) || like(t.display, term)).map((t) => t.id);
const hasTagIn = (pivot, fk, id, tagIds) => db.exists(pivot, (r) => r[fk] == id && tagIds.includes(r.tag_id)); // eslint-disable-line eqeqeq

// ------------------------------------------------------------------ middleware helpers
const requireVerified = (user) => {
  if (!user.email_verified_at) abort(403, 'Your email address is not verified.');
};
/** owner:profile_rev – author, admin or moderator. */
const ownProfileRev = (req) => {
  const r = db.find('profile_revs', req.params.id);
  if (!r || (r.user_id != req.user.id && !hasRole(req.user, 'moderator'))) abort(403, 'unauthorize'); // eslint-disable-line eqeqeq
  return r;
};

// ================================================================== HomeController

route.get('/sidepanel', () => {
  const ads = db.table('advertisements').map((a) => ({ ...a }));

  // boards (type game) with reviews, ordered by their latest review's updated_at (asc), first 6
  const boards = db
    .where('boards', { type: 'game' })
    .map((b) => ({ b, reviews: boardReviews(b) }))
    .filter((x) => x.reviews.length)
    .map((x) => ({ ...x, latest: sortBy(x.reviews, 'created_at', 'desc')[0].updated_at }))
    .sort((x, y) => (x.latest > y.latest ? 1 : x.latest < y.latest ? -1 : 0))
    .slice(0, 6)
    .map((x) => ({ ...x.b, rating: avgOr0(x.reviews) }));

  const services = sortBy(db.table('services'), 'created_at', 'desc').slice(0, 6).map((s) => serviceRow(s));

  const influencers = liveUsers()
    .filter((u) => toBool(db.find('user_details', u.id)?.is_influencer))
    .sort(() => Math.random() - 0.5)
    .slice(0, 5)
    .map((u) => ({ ...userFull(u), followers_count: followersCount(u.id), services_count: servicesCount(u.id), gallery: galleryOf(u.id) }));

  const groups = sortBy(db.table('groups'), 'created_at', 'desc')
    .slice(0, 3)
    .map((g) => {
      const rv = db.where('group_revs', (r) => r.group_id == g.id && r.parent_id == null); // eslint-disable-line eqeqeq
      return { ...g, reviews_count: rv.length, rating: avgOr0(rv) };
    });

  return { ads, services, influencers, boards, groups };
});

route.get('/search', (req) => {
  const term = req.query.term ?? '';
  const tagIds = tagIdsMatching(term);
  const boards = db
    .where('boards', (b) => like(b.title, term) || hasTagIn('board_tags', 'board_id', b.id, tagIds))
    .map((b) => ({ ...b, rating: avgOr0(boardReviews(b)), tags: tagsFor('board_tags', 'board_id', b.id, BOARD_TAG_COLS) }));
  const influencers = liveUsers()
    .filter((u) => like(u.username, term) || like(u.email, term))
    .map((u) => userFull(u));
  return { influencers, boards };
});

route.get('/search/topics', (req) => {
  const term = req.query.term ?? '';
  const tagIds = tagIdsMatching(term);
  const posts = db.where('posts', (p) => like(p.title, term) || hasTagIn('post_tags', 'post_id', p.id, tagIds));
  const page = paginate(posts, req.query.page, 12, '/search/topics');
  page.data = page.data.map(postRow);
  return page;
});

route.get('/search/services', (req) => {
  const term = req.query.term ?? '';
  const tagIds = tagIdsMatching(term);
  const services = db.where('services', (s) => like(s.title, term) || hasTagIn('service_tags', 'service_id', s.id, tagIds));
  const page = paginate(services, req.query.page, 12, '/search/services');
  page.data = page.data.map((s) => serviceRow(s, { upvotes: true }));
  return page;
});

// ================================================================== /profile (UserController)

route.put('/profile/follow/{id}', (req) => {
  db.toggle('user_follows', { profile_id: Number(req.params.id), user_id: req.user.id });
  return true;
}, { auth: true });

route.put('/profile/description', (req) => {
  const content = req.input('content');
  if (!content) validationError({ content: ['The content field is required.'] });
  if (hasStopWord(content, 'content')) validationError({ content: [stopWordMessage('content', 'content')] });
  db.upsert('user_descriptions', { user_id: req.user.id }, { content });
  return true;
}, { auth: true });

route.get('/profile/influencer', (req) => {
  const { country: countryName, withService } = req.query;
  const sortKey = String(req.query.sort || 'updated_at').split('.').pop(); // UI sends "users.updated_at"
  let rows = liveUsers()
    .filter((u) => toBool(db.find('user_details', u.id)?.is_influencer))
    .map((u) => ({
      ...userFull(u),
      followers_count: followersCount(u.id),
      reviews_count: profileReviews(u.id).length,
      services_count: servicesCount(u.id),
    }));
  if (countryName && countryName !== 'All')
    rows = rows.filter((u) => like(country(db.find('user_infos', u.id)?.country_id)?.name, countryName));
  if (withService === 'true') rows = rows.filter((u) => u.services_count > 0);
  rows = sortBy(rows, sortKey, 'desc');
  const page = paginate(rows, req.query.page, 12, '/profile/influencer');
  page.data = page.data.map((u) => ({ ...u, rating: avgOr0(profileReviews(u.id)), cover: coverOf(u.id) }));
  return page;
});

route.put('/profile/influencer', (req) => {
  const d = db.find('user_details', req.user.id);
  const info = db.find('user_infos', req.user.id) || {};
  let flag = 0;
  if (!toBool(d?.is_influencer)) {
    const complete = ['bdate', 'desc', 'gender', 'country_id', 'contact_number'].every((k) => info[k] != null);
    flag = complete ? 1 : 0;
  }
  db.upsert('user_details', { user_id: req.user.id }, { is_influencer: flag });
  return true;
}, { auth: true });

route.put('/profile/security', (req) => {
  const { email, old_password: oldPw, password, confirm_password: confirm } = req.body;
  const errors = {};
  if (!email) errors.email = ['The email field is required.'];
  else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errors.email = ['The email must be a valid email address.'];
  else if (db.exists('users', (u) => u.id != req.user.id && String(u.email).toLowerCase() === String(email).toLowerCase())) // eslint-disable-line eqeqeq
    errors.email = ['The email has already been taken.'];
  if (!oldPw) errors.old_password = ['The old password field is required.'];
  else if (String(oldPw).length < 8) errors.old_password = ['The old password must be at least 8 characters.'];
  if (Object.keys(errors).length) validationError(errors);

  if (oldPw !== req.user.password) return respond({ errors: { old_password: ['invalid password'] } }, 400);
  const data = { email };
  if (password) {
    if (password !== confirm) return respond({ errors: { confirm_password: ["password does't match"] } }, 400);
    data.password = password;
  }
  db.update('users', { id: req.user.id }, data);
  return true;
}, { auth: true });

route.put('/profile/socials', (req) => {
  db.upsert('user_socials', { user_id: req.user.id }, { ...(req.body.socials || {}) });
  return true;
}, { auth: true });

route.put('/profile/notif', (req) => {
  const n = {};
  for (const [k, v] of Object.entries(req.body.notif || {})) n[k] = typeof v === 'boolean' ? (v ? 1 : 0) : v;
  db.upsert('user_notifs', { user_id: req.user.id }, n);
  return true;
}, { auth: true });

route.put('/profile/gallery/{id}', (req) => {
  const uid = Number(req.params.id); // PHP uses the route id for user_id
  const cover = req.body.cover ?? 0;
  const rows = [];
  (req.body.data || []).forEach((v, key) => {
    let src = null;
    if (v && typeof v === 'object' && !v.__file) src = v.src || null; // existing image {src}
    else src = storeUpload(v); // new image (data url / file)
    if (!src) return; // ImageTrait::parse failure -> skipped
    rows.push({ src, is_cover: key == cover ? 1 : 0 }); // eslint-disable-line eqeqeq
  });
  db.remove('user_galleries', { user_id: uid });
  rows.forEach((r) => db.insert('user_galleries', { user_id: uid, ...r }));
  return true;
}, { auth: true });

route.post('/profile/photo/update', (req) => {
  const photo = storeUpload(req.body.photo);
  if (photo) db.upsert('user_details', { user_id: req.user.id }, { photo });
  // User::with(['details','info','languages','days','availTime']) + roles
  return { ...authPayload(req.user.id), info: infoOf(req.user.id) };
}, { auth: true });

// ---- reviews
route.get('/profile/review/{id}', (req) => {
  const viewer = req.user;
  const sort = req.query.sort || 'updated_at';
  let rows = profileReviews(req.params.id).map((r) => ({
    ...revTree('profile_revs', 'profile_rev_upvotes', 'profile_rev_id', r),
    replies_count: db.count('profile_revs', { parent_id: r.id }),
  }));
  rows = sortBy(rows, sort, 'desc');
  const page = paginate(rows, req.query.page, 12, `/profile/review/${req.params.id}`);
  page.data = page.data.map((r) => ({
    ...r,
    upvoted: upvoted('profile_rev_upvotes', 'profile_rev_id', r.id, viewer),
    replies: r.replies.map((x) => ({ ...x, upvoted: upvoted('profile_rev_upvotes', 'profile_rev_id', x.id, viewer) })),
  }));
  return page;
});

route.put('/profile/review/upvote/{id}', (req) => {
  db.toggle('profile_rev_upvotes', { profile_rev_id: Number(req.params.id), user_id: req.user.id });
  return true;
}, { auth: true });

route.post('/profile/review/{id}', (req) => {
  requireVerified(req.user);
  const row = { user_id: req.user.id, profile_id: Number(req.params.id), parent_id: null, rating: null, content: req.body.content ?? null, state: 'public' };
  if (req.body.parent_id != null) row.parent_id = Number(req.body.parent_id);
  if (req.body.rating != null) row.rating = Number(req.body.rating);
  db.insert('profile_revs', row);
  return true;
}, { auth: true });

route.put('/profile/review/{id}', (req) => {
  ownProfileRev(req);
  db.update('profile_revs', { id: req.params.id }, { content: req.body.content });
  return true;
}, { auth: true });

route.delete('/profile/review/{id}', (req) => {
  ownProfileRev(req);
  db.remove('profile_revs', { id: req.params.id });
  return true;
}, { auth: true });

// ---- settings
const INFO_COLS = ['f_name', 'bdate', 'desc', 'gender', 'country_id', 'display_email', 'contact_number', 'public_email_address'];
const DETAIL_COLS = ['is_influencer', 'is_verified', 'type', 'photo', 'badge_id', 'group_id', 'level'];

function saveAvailTime(uid, list) {
  if (!Array.isArray(list)) return;
  db.remove('user_times', { user_id: uid });
  list.forEach((t) => db.insert('user_times', { user_id: uid, start: manila(t?.start, false), end: manila(t?.end, false) }));
}
const tiny = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, typeof v === 'boolean' ? (v ? 1 : 0) : v]));

route.put('/profile/information', (req) => {
  const uid = req.user.id;
  const { username } = req.body;
  const info = { ...(req.body.info || {}) };
  const errors = {};
  if (!username) errors.username = ['The username field is required.'];
  else if (String(username).length > 64) errors.username = ['The username may not be greater than 64 characters.'];
  else if (db.exists('users', (u) => u.id != uid && String(u.username).toLowerCase() === String(username).toLowerCase())) // eslint-disable-line eqeqeq
    errors.username = ['The username has already been taken.'];
  else if (hasStopWord(username, 'user')) errors.username = [stopWordMessage('username', 'user')];
  if (hasStopWord(info.desc, 'content')) errors['info.desc'] = [stopWordMessage('info.desc', 'content')];
  if (hasStopWord(info.f_name, 'content')) errors['info.f_name'] = [stopWordMessage('info.f_name', 'content')];
  if (Object.keys(errors).length) validationError(errors);

  db.upsert('user_details', { user_id: uid }, pickKnown(req.body.details, DETAIL_COLS));
  if ('bdate' in info) info.bdate = manila(info.bdate, true)?.slice(0, 10) ?? null; // `date` column keeps Y-m-d only
  saveAvailTime(uid, req.body.avail_time);
  db.upsert('user_infos', { user_id: uid }, pickKnown(info, INFO_COLS));
  db.update('users', { id: uid }, { username });
  return serializeSettings(uid, req.user);
}, { auth: true });

route.put('/profile/creator-information', (req) => {
  const uid = req.user.id;
  const info = { ...(req.body.info || {}) };
  const errors = {};
  const pub = info.public_email_address;
  if (!pub) errors['info.public_email_address'] = ['The info.public email address field is required.'];
  else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(pub)) errors['info.public_email_address'] = ['The info.public email address must be a valid email address.'];
  else if (db.exists('user_infos', (i) => i.user_id != uid && i.public_email_address === pub)) // eslint-disable-line eqeqeq
    errors['info.public_email_address'] = ['The info.public email address has already been taken.'];
  if (hasStopWord(info.desc, 'content')) errors['info.desc'] = [stopWordMessage('info.desc', 'content')];
  if (Object.keys(errors).length) validationError(errors);

  db.upsert('user_infos', { user_id: uid }, pickKnown(info, INFO_COLS));
  saveAvailTime(uid, req.body.avail_time);
  if (req.body.days) db.upsert('user_days', { user_id: uid }, tiny(req.body.days));
  db.remove('user_languages', { user_id: uid });
  const langIds = (req.body.languages || []).map((l) => (l && typeof l === 'object' ? l.value ?? l.id : l));
  langIds.filter((id) => db.find('languages', id)).forEach((id) => db.insert('user_languages', { user_id: uid, language_id: Number(id) }));
  return serializeSettings(uid, req.user);
}, { auth: true });

function pickKnown(obj, cols) {
  const o = {};
  for (const c of cols) if (obj && obj[c] !== undefined) o[c] = typeof obj[c] === 'boolean' ? (obj[c] ? 1 : 0) : obj[c];
  return o;
}

// ================================================================== FileController
// files: base64 `data` + extension `type` -> url string
route.post('/files/{disk}', (req) => {
  const { data, type } = req.body;
  if (!data) return '';
  if (typeof data === 'string' && data.startsWith('data:')) return data;
  const mime = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.pdf': 'application/pdf' }[String(type).toLowerCase()] || 'application/octet-stream';
  return typeof data === 'string' ? `data:${mime};base64,${data}` : storeUpload(data);
});
route.delete('/files/{disk}', () => true);
// images: editor.js upload. Returns the url as a JSON string; TextEditor.js wraps it in {success:1,file:{url}}.
route.post('/images/{disk}', (req) => (req.body.data ? storeUpload(req.body.data) : false));
route.put('/images/{disk}', () => true);

// ================================================================== Tag / Country / Language

route.get('/tag/search', (req) =>
  db.where('tags', (t) => like(t.name, req.query.term) || like(t.display, req.query.term)).slice(0, 16).map((t) => pickCols(t, ['id', 'name']))
);
route.get('/tag/search/{type}', (req) =>
  db
    .where('tags', (t) => t.type === req.params.type && (like(t.name, req.query.term) || like(t.display, req.query.term)))
    .slice(0, 16)
    .map((t) => pickCols(t, ['id', 'name', 'type']))
);

route.get('/country', () => [...new Set(db.table('countries').map((c) => c.name))]);
route.get('/country/search', (req) => {
  const t = req.query.term;
  return db
    .where('countries', (c) => like(c.name, t) || like(c.timezone, t) || like(c.code, t))
    .slice(0, 16)
    .map((c) => ({ id: c.id, country: `${c.name} (${c.timezone})` }));
});

route.get('/language/search', (req) => db.where('languages', (l) => like(l.name, req.query.term)).slice(0, 16).map((l) => ({ ...l })));

// ================================================================== GeneralController
route.post('/general/contact', () => true); // mail is a no-op in the demo

