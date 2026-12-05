/*
 * GroupController (ss_v2/app/Http/Controllers/GroupController.php) – every /group/* route,
 * registered in the same order as routes/api.php.
 *
 * Relations mirrored from app/Group.php, app/GroupRev.php, app/Roster.php, app/User.php.
 */
import { db } from '../db.js';
import { route, abort, respond, paginate, sortBy, like, validationError } from '../http.js';
import { pickCols, userWith, userFull, tagsFor, hasRole } from '../serialize.js';

// ------------------------------------------------------------------ shared helpers (also used by portfolio.js / chat.js)

/** Soft-deleted users are excluded by every belongsToMany / withCount on User. */
export const aliveUser = (id) => {
  const u = db.find('users', id);
  return u && !u.deleted_at ? u : null;
};
const countAlive = (rows) => rows.filter((r) => aliveUser(r.user_id)).length;

/** AVG(rating) of a user's top-level profile reviews (null when none, like MySQL AVG). */
export const userRating = (userId) => avg(db.where('profile_revs', (r) => r.profile_id == userId && r.parent_id == null)); // eslint-disable-line eqeqeq
const avg = (rows) => (rows.length ? rows.reduce((s, r) => s + Number(r.rating || 0), 0) / rows.length : null);

/** User withCount('services', 'followers', 'reviews') */
const userCounts = (id, which = ['services', 'followers', 'reviews']) => {
  const o = {};
  if (which.includes('services')) o.services_count = db.count('services', { user_id: id });
  if (which.includes('followers')) o.followers_count = countAlive(db.where('user_follows', { profile_id: id }));
  if (which.includes('reviews')) o.reviews_count = db.count('profile_revs', (r) => r.profile_id == id && r.parent_id == null); // eslint-disable-line eqeqeq
  return o;
};

/** group_members pivot rows of a group, optionally filtered (status / role). */
const memberRows = (groupId, cond = {}) => db.where('group_members', { group_id: groupId, ...cond }).filter((p) => aliveUser(p.user_id));
const pivotOf = (p) => ({ group_id: p.group_id, user_id: p.user_id, status: p.status, role: p.role });
const groupReviews = (groupId) => db.where('group_revs', (r) => r.group_id == groupId && r.parent_id == null); // eslint-disable-line eqeqeq

/** Is the user an owner/staff member of the group? (Group::owner / Group::staff = status member) */
export const groupRole = (groupId, user) => {
  if (!user) return null;
  const p = db.first('group_members', { group_id: groupId, user_id: user.id, status: 'member' });
  return p ? p.role : null;
};
export const isGroupManager = (groupId, user) => ['owner', 'staff'].includes(groupRole(groupId, user));

/** `verified` middleware */
export const requireVerified = (user) => {
  if (!user?.email_verified_at) abort(403, 'Your email address is not verified.');
};

/** OwnerMiddleware failure: PHP answers 200 {message:'unauthorize'} (the UI checks res.data.message). */
export const unauthorized = () => respond({ message: 'unauthorize' }, 200);

/**
 * Resolve the `sort` query value to a row key. The UI sends table-prefixed columns
 * ("posts.updated_at", "groups.updated_at") or withCount aliases ("reviews_count").
 * Unknown columns (which would be a SQL error on the real site) fall back to updated_at.
 */
export const sortKey = (sort, rows, fallback = 'updated_at') => {
  const k = String(sort || '').split('.').pop();
  if (!k) return fallback;
  return rows.length && !(k in rows[0]) ? fallback : k;
};
export const sorted = (rows, sort, fallback) => sortBy(rows, sortKey(sort, rows, fallback), 'desc');

// ------------------------------------------------------------------ serializers

/** Member user row: full user + counts + rating + pivot + details (like the members/pendings endpoints). */
function memberUser(p, counts = ['services', 'followers', 'reviews'], extra = {}) {
  const u = userFull(aliveUser(p.user_id));
  return { ...u, ...userCounts(p.user_id, counts), rating: userRating(p.user_id), ...extra, pivot: pivotOf(p) };
}

/** Same payload as GroupController::show($id) (also used for the server-rendered group page meta). */
export function serializeGroup(groupRow, user) {
  const g = typeof groupRow === 'object' ? groupRow : db.find('groups', groupRow);
  if (!g) return null;
  const id = g.id;
  const membership = user ? db.first('group_members', { group_id: id, user_id: user.id }) : null;
  const role = groupRole(id, user);
  const desc = db.find('group_descriptions', id);
  const links = db.find('group_links', id);
  return {
    ...g,
    reviews_count: groupReviews(id).length,
    followers_count: countAlive(db.where('group_follows', { group_id: id })),
    members_count: memberRows(id, { status: 'member' }).length,
    followed: user ? db.exists('group_follows', { group_id: id, user_id: user.id }) : false,
    reviewed: user ? groupReviews(id).some((r) => r.user_id == user.id) : false, // eslint-disable-line eqeqeq
    owner: role === 'owner',
    staff: role === 'staff',
    membership: membership ? pivotOf(membership) : null,
    rating: avg(groupReviews(id)),
    description: desc ? { ...desc } : null,
    members: memberRows(id, { status: 'member' }).map((p) => ({ ...userFull(aliveUser(p.user_id)), pivot: pivotOf(p) })),
    links: links
      ? pickCols(links, ['group_id', 'facebook', 'twitter', 'youtube', 'instagram', 'twitch', 'discord_server', 'tiktok', 'website', 'url', 'url_label'])
      : null,
    country: g.country_id ? db.find('countries', g.country_id) : null,
    // withRoles: staff or owner, withCount('services','followers') + rating
    with_roles: db
      .where('group_members', (p) => p.group_id == id && ['staff', 'owner'].includes(p.role) && aliveUser(p.user_id)) // eslint-disable-line eqeqeq
      .map((p) => memberUser(p, ['services', 'followers'])),
  };
}

/** GroupRev with $with = ['replies','user'], $withCount = ['upvotes'] (replies nest recursively). */
function serializeRev(r) {
  return {
    ...r,
    upvotes_count: countAlive(db.where('group_rev_upvotes', { group_rev_id: r.id })),
    replies: db.where('group_revs', { parent_id: r.id }).map(serializeRev),
    user: userWith(r.user_id, ['username', 'id', 'state']),
  };
}
const revUpvoted = (id, user) => (user ? db.exists('group_rev_upvotes', { group_rev_id: id, user_id: user.id }) : null);

const findGroup = (id) => db.find('groups', id) || abort(404);

// ------------------------------------------------------------------ routes (api.php order)

// GET /group  – Teams / Agencies listing
route.get('/group', (req) => {
  const type = req.query.type;
  const perPage = type == 'team' ? 18 : 16; // eslint-disable-line eqeqeq
  let rows = db.where('groups', { type }).map((g) => {
    const row = {
      ...g,
      followers_count: countAlive(db.where('group_follows', { group_id: g.id })),
      members_count: memberRows(g.id, { status: 'member' }).length,
      reviews_count: groupReviews(g.id).length,
    };
    return row;
  });
  // PHP ignores `filter`; the demo applies it to the name so the search box responds.
  if (req.query.filter) rows = rows.filter((g) => like(g.name, req.query.filter));
  rows = sorted(rows, req.query.sort);
  const page = paginate(rows, req.query.page, perPage, '/group');
  page.data = page.data.map((g) => {
    const out = { ...g, rating: avg(groupReviews(g.id)) || 0 };
    if (type == 'team') out.members = memberRows(g.id, { status: 'member' }).slice(0, 6).map((p) => ({ ...userFull(aliveUser(p.user_id)), pivot: pivotOf(p) })); // eslint-disable-line eqeqeq
    return out;
  });
  return page;
});

// GET /group/search?term=  – the logged-in user's teams (id, name)
route.get('/group/search', (req) => {
  if (!req.user) return [];
  const term = req.query.term || '';
  return db
    .where('group_members', { user_id: req.user.id, status: 'member' })
    .map((p) => db.find('groups', p.group_id))
    .filter((g) => g && like(g.name, term))
    .slice(0, 16)
    .map((g) => ({ id: g.id, name: g.name, pivot: { user_id: req.user.id, group_id: g.id } }));
});

// GET /group/post?groupID=  – posts by group members
route.get('/group/post', (req) => {
  findGroup(req.query.groupID);
  const ids = memberRows(req.query.groupID, { status: 'member' }).map((p) => Number(p.user_id));
  let rows = db.where('posts', (p) => ids.includes(Number(p.user_id))).map((p) => ({
    ...p,
    upvotes_count: countAlive(db.where('post_upvotes', { post_id: p.id })),
    comments_count: db.count('post_coms', (c) => c.post_id == p.id && c.parent_id == null), // eslint-disable-line eqeqeq
  }));
  rows = sorted(rows, req.query.sort);
  const page = paginate(rows, req.query.page, 9, '/group/post');
  page.data = page.data.map((p) => {
    const t = db.find('post_times', p.id, 'post_id');
    const d = db.find('post_days', p.id);
    return {
      ...p,
      upvoted: req.user ? db.exists('post_upvotes', { post_id: p.id, user_id: req.user.id }) : null,
      user: userWith(p.user_id, ['id', 'username', 'state', 'email']),
      time: t ? pickCols(t, ['post_id', 'start', 'end']) : null,
      days: d ? pickCols(d, ['friday', 'monday', 'post_id', 'saturday', 'sunday', 'thursday', 'tuesday', 'wednesday']) : null,
    };
  });
  return page;
});

// GET /group/portfolio?groupID=
route.get('/group/portfolio', (req) => {
  let rows = db.where('portfolios', { group_id: req.query.groupID }).map((p) => ({
    // PHP selects id, desc, img1, img2, title, group_id, user_id; timestamps added so "x ago" renders.
    ...pickCols(p, ['id', 'desc', 'img1', 'img2', 'title', 'group_id', 'user_id', 'created_at', 'updated_at']),
    comments_count: db.count('portfolio_coms', (c) => c.portfolio_id == p.id && c.parent_id == null), // eslint-disable-line eqeqeq
    upvotes_count: countAlive(db.where('portfolio_upvotes', { portfolio_id: p.id })),
  }));
  rows = sorted(rows, req.query.sort);
  const page = paginate(rows, req.query.page, 9, '/group/portfolio');
  page.data = page.data.map((p) => ({
    ...p,
    upvoted: req.user ? db.exists('portfolio_upvotes', { portfolio_id: p.id, user_id: req.user.id }) : false,
    user: userWith(p.user_id, ['id', 'username', 'state']),
  }));
  return page;
});

// GET /group/service?groupID=  – services by group members
route.get('/group/service', (req) => {
  findGroup(req.query.groupID);
  const ids = memberRows(req.query.groupID, { status: 'member' }).map((p) => Number(p.user_id));
  let rows = db.where('services', (s) => ids.includes(Number(s.user_id))).map((s) => ({
    ...s,
    upvotes_count: countAlive(db.where('service_upvotes', { service_id: s.id })),
    reviews_count: db.count('service_revs', (r) => r.service_id == s.id && r.parent_id == null), // eslint-disable-line eqeqeq
  }));
  rows = sorted(rows, req.query.sort);
  const page = paginate(rows, req.query.page, 9, '/group/service');
  page.data = page.data.map((s) => ({
    ...s,
    rating: avg(db.where('service_revs', (r) => r.service_id == s.id && r.parent_id == null)) || 0, // eslint-disable-line eqeqeq
    user: userWith(s.user_id, ['id', 'username', 'state', 'email']),
    tags: tagsFor('service_tags', 'service_id', s.id),
  }));
  return page;
});

// GET /group/rosters?groupID=
route.get('/group/rosters', (req) => {
  findGroup(req.query.groupID);
  return db.where('rosters', { group_id: req.query.groupID }).map((r) => ({
    ...r,
    members: db
      .where('roster_members', { roster_id: r.id })
      .filter((m) => aliveUser(m.user_id))
      .map((m) => ({
        ...userFull(aliveUser(m.user_id)),
        ...userCounts(m.user_id),
        rating: userRating(m.user_id),
        pivot: { roster_id: r.id, user_id: m.user_id },
      })),
  }));
});

// POST /group/rosters/{id}  – create roster in group {id}
route.post('/group/rosters/{id}', (req) => {
  if (!req.body.name) validationError({ name: ['The name field is required.'] });
  db.insert('rosters', { name: req.body.name, group_id: Number(req.params.id) });
  return true;
});

// PUT /group/rosters/{id}  – rename roster
route.put('/group/rosters/{id}', (req) => {
  if (req.body.name) db.update('rosters', { id: req.params.id }, { name: req.body.name });
  return true;
});

// PUT /group/rosters/{rosterID}/{userID}  – toggle roster membership
route.put('/group/rosters/{rosterID}/{userID}', (req) => {
  db.toggle('roster_members', { roster_id: Number(req.params.rosterID), user_id: Number(req.params.userID) });
  return true;
});

// GET /group/members?groupID=
route.get('/group/members', (req) => {
  findGroup(req.query.groupID);
  let rows = memberRows(req.query.groupID, { status: 'member' }).map((p) => memberUser(p));
  rows = sorted(rows, req.query.sort, 'id');
  return paginate(rows, req.query.page, 14, '/group/members');
});

// GET /group/pendings?groupID=
route.get('/group/pendings', (req) => {
  findGroup(req.query.groupID);
  return memberRows(req.query.groupID, { status: 'pending' }).map((p) => memberUser(p, ['services', 'followers']));
});

// PUT /group/pendings  {pivot:{group_id,user_id}, approve:'yes'|'no'}
route.put('/group/pendings', (req) => {
  const pv = req.body.pivot || {};
  const cond = { group_id: pv.group_id, user_id: pv.user_id, status: 'pending' };
  if (req.body.approve == 'yes') db.update('group_members', cond, { status: 'member' }); // eslint-disable-line eqeqeq
  else db.remove('group_members', cond);
  return true;
});

// GET /group/description/{id}
route.get('/group/description/{id}', (req) => {
  const d = db.find('group_descriptions', req.params.id);
  return d ? d.content : respond(false, 404);
});

// PUT /group/description/{id}
route.put('/group/description/{id}', (req) => {
  db.upsert('group_descriptions', { group_id: Number(req.params.id) }, { content: req.body.content, state: 'public' });
  return true;
});

// PUT /group/follow/{id}
route.put(
  '/group/follow/{id}',
  (req) => {
    findGroup(req.params.id);
    const row = { group_id: Number(req.params.id), user_id: req.user.id };
    if (db.exists('group_follows', row)) db.remove('group_follows', row);
    else db.insert('group_follows', { ...row, notify: 1, feed: 1 });
    return true;
  },
  { auth: true }
);

// POST /group/join/{id}  – request membership (pending)
route.post(
  '/group/join/{id}',
  (req) => {
    requireVerified(req.user);
    findGroup(req.params.id);
    const row = { group_id: Number(req.params.id), user_id: req.user.id };
    if (!db.exists('group_members', row)) db.insert('group_members', { ...row, status: 'pending', role: 'member' });
    return true;
  },
  { auth: true }
);

// DELETE /group/join/{id}  – cancel request / leave
route.delete(
  '/group/join/{id}',
  (req) => {
    requireVerified(req.user);
    db.remove('group_members', { group_id: req.params.id, user_id: req.user.id, status: ['pending', 'member'] });
    return true;
  },
  { auth: true }
);

// ---- reviews
// GET /group/review?groupID=&sort=
route.get('/group/review', (req) => {
  let rows = groupReviews(req.query.groupID).map((r) => ({
    ...serializeRev(r),
    replies_count: db.count('group_revs', { parent_id: r.id }),
  }));
  rows = sorted(rows, req.query.sort);
  const page = paginate(rows, req.query.page, 9, '/group/review');
  page.data = page.data.map((r) => ({
    ...r,
    upvoted: revUpvoted(r.id, req.user),
    replies: r.replies.map((x) => ({ ...x, upvoted: revUpvoted(x.id, req.user) })),
  }));
  return page;
});

// PUT /group/review/upvote/{id}
route.put(
  '/group/review/upvote/{id}',
  (req) => {
    db.toggle('group_rev_upvotes', { group_rev_id: Number(req.params.id), user_id: req.user.id });
    return true;
  },
  { auth: true }
);

// POST /group/review/{id}  – review (rating) or reply (parent_id) on group {id}
route.post(
  '/group/review/{id}',
  (req) => {
    requireVerified(req.user);
    const b = req.body;
    db.insert('group_revs', {
      group_id: Number(req.params.id),
      user_id: req.user.id,
      parent_id: b.parent_id != null && b.parent_id !== '' ? Number(b.parent_id) : null,
      rating: b.rating != null && b.rating !== '' ? Number(b.rating) : 5, // DB default 5
      content: b.content ?? '',
      state: 'public',
    });
    return true;
  },
  { auth: true }
);

/** owner:group_rev – author, admin or moderator */
const canEditRev = (id, user) => {
  const r = db.find('group_revs', id);
  return r && (r.user_id == user.id || hasRole(user, 'admin', 'moderator')); // eslint-disable-line eqeqeq
};

// PUT /group/review/{id}
route.put(
  '/group/review/{id}',
  (req) => {
    if (!canEditRev(req.params.id, req.user)) return unauthorized();
    db.update('group_revs', { id: req.params.id }, { content: req.body.content });
    return true;
  },
  { auth: true }
);

// DELETE /group/review/{id}  (FK cascade removes replies + upvotes)
route.delete(
  '/group/review/{id}',
  (req) => {
    if (!canEditRev(req.params.id, req.user)) return unauthorized();
    const ids = [Number(req.params.id), ...db.where('group_revs', { parent_id: req.params.id }).map((r) => r.id)];
    db.remove('group_revs', { id: ids });
    db.remove('group_rev_upvotes', { group_rev_id: ids });
    return true;
  },
  { auth: true }
);

// ---- member management (auth, verified, owner:group = staff or owner of group {id})
const memberRoute = (fn) => (req) => {
  requireVerified(req.user);
  if (!isGroupManager(req.params.id, req.user)) return unauthorized();
  fn(req.params.id, req.params.memberID, req.user);
  return true;
};

// PUT /group/member/{id}/{memberID}  – toggle staff role
route.put(
  '/group/member/{id}/{memberID}',
  memberRoute((id, memberID) =>
    db.update('group_members', { group_id: id, user_id: memberID, status: 'member' }, (p) => ({ role: p.role === 'staff' ? 'member' : 'staff' }))
  ),
  { auth: true }
);

// POST /group/member/{id}/{memberID}  – transfer ownership
route.post(
  '/group/member/{id}/{memberID}',
  memberRoute((id, memberID, user) => {
    db.update('group_members', { group_id: id, user_id: memberID, status: 'member' }, { role: 'owner' });
    db.update('group_members', { group_id: id, user_id: user.id, status: 'member' }, { role: 'member' });
  }),
  { auth: true }
);

// DELETE /group/member/{id}/{memberID}  – remove member
route.delete(
  '/group/member/{id}/{memberID}',
  memberRoute((id, memberID) => db.remove('group_members', { group_id: id, user_id: memberID, status: 'member' })),
  { auth: true }
);

// GET /group/{id}
route.get('/group/{id}', (req) => serializeGroup(findGroup(req.params.id), req.user));

const FILLABLE = ['user_id', 'name', 'type', 'address', 'country_id', 'email', 'contact_number', 'desc', 'state'];
const LINK_COLS = ['facebook', 'twitter', 'youtube', 'instagram', 'twitch', 'discord_server', 'tiktok', 'website', 'url', 'url_label'];
const pickPresent = (src, cols) => Object.fromEntries(cols.filter((c) => src[c] !== undefined).map((c) => [c, src[c]]));

// POST /group  – create team / agency
route.post(
  '/group',
  (req) => {
    requireVerified(req.user);
    const b = req.body;
    // Not-null DB columns (the real site would 500); reported as validation errors instead.
    const errors = {};
    for (const f of ['name', 'email', 'contact_number', 'address', 'desc']) if (!b[f]) errors[f] = [`The ${f.replace('_', ' ')} field is required.`];
    if (Object.keys(errors).length) validationError(errors);
    const g = db.insert('groups', {
      name: null, type: 'team', desc: null, email: null, contact_number: null, address: null, country_id: null,
      photo: null, recruiting: 1, state: null,
      ...pickPresent(b, FILLABLE),
      user_id: req.user.id,
    });
    db.insert('group_members', { group_id: g.id, user_id: req.user.id, status: 'member', role: 'owner' });
    if (b.content) db.insert('group_descriptions', { group_id: g.id, content: b.content, state: 'public' });
    return g;
  },
  { auth: true }
);

// PUT /group/{id}  – settings tab (auth, verified, owner:group)
route.put(
  '/group/{id}',
  (req) => {
    requireVerified(req.user);
    const g = findGroup(req.params.id);
    if (!isGroupManager(g.id, req.user)) return unauthorized();
    const b = req.body;
    db.update('groups', { id: g.id }, { ...pickPresent(b, FILLABLE), user_id: req.user.id });
    if (b.links && typeof b.links === 'object') db.upsert('group_links', { group_id: g.id }, pickPresent(b.links, LINK_COLS));
    const out = { ...db.find('groups', g.id) };
    if (b.description_content) {
      db.upsert('group_descriptions', { group_id: g.id }, { content: b.description_content });
      out.description = { ...db.find('group_descriptions', g.id) };
    }
    return out;
  },
  { auth: true }
);

