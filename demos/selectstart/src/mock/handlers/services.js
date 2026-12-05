/*
 * ServiceController (ss_v2/app/Http/Controllers/ServiceController.php) – all /service/* routes.
 * Route order mirrors routes/api.php.
 */
import { db } from '../db.js';
import { route, abort, paginate, sortBy, like, toNum, toArray, validationError } from '../http.js';
import { userWith, tagsFor, hasRole } from '../serialize.js';

// ------------------------------------------------------------------ helpers

/** "services.updated_at" -> "updated_at" (the UI sends table-prefixed sort columns) */
const col = (sort, def) => String(sort || def).replace(/^[a-z_]+\./, '');

/** Service::reviews() = top-level service_revs; avg('rating') comes back from MySQL as a "4.0000" string (or 0). */
function ratingOf(serviceId) {
  const revs = db.where('service_revs', (r) => r.service_id == serviceId && r.parent_id == null && r.rating != null); // eslint-disable-line eqeqeq
  if (!revs.length) return 0;
  return (revs.reduce((s, r) => s + Number(r.rating), 0) / revs.length).toFixed(4);
}
const reviewsCount = (id) => db.count('service_revs', (r) => r.service_id == id && r.parent_id == null); // eslint-disable-line eqeqeq
const upvotesCount = (id) => db.count('service_upvotes', { service_id: id });

/** Service::user() -> select id,username,state,email (+ details via User::$with) */
const serviceUser = (userId) => userWith(userId, ['id', 'username', 'state', 'email']);

/**
 * User::languages() has its pivot keys swapped in PHP (foreignPivotKey 'language_id'), so the real JSON
 * shows pivot {language_id: <user id>, user_id: <language id>}. The seed stores user_languages semantically
 * (user_id = user), so read it that way and reproduce the real pivot key layout.
 */
function languagesOf(userId) {
  return db
    .where('user_languages', { user_id: userId })
    .map((p) => {
      const l = db.find('languages', p.language_id);
      return l ? { name: l.name, id: l.id, pivot: { language_id: Number(userId), user_id: l.id } } : null;
    })
    .filter(Boolean);
}

/** Row shape of ServiceController::index (withCount upvotes/reviews, rating, user, tags). */
function serializeIndexRow(s) {
  return {
    ...s,
    upvotes_count: upvotesCount(s.id),
    reviews_count: reviewsCount(s.id),
    rating: ratingOf(s.id),
    user: serviceUser(s.user_id),
    tags: tagsFor('service_tags', 'service_id', s.id),
  };
}

/**
 * Same shape as ServiceController::show – exported for the page shell (content:service / content:book
 * views, ServiceController::inquire, owner:service crud view).
 */
export function serializeService(s, user) {
  if (!s) return null;
  const u = db.find('users', s.user_id);
  let owner = null;
  if (u) {
    owner = serviceUser(u);
    owner.languages = languagesOf(u.id);
    owner.days = db.find('user_days', u.id);
    owner.avail_time = db.where('user_times', { user_id: u.id }).map((t) => ({ ...t }));
  }
  const desc = db.find('service_descriptions', s.id);
  return {
    ...s,
    upvotes_count: upvotesCount(s.id),
    reviews_count: reviewsCount(s.id),
    upvoted: user ? db.exists('service_upvotes', { service_id: s.id, user_id: user.id }) : false,
    reviewed: user ? db.exists('service_revs', (r) => r.service_id == s.id && r.parent_id == null && r.user_id == user.id) : null, // eslint-disable-line eqeqeq
    rating: ratingOf(s.id),
    user: owner,
    tags: tagsFor('service_tags', 'service_id', s.id),
    description: desc ? { ...desc } : null,
  };
}

/** ServiceRev with $with ['replies','user'] + $withCount ['upvotes'] (recursive like Eloquent). */
function serializeRev(r, user, { top = false, setUpvoted = true } = {}) {
  const replies = db.where('service_revs', { parent_id: r.id });
  const out = { ...r, upvotes_count: db.count('service_rev_upvotes', { service_rev_id: r.id }) };
  if (top) out.replies_count = replies.length;
  // getComments sets ->upvoted on top-level rows and their direct replies only
  if (setUpvoted) out.upvoted = user ? db.exists('service_rev_upvotes', { service_rev_id: r.id, user_id: user.id }) : null;
  out.replies = replies.map((x) => serializeRev(x, user, { setUpvoted: top }));
  out.user = userWith(r.user_id, ['username', 'id', 'state']);
  return out;
}

/** owner:service / owner:service_rev middleware: owner, admin or moderator. */
function assertOwner(user, row) {
  if (!user) abort(401);
  if (!row || (row.user_id != user.id && !hasRole(user, 'moderator'))) abort(403, 'unauthorize'); // eslint-disable-line eqeqeq
}

// fields kept per type (ServiceController::$only, minus 'description' which is not fillable)
const ONLY = {
  campaign: ['type', 'title', 'rate_1', 'platform', 'url', 'followers'],
  lesson: ['type', 'title', 'rate_1', 'rate_2', 'rate_3'],
  shoutcasting: ['type', 'title', 'rate_1'],
  shoutout: ['type', 'title', 'rate_1'],
  playmate: ['type', 'title', 'rate_1', 'rate_2', 'rate_3'],
  merchandise: ['type', 'title', 'rate_1', 'shipping'],
  teammate: ['type', 'title', 'rate_1', 'rate_2', 'rate_3'],
  other: ['type', 'title', 'rate_1'],
};
const NUMERIC = ['rate_1', 'rate_2', 'rate_3', 'followers'];

/** Light version of the PHP validation: required fields only (messages as Laravel prints them). */
function validateService(body) {
  const type = body.type;
  const required = ['tags', ...ONLY[type].filter((k) => k !== 'type' && k !== 'followers'), 'description'];
  const errors = {};
  for (const k of required) {
    const v = body[k];
    if (v == null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length)) {
      errors[k] = [`The ${k.replace(/_/g, ' ')} field is required.`];
    }
  }
  if (Object.keys(errors).length) validationError(errors);
}

function pickData(body) {
  const data = {};
  for (const k of ONLY[body.type]) {
    if (body[k] === undefined) continue;
    data[k] = NUMERIC.includes(k) ? toNum(body[k]) : body[k];
  }
  return data;
}

const tagIds = (tags) => toArray(tags).map((t) => (t && typeof t === 'object' ? t.value ?? t.id : t)).filter((t) => t != null && t !== '');

// ------------------------------------------------------------------ routes

// index: filters type / filter (title LIKE) / profile_id; sort column from the UI; 12 per page
route.get('/service', (req) => {
  const { type, filter, profile_id: profileId, page } = req.query;
  let rows = db.where('services', (s) => {
    if (type && s.type != type) return false; // eslint-disable-line eqeqeq
    if (filter && !like(s.title, filter)) return false;
    if (profileId && s.user_id != profileId) return false; // eslint-disable-line eqeqeq
    return true;
  });
  // sort can be a column or a withCount alias (reviews_count / upvotes_count); default updated_at
  const sort = col(req.query.sort, 'updated_at');
  const counts = { reviews_count: (s) => reviewsCount(s.id), upvotes_count: (s) => upvotesCount(s.id), rating: (s) => Number(ratingOf(s.id)) };
  rows = sortBy(rows, counts[sort] || sort, 'desc');
  const p = paginate(rows, page, 12, '/service');
  p.data = p.data.map(serializeIndexRow);
  return p;
});

// show ('' = Laravel's empty body for a null model)
route.get('/service/{id}', (req) => serializeService(db.find('services', req.params.id), req.user) ?? '');

// store (auth, influencer, verified)
route.post('/service', (req) => {
  const u = req.user;
  if (!u) abort(401);
  if (!db.find('user_details', u.id)?.is_influencer) abort(403, 'not authorize');
  if (!u.email_verified_at) abort(403, 'Your email address is not verified.');
  const body = req.body;
  if (!body.type) return { msg: '* invalid data' };
  if (!ONLY[body.type]) abort(500, `Undefined index: ${body.type}`);
  validateService(body);
  const s = db.insert('services', {
    user_id: u.id, title: '', type: 'other', platform: null, url: null, desc: null, followers: null,
    rate_1: 0, rate_2: null, rate_3: null, shipping: null, currency: 'USD', state: 'public',
    ...pickData(body),
  });
  tagIds(body.tags).forEach((t) => db.insert('service_tags', { service_id: s.id, tag_id: Number(t) }));
  db.insert('service_descriptions', { service_id: s.id, content: body.description, state: 'public' });
  return { ...s };
});

// update (auth, owner:service) – PHP also re-assigns user_id to the editor
route.put('/service/{id}', (req) => {
  const s = db.find('services', req.params.id);
  assertOwner(req.user, s);
  const body = req.body;
  if (!body.type) return { msg: '* invalid data' };
  if (!ONLY[body.type]) abort(500, `Undefined index: ${body.type}`);
  validateService(body);
  db.update('services', { id: s.id }, { ...pickData(body), user_id: req.user.id });
  db.remove('service_tags', { service_id: s.id });
  tagIds(body.tags).forEach((t) => db.insert('service_tags', { service_id: s.id, tag_id: Number(t) }));
  db.upsert('service_descriptions', { service_id: s.id }, { content: body.description });
  return { ...s, user: serviceUser(s.user_id) };
});

// changedate (auth, role:moderator)
route.put('/service/changedate/{id}', (req) => {
  if (!req.user) abort(401);
  if (!hasRole(req.user, 'moderator')) abort(403, 'not authorize');
  const date = req.input('date');
  db.update('services', { id: req.params.id }, { created_at: date, updated_at: date });
  return true;
});

// destroy (owner:service)
route.delete('/service/{id}', (req) => {
  const s = db.find('services', req.params.id);
  if (!s) return false;
  assertOwner(req.user, s);
  const revIds = db.where('service_revs', { service_id: s.id }).map((r) => r.id);
  db.remove('service_rev_upvotes', { service_rev_id: revIds });
  db.remove('service_revs', { service_id: s.id });
  db.remove('service_tags', { service_id: s.id });
  db.remove('service_upvotes', { service_id: s.id });
  db.remove('service_descriptions', { service_id: s.id });
  db.remove('services', { id: s.id });
  return { ...s };
});

// upvote toggle (auth)
route.put('/service/upvote/{id}', (req) => {
  if (db.find('services', req.params.id)) db.toggle('service_upvotes', { service_id: Number(req.params.id), user_id: req.user.id });
  return true;
}, { auth: true });

// featured / promote toggles (role:moderator) – columns may not exist in the seed; toggling creates them
for (const [path, field] of [['featured', 'is_featured'], ['promote', 'is_promoted']]) {
  route.put(`/service/${path}/{id}`, (req) => {
    if (!req.user) abort(401);
    if (!hasRole(req.user, 'moderator')) abort(403, 'not authorize');
    db.update('services', { id: req.params.id }, (s) => ({ [field]: s[field] ? 0 : 1 }));
    return true;
  });
}

// reviews list: top-level only, 8 per page, sort = updated_at | rating | upvotes_count
route.get('/service/comment/{id}', (req) => {
  let rows = db.where('service_revs', (r) => r.service_id == req.params.id && r.parent_id == null); // eslint-disable-line eqeqeq
  const sort = col(req.query.sort, 'updated_at');
  const key = sort === 'upvotes_count' ? (r) => db.count('service_rev_upvotes', { service_rev_id: r.id }) : sort === 'replies_count' ? (r) => db.count('service_revs', { parent_id: r.id }) : sort;
  rows = sortBy(rows, key, 'desc');
  const p = paginate(rows, req.query.page, 8, `/service/comment/${req.params.id}`);
  p.data = p.data.map((r) => serializeRev(r, req.user, { top: true }));
  return p;
});

// create review / reply (auth, verified)
route.post('/service/comment/{id}', (req) => {
  if (!db.find('services', req.params.id)) abort(500, 'Call to a member function reviews() on null');
  db.insert('service_revs', {
    service_id: Number(req.params.id),
    user_id: req.user.id,
    parent_id: req.input('parent_id') ?? null,
    rating: toNum(req.input('rating')),
    content: req.input('content') ?? '',
    state: 'public',
  });
  return true;
}, { auth: true });

// update review (auth, owner:service_rev) -> returns the boolean of Model::update
route.put('/service/comment/{id}', (req) => {
  const r = db.find('service_revs', req.params.id);
  assertOwner(req.user, r);
  db.update('service_revs', { id: r.id }, { content: req.input('content'), rating: toNum(req.input('rating')) });
  return true;
}, { auth: true });

// delete review + its replies (auth, owner:service_rev)
route.delete('/service/comment/{id}', (req) => {
  const r = db.find('service_revs', req.params.id);
  if (!r) return false;
  assertOwner(req.user, r);
  const ids = [r.id, ...db.where('service_revs', { parent_id: r.id }).map((x) => x.id)];
  db.remove('service_rev_upvotes', { service_rev_id: ids });
  db.remove('service_revs', { id: ids });
  return true;
}, { auth: true });

// review upvote toggle (auth)
route.put('/service/comment/upvote/{id}', (req) => {
  if (db.find('service_revs', req.params.id)) db.toggle('service_rev_upvotes', { service_rev_id: Number(req.params.id), user_id: req.user.id });
  return true;
}, { auth: true });

export { serializeIndexRow, serializeRev };
