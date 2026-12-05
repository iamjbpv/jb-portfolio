/*
 * Client-side replacement for routes/web.php + the Blade views + web middleware.
 *
 * For the current URL it decides which React page to mount (the Blade view's
 * <div id="...">), which <meta name="..." content="{json}"> tags to inject (the
 * data Laravel used to render into the page), and applies the auth / guest /
 * verified / owner / influencer guards and canonical-slug redirects.
 */
import { db, currentUser } from '../mock/db.js';
import { dispatch, kebab } from '../mock/http.js';
import { userFull, hasRole } from '../mock/serialize.js';
import { serializeProfile, serializeSettings } from '../mock/handlers/general.js';

const api = async (path) => {
  try {
    const r = await dispatch('GET', path, {});
    return r && r.__mockResponse ? r.data : r;
  } catch (e) {
    return null;
  }
};

/** ?post=some-title.123 -> 123 (OwnerMiddleware splits on ".") */
const dottedId = (query, ...keys) => {
  for (const k of keys) {
    const v = query.get(k);
    if (v) return String(v).split('.')[1] || null;
  }
  return null;
};

const isStaff = (user) => hasRole(user, 'moderator');

/**
 * Route table: [pattern, handler]. Handlers receive ({params, query, user}) and
 * return { mount, meta?, title?, auth?, guest?, verified?, influencer? } or
 * { redirect } or { notFound: true }.
 */
const ROUTES = [
  ['/', () => ({ mount: 'home' })],
  ['/login', () => ({ mount: 'login', guest: true, meta: { keys: apiKeys() }, title: 'Login' })],
  ['/register', () => ({ mount: 'register', guest: true, meta: { keys: apiKeys() }, title: 'Register' })],
  ['/forgot-password', () => ({ mount: 'forgot', guest: true, title: 'Forgot password' })],
  ['/reset', () => ({ mount: 'reset', guest: true, title: 'Reset password' })],
  ['/verify', () => ({ mount: 'verify', auth: true, title: 'Verify email' })],
  ['/notice', () => ({ mount: 'verify', auth: true, title: 'Verify email' })],

  ['/boards', () => ({ mount: 'boards', menu: 'boards' })],
  ['/board/{id}/{title}', async ({ params }) => {
    const q = await api(`/board/${params.id}`);
    if (!q) return { notFound: true };
    if (kebab(q.title) !== params.title) return { redirect: `/board/${params.id}/${kebab(q.title)}` };
    return { mount: 'board', meta: { board: q }, title: q.title };
  }],

  ['/post/create', () => ({ mount: 'post-crud', auth: true, verified: true, title: 'Create' })],
  ['/post/modify', async ({ query, user }) => {
    const id = dottedId(query, 'post');
    const q = id && (await api(`/post/${id}`));
    if (!q || !user || (q.user_id != user.id && !isStaff(user))) return { notFound: true, auth: true }; // eslint-disable-line eqeqeq
    return { mount: 'post-crud', auth: true, meta: { post: q }, title: q.title };
  }],
  ['/videos', () => ({ mount: 'videos', menu: 'videos' })],
  ['/events', () => ({ mount: 'events', menu: 'events' })],
  ...['review', 'video', 'topic', 'event', 'lfg'].map((type) => [`/${type}/{id}/{title}`, async ({ params }) => {
    const q = await api(`/post/${params.id}`);
    if (!q || !q.id) return { notFound: true };
    if (kebab(q.title) !== params.title || q.type !== type) return { redirect: `/${q.type}/${params.id}/${kebab(q.title)}` };
    return { mount: 'post', meta: { post: q }, title: q.title };
  }]),

  ['/profile/review/{id}', ({ params, user }) => {
    const target = db.find('users', params.id);
    if (!target || (user && db.exists('profile_revs', { profile_id: target.id, user_id: user.id, parent_id: null }))) return { notFound: true, auth: true };
    return { mount: 'profile-review', auth: true, verified: true, title: 'Review' };
  }],
  ['/profile/{id}/{title}', ({ params, user }) => {
    const q = serializeProfile(params.id, user);
    if (!q) return { notFound: true };
    if (kebab(q.username) !== params.title) return { redirect: `/profile/${params.id}/${kebab(q.username)}` };
    return { mount: 'profile', meta: { profile: q }, title: q.username };
  }],
  ['/settings/tab', ({ user }) => ({ mount: 'settings', auth: true, meta: user ? { profile: serializeSettings(user.id) } : {}, title: 'Settings' })],
  ['/influencers', () => ({ mount: 'influencers', menu: 'influencers' })],

  ['/service/create', ({ user }) => ({ mount: 'service-crud', auth: true, influencer: true, verified: true, meta: user ? { user: userWithLanguages(user) } : {}, title: 'Create service' })],
  ['/service/modify', async ({ query, user }) => {
    const id = dottedId(query, 'service');
    const q = id && (await api(`/service/${id}`));
    if (!q || !user || (q.user_id != user.id && !isStaff(user))) return { notFound: true, auth: true }; // eslint-disable-line eqeqeq
    return { mount: 'service-crud', auth: true, influencer: true, meta: { service: q }, title: q.title };
  }],
  ['/marketplace', () => ({ mount: 'marketplace', menu: 'marketplace' })],
  ['/service/review/{id}', ({ params, user }) => {
    const s = db.find('services', params.id);
    if (!s || (user && db.exists('service_revs', { service_id: s.id, user_id: user.id, parent_id: null }))) return { notFound: true, auth: true };
    return { mount: 'service-review', auth: true, verified: true, title: 'Review' };
  }],
  ['/service/inquire/{id}/{title}', async ({ params }) => {
    const q = await api(`/service/${params.id}`);
    if (!q) return { notFound: true };
    return { mount: 'service-inquire', auth: true, meta: { service: q }, title: q.title };
  }],
  ['/service/{id}/{title}', async ({ params }) => {
    const q = await api(`/service/${params.id}`);
    if (!q || !q.id) return { notFound: true };
    return { mount: 'service', meta: { service: q }, title: q.title };
  }],
  ['/book/{id}/{title}', async ({ params }) => {
    const q = await api(`/service/${params.id}`);
    if (!q || !q.id) return { notFound: true, auth: true };
    return { mount: 'book', auth: true, meta: { service: q }, title: q.title };
  }],

  ['/group/create', () => ({ mount: 'group-crud', auth: true, verified: true, title: 'Create group' })],
  ['/teams', () => ({ mount: 'teams', menu: 'teams' })],
  ...['agency', 'team'].map((type) => [`/${type}/{id}/{title}`, async ({ params }) => {
    const q = await api(`/group/${params.id}`);
    if (!q || !q.id) return { notFound: true };
    if (kebab(q.name) !== params.title || q.type !== type) return { redirect: `/${q.type}/${params.id}/${kebab(q.name)}` };
    return { mount: 'group', meta: { group: q }, title: q.name };
  }]),
  ['/group/review/{id}', ({ params, user }) => {
    const g = db.find('groups', params.id);
    if (!g || (user && db.exists('group_revs', { group_id: g.id, user_id: user.id, parent_id: null }))) return { notFound: true, auth: true };
    return { mount: 'group-review', auth: true, verified: true, title: 'Review' };
  }],
  ['/group/portfolio/modify', async ({ query, user }) => {
    const id = dottedId(query, 'portfolio');
    const q = id && (await api(`/portfolio/${id}`));
    if (!q || !user || (q.user_id != user.id && !isStaff(user))) return { notFound: true, auth: true }; // eslint-disable-line eqeqeq
    return { mount: 'portfolio-crud', auth: true, meta: { group: q }, title: q.title };
  }],
  ['/group/portfolio/{id}', ({ params, user }) => {
    const g = db.find('groups', params.id);
    const member = g && user && db.first('group_members', { group_id: g.id, user_id: user.id, status: 'member' });
    if (!g || !user || !(g.user_id == user.id || (member && ['owner', 'staff'].includes(member.role)))) return { notFound: true, auth: true }; // eslint-disable-line eqeqeq
    return { mount: 'portfolio-crud', auth: true, verified: true, meta: { group: { ...g } }, title: g.name };
  }],
  ['/portfolio/{id}/{title}', async ({ params }) => {
    const q = await api(`/portfolio/${params.id}`);
    if (!q || !q.id) return { notFound: true, auth: true };
    if (kebab(q.title) !== params.title) return { redirect: `/portfolio/${params.id}/${kebab(q.title)}` };
    return { mount: 'portfolio', auth: true, meta: { portfolio: q }, title: q.title };
  }],

  ['/search', () => ({ mount: 'search', title: 'Search' })],
  ['/inbox', () => ({ mount: 'inbox', auth: true, title: 'Inbox' })],
  ['/earnings', () => ({ mount: 'earnings', auth: true, title: 'Earnings' })],
  ['/bookings', () => ({ mount: 'bookings', auth: true, title: 'Bookings' })],
  ['/add-funds', () => ({ mount: 'add_funds', auth: true, title: 'Add funds' })],
  ['/topup', () => ({ mount: 'topup', auth: true, title: 'Top up' })],
  ['/contact-us', () => ({ mount: 'contact', title: 'Contact us' })],
  ['/topics', () => ({ redirect: '/?tab=topics' })],
  ['/post/comment', () => ({ mount: 'post-comment', auth: true })],
  ['/post/reply', () => ({ mount: 'post-comment', auth: true })],
  ['/{page}', ({ params }) => {
    const str = params.page.replace(/-/g, ' ').toLowerCase();
    const page = db.table('custom_pages').find((p) => String(p.name).toLowerCase().includes(str));
    if (!page) return { notFound: true };
    return { mount: 'custompage', meta: { custompage: page }, title: page.name };
  }],
];

function apiKeys() {
  // the real site reads these from the api_keys table; the demo stubs every provider
  return ['recaptcha', 'google', 'facebook', 'twitch'].map((name, i) => ({ id: i + 1, name, key: `demo-${name}-key` }));
}

function userWithLanguages(user) {
  const u = userFull(user);
  u.languages = db
    .where('user_languages', { user_id: user.id })
    .map((ul) => db.find('languages', ul.language_id))
    .filter(Boolean)
    .map((l) => ({ ...l, pivot: { language_id: l.id, user_id: user.id } }));
  return u;
}

const compiled = ROUTES.map(([pattern, handler]) => {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/\{(\w+)\}/g, (m, k) => (keys.push(k), '([^/]+)')) + '/?$');
  return { re, keys, handler };
});

/** Resolve the page for an app path (without base) + URLSearchParams. */
export async function resolvePage(path, query) {
  const user = currentUser();
  for (const r of compiled) {
    const m = path.match(r.re);
    if (!m) continue;
    const params = {};
    r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
    const page = (await r.handler({ params, query, user })) || { notFound: true };
    // middleware order mirrors web.php: auth -> verified -> influencer -> content/owner
    if (page.auth && !user) return { redirect: '/login' };
    if (page.guest && user) return { redirect: '/' };
    if (page.verified && user && !user.email_verified_at) return { redirect: '/notice' };
    if (page.influencer && user && !db.find('user_details', user.id)?.is_influencer) return { redirect: '/settings/tab?tab=information' };
    if (page.notFound) return { mount: 'notfound', title: 'Page not found' };
    return page;
  }
  return { mount: 'notfound', title: 'Page not found' };
}

/** PageTrait::getMenus() – keyed by name, ordered by priority desc. */
export function menus() {
  const out = {};
  [...db.table('menu_tabs')]
    .sort((a, b) => b.priority - a.priority)
    .forEach((m) => {
      // "streams" is a visible menu item on the live site but has no page behind it (404) – hide it in the demo
      const visible = m.name === 'streams' ? 0 : m.is_visible;
      out[m.name] = { name: m.name, title: m.title, display: m.display, description: m.description, icon: m.icon, is_visible: visible };
    });
  return out;
}

/** PageTrait::customeCode() */
export function customCodes() {
  const out = {};
  db.table('custom_codes').forEach((c) => (out[c.name] = c.content || ''));
  return out;
}
