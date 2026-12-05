/*
 * Call the mock API from Node, e.g.
 *   node test/call.js GET "/post?sort=posts.updated_at&type=promoted"
 *   node test/call.js POST /post/upvote/12 --as 1
 *   node test/call.js POST /post '{"title":"Hi","type":"topic"}' --as 1
 *   node test/call.js --routes
 * Options: --as <userId> (log in), --keys (print only top-level keys / first item)
 * State is in-memory per process (nothing is written to disk).
 */
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  key: (i) => [...store.keys()][i],
  get length() {
    return store.size;
  },
};
Object.defineProperty(globalThis.localStorage, 'keys', { value: () => [...store.keys()] });
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.location = { origin: 'http://localhost', pathname: '/', search: '', href: 'http://localhost/' };

const args = process.argv.slice(2);
const flag = (n) => {
  const i = args.indexOf(n);
  if (i < 0) return null;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const as = flag('--as');
const keysOnly = args.includes('--keys');
const listRoutes = args.includes('--routes');
const rest = args.filter((a) => !a.startsWith('--'));

const { session } = await import('../src/mock/db.js');
const http = await import('../src/mock/http.js');
for (const m of ['auth', 'general', 'boards', 'posts', 'services', 'books', 'groups', 'portfolio', 'chat', 'wallet']) {
  try {
    await import(`../src/mock/handlers/${m}.js`);
  } catch (e) {
    console.error(`[warn] handlers/${m}.js failed to load: ${e.message}`);
  }
}

if (listRoutes) {
  console.log(http.listRoutes().join('\n'));
  process.exit(0);
}
if (as) session.login(Number(as));
const [method = 'GET', url = '/', bodyStr] = rest;
const [path, qs] = url.replace(/^\/api/, '').split('?');
const query = Object.fromEntries(new URLSearchParams(qs || ''));
const body = bodyStr ? JSON.parse(bodyStr) : {};
try {
  const res = await http.dispatch(method, path, { query, body });
  const data = res && res.__mockResponse ? res.data : res;
  if (keysOnly && data && typeof data === 'object') {
    const sample = Array.isArray(data) ? data[0] : data.data && Array.isArray(data.data) ? { ...data, data: [data.data[0], `…${data.data.length} items`] } : data;
    console.log(JSON.stringify(sample, null, 2).slice(0, 4000));
  } else console.log(JSON.stringify(data, null, 2).slice(0, 8000));
} catch (e) {
  console.log('ERROR', e.status || '', JSON.stringify(e.data || e.stack));
  process.exitCode = 1;
}
