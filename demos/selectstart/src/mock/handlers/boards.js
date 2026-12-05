/*
 * BoardController (ss_v2/app/Http/Controllers/BoardController.php) – all /board/* routes.
 *
 * Board relations (ss_v2/app/Board.php):
 *   topics / reviews = posts tagged with the board's `filter` tag (type != review / type = review)
 *   followers        = board_follows pivot
 *   tabs / links     = one-row tables with a fixed select() column list
 */
import { db } from '../db.js';
import { route, abort, respond, paginate, like } from '../http.js';
import { pickCols } from '../serialize.js';

const TAG_COLS = ['id', 'name', 'display', 'txt_color', 'bg_color'];
const LINK_COLS = ['board_id', 'facebook', 'twitter', 'youtube', 'instagram', 'twitch', 'discord_server', 'tiktok', 'website', 'url', 'url_label'];

/** Board::tabs() – select('board_id','reviews','videos','streams','events','lfg','buy_and_sell','Others') */
function boardTabs(boardId) {
  const t = db.find('board_tabs', boardId);
  if (!t) return null;
  return {
    board_id: t.board_id,
    reviews: t.reviews,
    videos: t.videos,
    streams: t.streams,
    events: t.events,
    lfg: t.lfg,
    buy_and_sell: t.buy_and_sell,
    Others: t.others ?? t.Others ?? null, // MySQL returns the column under the selected alias "Others"
  };
}

/** Posts tagged with the board's filter tag. */
function filterPosts(board) {
  if (board.filter == null) return [];
  const ids = new Set(db.where('post_tags', { tag_id: board.filter }).map((p) => Number(p.post_id)));
  return db.table('posts').filter((p) => ids.has(Number(p.id)));
}

/** Board tags (belongsToMany, selected columns + pivot). */
function boardTags(boardId) {
  return db
    .where('board_tags', { board_id: boardId })
    .map((p) => {
      const t = db.find('tags', p.tag_id);
      return t ? { ...pickCols(t, TAG_COLS), pivot: { board_id: Number(boardId), tag_id: t.id } } : null;
    })
    .filter(Boolean);
}

const tagFilter = (board) => {
  const t = board.filter != null ? db.find('tags', board.filter) : null;
  return t ? pickCols(t, TAG_COLS) : null;
};

/** MySQL-like ORDER BY <col> DESC: case-insensitive strings, NULLs last, id desc as tie breaker. */
function orderDesc(rows, key) {
  const col = String(key || '').split('.').pop();
  if (!col) return rows;
  const val = (r) => {
    const v = r[col];
    return typeof v === 'string' ? v.toLowerCase() : v;
  };
  return [...rows].sort((a, b) => {
    const x = val(a);
    const y = val(b);
    if (x == y) return (Number(b.id) || 0) - (Number(a.id) || 0); // eslint-disable-line eqeqeq
    if (x == null) return 1;
    if (y == null) return -1;
    return x > y ? -1 : 1;
  });
}

// GET /board?page&sort&filter&type  – 9 per page, always DESC
route.get('/board', (req) => {
  const { page, sort, filter } = req.query;
  const type = req.query.type;

  let rows = db.table('boards').filter((b) => (type === undefined ? b.type == null : b.type == type)); // eslint-disable-line eqeqeq
  if (filter) rows = rows.filter((b) => like(b.title, filter) || like(b.desc, filter));

  rows = rows.map((b) => {
    const posts = filterPosts(b);
    return {
      ...b,
      topics_count: posts.filter((p) => p.type !== 'review').length,
      reviews_count: posts.filter((p) => p.type === 'review').length,
      followers_count: db.count('board_follows', { board_id: b.id }),
    };
  });
  rows = orderDesc(rows, sort);

  const result = paginate(rows, page, 9, '/board');
  // `$value->tabs->reviews` lazy-loads tabs on every item; rating only when the reviews tab is on
  result.data = result.data.map((b) => {
    const tabs = boardTabs(b.id);
    const out = { ...b };
    if (tabs && tabs.reviews) {
      const ratings = filterPosts(b).filter((p) => p.type === 'review' && p.rating != null).map((p) => Number(p.rating));
      out.rating = ratings.length ? (ratings.reduce((s, r) => s + r, 0) / ratings.length).toFixed(4) : 0;
    }
    out.tabs = tabs;
    return out;
  });
  return result;
});

// GET /board/tags/{id} – filter tag (no pivot) followed by the board tags (with pivot)
route.get('/board/tags/{id}', (req) => {
  const board = db.find('boards', req.params.id);
  if (!board) abort(404);
  const first = tagFilter(board);
  return [...(first ? [first] : []), ...boardTags(board.id)];
});

// GET /board/{id}
route.get('/board/{id}', (req) => {
  const board = db.find('boards', req.params.id);
  if (!board) abort(404, `No query results for model [App\\Board] ${req.params.id}`);
  const posts = filterPosts(board);
  const links = db.find('board_links', board.id);
  return {
    ...board,
    reviews_count: posts.filter((p) => p.type === 'review').length,
    followers_count: db.count('board_follows', { board_id: board.id }),
    is_followed: req.user ? db.exists('board_follows', { board_id: board.id, user_id: req.user.id }) : false,
    tags: boardTags(board.id),
    tabs: boardTabs(board.id),
    links: links ? pickCols(links, LINK_COLS) : null,
    tag_filter: tagFilter(board),
  };
});

// GET /board/description/{id} – the raw editor.js JSON string, or false with 404
route.get('/board/description/{id}', (req) => {
  const d = db.find('board_descriptions', req.params.id);
  return d ? d.content : respond(false, 404);
});

// PUT /board/follow/{id} – attach, or detach when already following
route.put(
  '/board/follow/{id}',
  (req) => {
    if (db.exists('board_follows', { board_id: req.params.id, user_id: req.user.id })) {
      db.remove('board_follows', { board_id: req.params.id, user_id: req.user.id });
    } else {
      db.insert('board_follows', { board_id: Number(req.params.id), user_id: req.user.id, notify: 1, feed: 1 });
    }
    return true;
  },
  { auth: true }
);
