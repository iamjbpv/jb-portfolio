/*
 * Routing + Laravel-like response helpers for the mock API.
 */
import { currentUser } from './db.js';

export class HttpError extends Error {
  constructor(status, data) {
    super(typeof data === 'string' ? data : data?.message || `HTTP ${status}`);
    this.status = status;
    this.data = typeof data === 'string' ? { message: data } : data;
  }
}

/** abort(404) / abort(403, 'message') */
export const abort = (status, message) => {
  const defaults = { 401: 'Unauthenticated.', 403: 'This action is unauthorized.', 404: 'Not Found', 422: 'The given data was invalid.' };
  throw new HttpError(status, { message: message || defaults[status] || 'Error' });
};

/** Laravel validation failure: validationError({ email: ['The email has already been taken.'] }) */
export const validationError = (errors, message = 'The given data was invalid.') => {
  throw new HttpError(422, { message, errors });
};

/** Wrap a payload with a non-200 status code. */
export const respond = (data, status = 200) => ({ __mockResponse: true, data, status });

/** Laravel LengthAwarePaginator JSON. */
export function paginate(items, page = 1, perPage = 15, path = '') {
  const total = items.length;
  perPage = Math.max(1, Number(perPage) || 15);
  page = Math.max(1, Number(page) || 1);
  const lastPage = Math.max(1, Math.ceil(total / perPage));
  const start = (page - 1) * perPage;
  const data = items.slice(start, start + perPage);
  const url = (p) => `${location.origin}/api${path}?page=${p}`;
  return {
    current_page: page,
    data,
    first_page_url: url(1),
    from: data.length ? start + 1 : null,
    last_page: lastPage,
    last_page_url: url(lastPage),
    links: [],
    next_page_url: page < lastPage ? url(page + 1) : null,
    path: `${location.origin}/api${path}`,
    per_page: perPage,
    prev_page_url: page > 1 ? url(page - 1) : null,
    to: data.length ? start + data.length : null,
    total,
  };
}

// ------------------------------------------------------------------ query helpers
/** Sort a copy of rows by key (string or fn) asc/desc. */
export function sortBy(rows, key, dir = 'desc') {
  const get = typeof key === 'function' ? key : (r) => r[key];
  const m = String(dir).toLowerCase() === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = get(a);
    const y = get(b);
    if (x == y) return 0; // eslint-disable-line eqeqeq
    if (x == null) return 1;
    if (y == null) return -1;
    return (x > y ? 1 : -1) * m;
  });
}

/** Case-insensitive LIKE %term% */
export const like = (value, term) => String(value ?? '').toLowerCase().includes(String(term ?? '').toLowerCase());

export const toBool = (v) => v === true || v === 1 || v === '1' || v === 'true' || v === 'on';
export const toNum = (v, d = null) => (v === '' || v == null || isNaN(Number(v)) ? d : Number(v));
/** "[1,2]" | [1,2] | "1,2" -> array */
export const toArray = (v) => {
  if (v == null || v === '') return [];
  if (Array.isArray(v)) return v;
  if (typeof v === 'string') {
    try {
      const p = JSON.parse(v);
      return Array.isArray(p) ? p : [p];
    } catch (e) {
      return v.split(',');
    }
  }
  return [v];
};
/** JSON string or object -> object */
export const toJson = (v, d = null) => {
  if (v == null || v === '') return d;
  if (typeof v !== 'string') return v;
  try {
    return JSON.parse(v);
  } catch (e) {
    return d;
  }
};

/** Same as App\Traits\TextCaseTrait::toKebabCase */
export const kebab = (s) =>
  String(s ?? '')
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();

// ------------------------------------------------------------------ router
const routes = [];

/**
 * Register a route. Pattern uses Laravel syntax: '/post/{id}'.
 * opts.auth -> 401 when logged out.  opts.guest -> 403 when logged in.
 */
function add(method, pattern, handler, opts = {}) {
  const keys = [];
  const re = new RegExp(
    '^' +
      pattern.replace(/\/$/, '').replace(/\{(\w+)\??\}/g, (m, k) => {
        keys.push(k);
        return '([^/]+)';
      }) +
      '/?$'
  );
  routes.push({ method, pattern, re, keys, handler, opts });
}
export const route = {
  get: (p, h, o) => add('GET', p, h, o),
  post: (p, h, o) => add('POST', p, h, o),
  put: (p, h, o) => add('PUT', p, h, o),
  patch: (p, h, o) => add('PATCH', p, h, o),
  delete: (p, h, o) => add('DELETE', p, h, o),
};

export function listRoutes() {
  return routes.map((r) => `${r.method} ${r.pattern}`);
}

/** Dispatch an API request (path without the /api prefix). */
export async function dispatch(method, path, { query = {}, body = {} } = {}) {
  method = method.toUpperCase();
  // Laravel form method spoofing
  if (method === 'POST' && body && typeof body === 'object' && body._method) method = String(body._method).toUpperCase();
  const clean = path.replace(/\/+$/, '') || '/';
  for (const r of routes) {
    if (r.method !== method) continue;
    const m = clean.match(r.re);
    if (!m) continue;
    const params = {};
    r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
    const user = currentUser();
    if (r.opts.auth && !user) throw new HttpError(401, { message: 'Unauthenticated.' });
    if (r.opts.guest && user) throw new HttpError(403, { message: 'Already logged in.' });
    const req = { method, path: clean, params, query, body: body || {}, user, input: (k, d = null) => (body && body[k] !== undefined ? body[k] : query[k] !== undefined ? query[k] : d) };
    return await r.handler(req);
  }
  throw new HttpError(404, { message: `No mock route for ${method} /api${clean}` });
}
