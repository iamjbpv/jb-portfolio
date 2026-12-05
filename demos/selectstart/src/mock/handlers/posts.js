/*
 * PostController (ss_v2/app/Http/Controllers/PostController.php) – all /post/* routes.
 *
 * GET routes mirror the PHP query exactly (filters, sort, pagination, eager loads).
 * Write routes are intentionally simple (demo): they persist the obvious changes and
 * return what the UI reads, without the PHP validation / image processing.
 */
import { db, now } from '../db.js';
import { route, abort, paginate, toArray, toBool } from '../http.js';
import { pickCols, userWith, country, tagsFor, hasRole } from '../serialize.js';

const DAY_COLS = ['friday', 'monday', 'post_id', 'saturday', 'sunday', 'thursday', 'tuesday', 'wednesday'];
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
// PostController::$only – columns each post type may set
const ONLY = {
  topic: ['title', 'type', 'desc'],
  review: ['title', 'type', 'desc', 'rating'],
  video: ['title', 'type', 'desc', 'url_id', 'url'],
  event: ['title', 'type', 'desc', 'venue', 'url', 'date', 'country_id'],
  lfg: ['title', 'type', 'desc', 'group_id'],
};

// ------------------------------------------------------------------ serializers

/** First image url of an editor.js description (used when the `image` column is empty). */
function firstImage(postId) {
  const d = db.find('post_descriptions', postId);
  if (!d || !d.content) return null;
  try {
    const blocks = JSON.parse(d.content).blocks || [];
    const img = blocks.find((b) => b.type === 'image' && b.data?.file?.url);
    return img ? img.data.file.url : null;
  } catch (e) {
    return null;
  }
}

const postUpvoted = (postId, user) => (user ? db.exists('post_upvotes', { post_id: postId, user_id: user.id }) : null);
const postTime = (postId) => {
  const t = db.first('post_times', { post_id: postId });
  return t ? pickCols(t, ['post_id', 'start', 'end']) : null;
};
const postAvailTime = (postId) => db.where('post_times', { post_id: postId }).map((t) => pickCols(t, ['post_id', 'start', 'end']));
const postDays = (postId) => {
  const d = db.find('post_days', postId);
  return d ? pickCols(d, DAY_COLS) : null;
};
const postGroup = (groupId) => {
  const g = groupId ? db.find('groups', groupId) : null;
  return g ? pickCols(g, ['id', 'name', 'type']) : null;
};
const postTags = (postId) => tagsFor('post_tags', 'post_id', postId);
// boards whose cover art fills home slider cards that have no game image (Valorant, Mobile Legends, Genshin, LoL, Warzone, PUBG Mobile)
const SLIDER_ART_BOARDS = [25, 1, 15, 27, 26, 8];

/**
 * A post exactly like a PostController::index item:
 * columns + upvotes_count + comments_count + upvoted + user, time, days, country, group, avail_time
 * (+ tags when opts.tags – index adds them for type featured / promoted / video).
 * `image` falls back to the first image of the description so cards have a thumbnail.
 */
export function serializePost(postRow, user, opts = {}) {
  if (!postRow) return null;
  const id = postRow.id;
  const out = {
    ...postRow,
    image: postRow.image || firstImage(id),
    upvotes_count: db.count('post_upvotes', { post_id: id }),
    comments_count: db.count('post_coms', (c) => c.post_id == id && c.parent_id == null), // eslint-disable-line eqeqeq
    upvoted: postUpvoted(id, user),
    user: userWith(postRow.user_id),
    time: postTime(id),
    days: postDays(id),
    country: country(postRow.country_id),
    group: postGroup(postRow.group_id),
    avail_time: postAvailTime(id),
  };
  if (opts.tags) out.tags = postTags(id);
  return out;
}

/** PostController::show shape. */
function showPost(postRow, user) {
  const id = postRow.id;
  const desc = db.find('post_descriptions', id);
  return {
    ...postRow,
    image: postRow.image || firstImage(id),
    upvotes_count: db.count('post_upvotes', { post_id: id }),
    upvoted: postUpvoted(id, user),
    user: userWith(postRow.user_id),
    tags: postTags(id),
    description: desc ? pickCols(desc, ['post_id', 'content', 'state']) : null,
    country: country(postRow.country_id),
    days: postDays(id),
    time: postTime(id),
    group: postGroup(postRow.group_id),
    avail_time: postAvailTime(id),
  };
}

/** PostComment: $with user(id,username,state) + $withCount upvotes, plus upvoted. */
function serializeComment(c, user, withReplies) {
  const out = { ...c, upvotes_count: db.count('post_com_upvotes', { post_com_id: c.id }) };
  if (withReplies) out.replies_count = db.count('post_coms', { parent_id: c.id });
  out.upvoted = user ? db.exists('post_com_upvotes', { post_com_id: c.id, user_id: user.id }) : null;
  out.user = userWith(c.user_id, ['id', 'username', 'state']);
  if (withReplies) out.replies = db.where('post_coms', { parent_id: c.id }).map((r) => serializeComment(r, user, false));
  return out;
}

/** MySQL-like ORDER BY <col> DESC (table prefix stripped, NULLs last, id desc tie-break). */
function orderDesc(rows, key) {
  const col = String(key || '').split('.').pop();
  if (!col) return rows;
  const val = (r) => (typeof r[col] === 'string' ? r[col].toLowerCase() : r[col]);
  return [...rows].sort((a, b) => {
    const x = val(a);
    const y = val(b);
    if (x == y) return (Number(b.id) || 0) - (Number(a.id) || 0); // eslint-disable-line eqeqeq
    if (x == null) return 1;
    if (y == null) return -1;
    return x > y ? -1 : 1;
  });
}

// ------------------------------------------------------------------ middleware helpers

const verified = (req) => {
  if (!req.user.email_verified_at) abort(403, 'Your email address is not verified.');
};
/** role:moderator (admins pass). */
const moderator = (req) => {
  if (!req.user) abort(401);
  if (!hasRole(req.user, 'moderator')) abort(403, 'not authorize');
};
/** owner:<table> – the row's author, or an admin / moderator. */
const owner = (req, table) => {
  if (!req.user) abort(401);
  const row = db.find(table, req.params.id);
  if (!row || (row.user_id != req.user.id && !hasRole(req.user, 'moderator'))) abort(403, 'unauthorize'); // eslint-disable-line eqeqeq
  return row;
};

// ------------------------------------------------------------------ write helpers

/** Columns from the request allowed for the post type ($req->only(self::$only[type])). */
function postData(body) {
  const data = {};
  const b = { ...body };
  if (b.type === 'video' && !b.url) b.url = b.vid_url; // the form sends the link as vid_url
  for (const k of ONLY[b.type] || ONLY.topic) if (b[k] !== undefined) data[k] = b[k] === '' ? null : b[k];
  if (b.img1 != null && b.img1 !== '') data.img1 = b.img1;
  if (b.img2 != null && b.img2 !== '') data.img2 = b.img2;
  if (b.image) data.image = typeof b.image === 'string' ? b.image : b.image.dataUrl || null;
  if (b.type === 'video' && !data.img1 && b.url_id) data.img1 = `https://img.youtube.com/vi/${b.url_id}/maxresdefault.jpg`;
  if (data.desc === false) data.desc = null;
  return data;
}

const tagIds = (tags) => [...new Set(toArray(tags).map((t) => Number(t && typeof t === 'object' ? t.value ?? t.id : t)).filter(Boolean))];
const hms = (v) => (/^\d{1,2}:\d{2}$/.test(String(v)) ? `${v}:00` : v);
/** Carbon::parse($v)->setTimezone('Asia/Manila')->format('H:i:s') */
function manilaTime(v) {
  const d = new Date(v);
  if (isNaN(d)) return hms(v);
  return new Date(d.getTime() + 8 * 3600e3).toISOString().slice(11, 19);
}

/** Tags, description, event time and lfg times/days for a saved post. */
function saveRelations(post, body, isUpdate) {
  const id = post.id;
  db.remove('post_tags', { post_id: id });
  tagIds(body.tags).forEach((tag_id) => db.insert('post_tags', { post_id: id, tag_id }));
  db.upsert('post_descriptions', { post_id: id }, { content: body.description ?? null, state: 'public' });

  if (post.type === 'event' && (body.start || body.time)) {
    const start = hms(body.start || body.time);
    if (db.exists('post_times', { post_id: id })) db.update('post_times', { post_id: id }, { start });
    else if (!isUpdate) db.insert('post_times', { post_id: id, start, end: null });
  }
  if (post.type === 'lfg') {
    if (Array.isArray(body.avail_time)) {
      db.remove('post_times', { post_id: id });
      body.avail_time.forEach((t) => db.insert('post_times', { post_id: id, start: manilaTime(t.start), end: manilaTime(t.end) }));
    }
    if (body.days && typeof body.days === 'object') {
      const days = {};
      DAYS.forEach((d) => (days[d] = body.days[d] === undefined ? 1 : toBool(body.days[d]) ? 1 : 0));
      db.upsert('post_days', { post_id: id }, days);
    }
  }
}

// ------------------------------------------------------------------ routes (same order as routes/api.php)

// GET /post?page&perPage&sort&filter_id&profile_id&type
route.get('/post', (req) => {
  const { page, sort } = req.query;
  const perPage = req.query.perPage ?? 9;
  const type = req.query.type;
  const filter = req.query.filter_id;
  const profileID = req.query.profile_id;
  const hasType = type != null && type !== '';
  const hasProfile = profileID != null && profileID !== '';
  const withTags = ['featured', 'promoted', 'video'].includes(type);

  let rows = db.table('posts');
  if (hasType && type !== 'featured' && type !== 'promoted') rows = rows.filter((p) => p.type === type);
  if (type === 'featured') rows = rows.filter((p) => toBool(p.is_featured));
  if (type === 'promoted') rows = rows.filter((p) => toBool(p.is_promoted));
  if (!hasType && !hasProfile) rows = rows.filter((p) => p.type !== 'review');
  if (filter != null && filter !== '') {
    const ids = new Set(db.where('post_tags', { tag_id: filter }).map((t) => Number(t.post_id)));
    rows = rows.filter((p) => ids.has(Number(p.id)));
  }
  if (hasProfile) rows = rows.filter((p) => p.user_id == profileID); // eslint-disable-line eqeqeq

  // withCount fields are sortable columns
  const counted = rows.map((p) => ({
    row: p,
    id: p.id,
    ...p,
    upvotes_count: db.count('post_upvotes', { post_id: p.id }),
    comments_count: db.count('post_coms', (c) => c.post_id == p.id && c.parent_id == null), // eslint-disable-line eqeqeq
  }));

  if (type === 'promoted') {
    // ->latest()->limit(6) is applied before ->orderBy($sort): created_at desc first, then sort
    const col = String(sort || '').split('.').pop();
    const sorted = orderDesc(counted, col);
    const list = [...sorted].sort((a, b) => (a.created_at === b.created_at ? 0 : a.created_at > b.created_at ? -1 : 1));
    // The home slider shows img1, a banner most promoted posts never got (flat purple cards on the
    // live site). For the demo: keep a post's own game screenshot, and give the site's promo posts
    // (purple marketing graphics) and image-less posts cover art from the game boards instead.
    let art = 0;
    const gameArt = () => {
      const b = db.find('boards', SLIDER_ART_BOARDS[art++ % SLIDER_ART_BOARDS.length]);
      return b?.bg || null;
    };
    return list.slice(0, 6).map((x) => {
      const p = serializePost(x.row, req.user, { tags: true });
      const promo = /^start /i.test(p.title || '');
      return { ...p, img1: p.img1 || (!promo && p.image) || gameArt() };
    });
  }

  const result = paginate(orderDesc(counted, sort), page, perPage, '/post');
  result.data = result.data.map((x) => serializePost(x.row, req.user, { tags: withTags }));
  return result;
});

// GET /post/{id} – null (empty body) when missing, like Eloquent find()
route.get('/post/{id}', (req) => {
  const p = db.find('posts', req.params.id);
  return p ? showPost(p, req.user) : '';
});

// POST /post
route.post(
  '/post',
  (req) => {
    verified(req);
    const body = req.body;
    if (!body.type) return { msg: '* invalid data' };
    const post = db.insert('posts', {
      user_id: req.user.id,
      title: null,
      type: 'topic',
      desc: null,
      img1: null,
      img2: null,
      rating: null,
      url_id: null,
      date: null,
      venue: null,
      url: null,
      country_id: null,
      group_id: null,
      is_featured: 0,
      is_promoted: 0,
      state: 'public',
      image: null,
      ...postData(body),
    });
    saveRelations(post, body, false);
    return post;
  },
  { auth: true }
);

// PUT /post/{id}
route.put(
  '/post/{id}',
  (req) => {
    owner(req, 'posts');
    if (!req.body.type) return { msg: '* invalid data' };
    const [post] = db.update('posts', { id: req.params.id }, postData(req.body));
    saveRelations(post, req.body, true);
    return post;
  },
  { auth: true }
);

// PUT /post/changedate/{id} (moderator)
route.put(
  '/post/changedate/{id}',
  (req) => {
    moderator(req);
    const d = new Date(req.body.date);
    const ts = isNaN(d) ? now() : d.toISOString().replace(/\.\d+Z$/, '.000000Z');
    db.update('posts', { id: req.params.id }, { created_at: ts, updated_at: ts });
    return true;
  },
  { auth: true }
);

// DELETE /post/{id} – removes the post and everything hanging off it
route.delete('/post/{id}', (req) => {
  const post = owner(req, 'posts');
  const id = post.id;
  const comIds = db.where('post_coms', { post_id: id }).map((c) => c.id);
  if (comIds.length) db.remove('post_com_upvotes', { post_com_id: comIds });
  ['post_coms', 'post_tags', 'post_upvotes', 'post_descriptions', 'post_times', 'post_days'].forEach((t) => db.remove(t, { post_id: id }));
  db.remove('posts', { id });
  return post;
});

// PUT /post/upvote/{id}
route.put(
  '/post/upvote/{id}',
  (req) => {
    if (db.find('posts', req.params.id)) db.toggle('post_upvotes', { post_id: Number(req.params.id), user_id: req.user.id });
    return true;
  },
  { auth: true }
);

// PUT /post/featured/{id} & /post/promote/{id} (moderator) – flip the flag
for (const [path, col] of [
  ['/post/featured/{id}', 'is_featured'],
  ['/post/promote/{id}', 'is_promoted'],
]) {
  route.put(path, (req) => {
    moderator(req);
    db.update('posts', { id: req.params.id }, (p) => ({ [col]: toBool(p[col]) ? 0 : 1 }));
    return true;
  });
}

// GET /post/comment/{id}?page&sort – root comments, 8 per page, with replies
route.get('/post/comment/{id}', (req) => {
  const rows = db
    .where('post_coms', (c) => c.post_id == req.params.id && c.parent_id == null) // eslint-disable-line eqeqeq
    .map((c) => ({
      ...c,
      upvotes_count: db.count('post_com_upvotes', { post_com_id: c.id }),
      replies_count: db.count('post_coms', { parent_id: c.id }),
    }));
  const result = paginate(orderDesc(rows, req.query.sort), req.query.page, 8, `/post/comment/${req.params.id}`);
  result.data = result.data.map((c) => serializeComment(db.find('post_coms', c.id), req.user, true));
  return result;
});

// POST /post/comment/{id}
route.post(
  '/post/comment/{id}',
  (req) => {
    verified(req);
    if (!db.find('posts', req.params.id)) abort(404);
    db.insert('post_coms', {
      post_id: Number(req.params.id),
      user_id: req.user.id,
      parent_id: req.body.parent_id ? Number(req.body.parent_id) : null,
      content: req.body.content ?? '',
      state: 'public',
    });
    return true;
  },
  { auth: true }
);

// PUT /post/comment/{id}
route.put(
  '/post/comment/{id}',
  (req) => {
    owner(req, 'post_coms');
    db.update('post_coms', { id: req.params.id }, { content: req.body.content ?? '' });
    return true;
  },
  { auth: true }
);

// DELETE /post/comment/{id} – comment, its replies and their upvotes
route.delete(
  '/post/comment/{id}',
  (req) => {
    const c = owner(req, 'post_coms');
    const ids = [c.id, ...db.where('post_coms', { parent_id: c.id }).map((r) => r.id)];
    db.remove('post_com_upvotes', { post_com_id: ids });
    db.remove('post_coms', { id: ids });
    return true;
  },
  { auth: true }
);

// PUT /post/comment/upvote/{id}
route.put(
  '/post/comment/upvote/{id}',
  (req) => {
    if (db.find('post_coms', req.params.id)) db.toggle('post_com_upvotes', { post_com_id: Number(req.params.id), user_id: req.user.id });
    return true;
  },
  { auth: true }
);
