/*
 * PortfolioController (ss_v2/app/Http/Controllers/PortfolioController.php) – /portfolio/* routes.
 * Relations from app/Portfolio.php and app/PortfolioCom.php.
 */
import { db, now } from '../db.js';
import { route, abort, paginate } from '../http.js';
import { pickCols, userWith, hasRole, storeUpload } from '../serialize.js';
import { aliveUser, isGroupManager, requireVerified, unauthorized, sorted } from './groups.js';

const countAlive = (rows) => rows.filter((r) => aliveUser(r.user_id)).length;

/** Same payload as PortfolioController::show($id) (also used for the server-rendered portfolio page meta). */
export function serializePortfolio(row, user) {
  const p = typeof row === 'object' ? row : db.find('portfolios', row);
  if (!p) return null;
  const g = db.find('groups', p.group_id);
  return {
    ...p,
    comments_count: db.count('portfolio_coms', (c) => c.portfolio_id == p.id && c.parent_id == null), // eslint-disable-line eqeqeq
    upvotes_count: countAlive(db.where('portfolio_upvotes', { portfolio_id: p.id })),
    upvoted: user ? db.exists('portfolio_upvotes', { portfolio_id: p.id, user_id: user.id }) : false,
    user: aliveUser(p.user_id) ? userWith(p.user_id, ['id', 'username', 'state']) : null,
    group: g ? pickCols(g, ['id', 'name', 'type', 'state']) : null,
  };
}

/** PortfolioCom with $with = ['user'], $withCount = ['upvotes'] */
const serializeCom = (c) => ({
  ...c,
  upvotes_count: countAlive(db.where('portfolio_com_upvotes', { portfolio_com_id: c.id })),
  user: userWith(c.user_id, ['id', 'username', 'state']),
});
const comUpvoted = (id, user) => (user ? db.exists('portfolio_com_upvotes', { portfolio_com_id: id, user_id: user.id }) : null);

/**
 * Edit/delete permission. The PHP route uses owner:group_rev with the portfolio id (a copy/paste bug that
 * checks a group review); the demo checks the sensible thing: author, group owner/staff, admin or moderator.
 */
const canEdit = (p, user) => p && (p.user_id == user.id || isGroupManager(p.group_id, user) || hasRole(user, 'admin', 'moderator')); // eslint-disable-line eqeqeq
const canEditCom = (c, user) => c && (c.user_id == user.id || hasRole(user, 'admin', 'moderator')); // eslint-disable-line eqeqeq

const pick = (b) => Object.fromEntries(['title', 'description', 'desc'].filter((k) => b[k] !== undefined).map((k) => [k, b[k]]));
const img = (v) => (v ? storeUpload(v) : null);

// GET /portfolio/{id}  (PHP returns an empty body when not found)
route.get('/portfolio/{id}', (req) => serializePortfolio(req.params.id, req.user) || '');

// POST /portfolio/{id}  – create portfolio in group {id} (auth, verified, owner:group)
route.post(
  '/portfolio/{id}',
  (req) => {
    requireVerified(req.user);
    if (!isGroupManager(req.params.id, req.user)) return unauthorized();
    const b = req.body;
    return db.insert('portfolios', {
      user_id: req.user.id,
      group_id: Number(req.params.id),
      title: '',
      img1: img(b.img1),
      img2: img(b.img2),
      desc: null,
      description: '',
      state: 'public',
      ...pick(b),
    });
  },
  { auth: true }
);

// PUT /portfolio/{id}
route.put(
  '/portfolio/{id}',
  (req) => {
    const p = db.find('portfolios', req.params.id);
    if (!canEdit(p, req.user)) return unauthorized();
    const b = req.body;
    const patch = pick(b);
    // PHP only overwrites an image column when a new image is sent
    if (b.img1) patch.img1 = img(b.img1);
    if (b.img2) patch.img2 = img(b.img2);
    return { ...db.update('portfolios', { id: p.id }, patch)[0] };
  },
  { auth: true }
);

// DELETE /portfolio/{id}  (FK cascade removes comments + upvotes)
route.delete(
  '/portfolio/{id}',
  (req) => {
    const p = db.find('portfolios', req.params.id);
    if (!canEdit(p, req.user)) return unauthorized();
    const comIds = db.where('portfolio_coms', { portfolio_id: p.id }).map((c) => c.id);
    db.remove('portfolio_com_upvotes', { portfolio_com_id: comIds });
    db.remove('portfolio_coms', { portfolio_id: p.id });
    db.remove('portfolio_upvotes', { portfolio_id: p.id });
    db.remove('portfolios', { id: p.id });
    return true;
  },
  { auth: true }
);

// PUT /portfolio/upvote/{id}
route.put(
  '/portfolio/upvote/{id}',
  (req) => {
    if (!db.find('portfolios', req.params.id)) abort(404);
    db.toggle('portfolio_upvotes', { portfolio_id: Number(req.params.id), user_id: req.user.id });
    return true;
  },
  { auth: true }
);

// PUT /portfolio/changedate/{id} – called by the admin "change date" picker in PortfolioStats.
// Not in api.php (404 on the real site); the demo just updates created_at so the button works.
route.put(
  '/portfolio/changedate/{id}',
  (req) => {
    if (!hasRole(req.user, 'admin', 'moderator')) return unauthorized();
    db.update('portfolios', { id: req.params.id }, { created_at: req.body.date ? new Date(req.body.date).toISOString().replace(/\.\d+Z$/, '.000000Z') : now() });
    return true;
  },
  { auth: true }
);

// ---- comments
// GET /portfolio/comment/{id}?sort=&page=
route.get('/portfolio/comment/{id}', (req) => {
  let rows = db
    .where('portfolio_coms', (c) => c.portfolio_id == req.params.id && c.parent_id == null) // eslint-disable-line eqeqeq
    .map((c) => ({
      ...serializeCom(c),
      replies: db.where('portfolio_coms', { parent_id: c.id }).map(serializeCom),
      replies_count: db.count('portfolio_coms', { parent_id: c.id }),
    }));
  rows = sorted(rows, req.query.sort);
  const page = paginate(rows, req.query.page, 8, `/portfolio/comment/${req.params.id}`);
  page.data = page.data.map((c) => ({
    ...c,
    upvoted: comUpvoted(c.id, req.user),
    replies: c.replies.map((r) => ({ ...r, upvoted: comUpvoted(r.id, req.user) })),
  }));
  return page;
});

// POST /portfolio/comment/{id}  – comment or reply (parent_id) on portfolio {id}
route.post(
  '/portfolio/comment/{id}',
  (req) => {
    requireVerified(req.user);
    if (!db.find('portfolios', req.params.id)) abort(404);
    const pid = req.body.parent_id;
    db.insert('portfolio_coms', {
      portfolio_id: Number(req.params.id),
      user_id: req.user.id,
      parent_id: pid != null && pid !== '' ? Number(pid) : null,
      content: req.body.content ?? '',
      state: 'public',
    });
    return true;
  },
  { auth: true }
);

// PUT /portfolio/comment/{id}
route.put(
  '/portfolio/comment/{id}',
  (req) => {
    if (!canEditCom(db.find('portfolio_coms', req.params.id), req.user)) return unauthorized();
    db.update('portfolio_coms', { id: req.params.id }, { content: req.body.content });
    return true;
  },
  { auth: true }
);

// DELETE /portfolio/comment/{id}  – deletes replies too
route.delete(
  '/portfolio/comment/{id}',
  (req) => {
    if (!canEditCom(db.find('portfolio_coms', req.params.id), req.user)) return unauthorized();
    const ids = [Number(req.params.id), ...db.where('portfolio_coms', { parent_id: req.params.id }).map((c) => c.id)];
    db.remove('portfolio_com_upvotes', { portfolio_com_id: ids });
    db.remove('portfolio_coms', { id: ids });
    return true;
  },
  { auth: true }
);

// PUT /portfolio/comment/upvote/{id}
route.put(
  '/portfolio/comment/upvote/{id}',
  (req) => {
    if (!db.find('portfolio_coms', req.params.id)) abort(404);
    db.toggle('portfolio_com_upvotes', { portfolio_com_id: Number(req.params.id), user_id: req.user.id });
    return true;
  },
  { auth: true }
);
