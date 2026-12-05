/*
 * Tiny in-browser "database" for the Selectstart demo.
 *
 * Tables are plain arrays of row objects (same columns as the MySQL tables).
 * The seed ships with the bundle; any table that gets modified is persisted to
 * localStorage individually so visitor changes survive reloads.
 */
import seedModule from './seed-loader.cjs';

const { __meta: seedMeta = {}, ...seed } = seedModule;

const VERSION = 'v1';
const PREFIX = `ss_demo_${VERSION}:`;
const SESSION_KEY = `ss_demo_${VERSION}_session`;

// pivot tables have no auto-increment id
const PIVOTS = new Set([
  'board_tags', 'board_follows', 'post_tags', 'post_upvotes', 'post_com_upvotes', 'service_tags', 'service_upvotes',
  'service_rev_upvotes', 'profile_rev_upvotes', 'group_rev_upvotes', 'group_members', 'group_follows', 'roster_members',
  'portfolio_upvotes', 'portfolio_com_upvotes', 'user_follows', 'user_languages', 'user_roles',
]);
// one-row-per-parent tables keyed by a foreign key instead of id
const KEYED = {
  user_details: 'user_id', user_infos: 'user_id', user_socials: 'user_id', user_descriptions: 'user_id', user_days: 'user_id',
  user_notifs: 'user_id', board_descriptions: 'board_id', board_links: 'board_id', board_tabs: 'board_id',
  post_descriptions: 'post_id', post_days: 'post_id', service_descriptions: 'service_id', group_descriptions: 'group_id',
  group_links: 'group_id',
};

let tables = {};

/*
 * The seed was generated relative to a fixed "now". Shift every seed timestamp
 * by the time elapsed since then so the demo always looks current
 * ("2 hours ago", upcoming events, ...), however long ago it was deployed.
 */
const SHIFT_MS = Math.max(0, Date.now() - (Date.parse(seedMeta.now || '') || Date.now()));
const DAY_MS = 864e5;
const TS_RE = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/;
const DATE_RE = /^\d{4}-\d\d-\d\d$/;
function freshen(row) {
  const r = { ...row };
  if (!SHIFT_MS) return r;
  for (const k of Object.keys(r)) {
    const v = r[k];
    if (typeof v !== 'string') continue;
    if (k.endsWith('_at') && TS_RE.test(v)) {
      r[k] = new Date(Date.parse(v) + SHIFT_MS).toISOString().replace(/\.\d+Z$/, '.000000Z');
    } else if ((k === 'date' || k === 'pref_date') && DATE_RE.test(v)) {
      // whole days only, so dates don't drift by time of day
      r[k] = new Date(Date.parse(v + 'T00:00:00Z') + Math.floor(SHIFT_MS / DAY_MS) * DAY_MS).toISOString().slice(0, 10);
    }
  }
  return r;
}
const dirty = new Set();
let saveTimer = null;

function load() {
  tables = {};
  for (const name of Object.keys(seed)) {
    let rows = null;
    try {
      const raw = localStorage.getItem(PREFIX + name);
      if (raw) rows = JSON.parse(raw);
    } catch (e) {
      rows = null;
    }
    tables[name] = rows || seed[name].map(freshen);
  }
  // tables created at runtime (e.g. uploaded files)
  try {
    const extra = JSON.parse(localStorage.getItem(PREFIX + '__extra') || '[]');
    for (const name of extra) {
      const raw = localStorage.getItem(PREFIX + name);
      if (raw && !tables[name]) tables[name] = JSON.parse(raw);
    }
  } catch (e) {
    /* ignore */
  }
}

function flush() {
  saveTimer = null;
  const extra = Object.keys(tables).filter((t) => !(t in seed));
  for (const name of dirty) {
    try {
      localStorage.setItem(PREFIX + name, JSON.stringify(tables[name]));
    } catch (e) {
      // quota exceeded – keep working in memory for this visit
      console.warn('[selectstart demo] could not persist table', name, e);
    }
  }
  try {
    localStorage.setItem(PREFIX + '__extra', JSON.stringify(extra));
  } catch (e) {
    /* ignore */
  }
  dirty.clear();
}

function markDirty(name) {
  dirty.add(name);
  if (!saveTimer) saveTimer = setTimeout(flush, 50);
}

const matcher = (cond) => {
  if (typeof cond === 'function') return cond;
  if (cond == null) return () => true;
  const entries = Object.entries(cond);
  // loose equality so "3" (route params, form data) matches 3
  // eslint-disable-next-line eqeqeq
  return (row) => entries.every(([k, v]) => (Array.isArray(v) ? v.some((x) => x == row[k]) : row[k] == v));
};

export const pad = (n) => String(n).padStart(2, '0');
/** Laravel style ISO timestamp, e.g. 2026-12-05T05:26:23.000000Z */
export const now = () => new Date().toISOString().replace(/\.\d+Z$/, '.000000Z');

export const db = {
  table(name) {
    if (!tables[name]) tables[name] = [];
    return tables[name];
  },
  all(name) {
    return this.table(name);
  },
  find(name, id, key) {
    const k = key || KEYED[name] || 'id';
    // eslint-disable-next-line eqeqeq
    return this.table(name).find((r) => r[k] == id) || null;
  },
  where(name, cond) {
    return this.table(name).filter(matcher(cond));
  },
  first(name, cond) {
    return this.table(name).find(matcher(cond)) || null;
  },
  count(name, cond) {
    return this.where(name, cond).length;
  },
  exists(name, cond) {
    return !!this.first(name, cond);
  },
  nextId(name) {
    return this.table(name).reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1;
  },
  /** Insert a row; adds id (non-pivot tables) and timestamps (when the table uses them). */
  insert(name, row) {
    const t = this.table(name);
    const sample = t[0] || seed[name]?.[0];
    const r = { ...row };
    if (!PIVOTS.has(name) && !KEYED[name] && r.id == null) r.id = this.nextId(name);
    const usesTs = sample ? 'created_at' in sample : !PIVOTS.has(name);
    if (usesTs) {
      if (r.created_at == null) r.created_at = now();
      if (r.updated_at == null) r.updated_at = now();
    }
    t.push(r);
    markDirty(name);
    return r;
  },
  /** Update rows matching cond with patch (object or fn(row) => object). Returns updated rows. */
  update(name, cond, patch) {
    const rows = this.where(name, cond);
    for (const r of rows) {
      const p = typeof patch === 'function' ? patch(r) : patch;
      Object.assign(r, p);
      if ('updated_at' in r && !(p && 'updated_at' in p)) r.updated_at = now();
    }
    if (rows.length) markDirty(name);
    return rows;
  },
  /** Insert or update a keyed (one-per-parent) row. */
  upsert(name, cond, values) {
    const existing = this.first(name, cond);
    if (existing) return this.update(name, cond, values)[0];
    return this.insert(name, { ...cond, ...values });
  },
  remove(name, cond) {
    const t = this.table(name);
    const m = matcher(cond);
    const before = t.length;
    tables[name] = t.filter((r) => !m(r));
    if (tables[name].length !== before) markDirty(name);
    return before - tables[name].length;
  },
  /** Toggle a pivot row; returns true if it now exists. */
  toggle(name, row) {
    if (this.exists(name, row)) {
      this.remove(name, row);
      return false;
    }
    this.insert(name, row);
    return true;
  },
  touch(name) {
    markDirty(name);
  },
  reset() {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIX) || k === SESSION_KEY)
      .forEach((k) => localStorage.removeItem(k));
    load();
  },
};

export const session = {
  get userId() {
    const v = localStorage.getItem(SESSION_KEY);
    return v ? Number(v) : null;
  },
  login(id) {
    localStorage.setItem(SESSION_KEY, String(id));
  },
  logout() {
    localStorage.removeItem(SESSION_KEY);
  },
};

export function currentUser() {
  const id = session.userId;
  if (!id) return null;
  const u = db.find('users', id);
  if (!u || u.deleted_at) return null;
  return u;
}

load();
window.addEventListener('beforeunload', () => {
  if (saveTimer) {
    clearTimeout(saveTimer);
    flush();
  }
});
