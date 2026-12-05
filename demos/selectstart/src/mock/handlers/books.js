/*
 * BookController (ss_v2/app/Http/Controllers/BookController.php) – /book/* routes.
 * The PHP code applies no wallet/fee effects when booking (total = sub_total, fee left at its default 0),
 * so neither does the mock.
 */
import { db } from '../db.js';
import { route, paginate, sortBy } from '../http.js';
import { userWith } from '../serialize.js';

// Book::user()/owner() -> select username,id,state (+ details via User::$with)
const bookUser = (id) => (id ? userWith(id, ['username', 'id', 'state']) : null);

// Book::service() -> select title,id,state. Service::$with = ['user'], but user_id isn't selected,
// so Eloquent eager-loads it as null.
function bookService(id) {
  const s = id ? db.find('services', id) : null;
  return s ? { title: s.title, id: s.id, state: s.state, user: null } : null;
}

/**
 * Sort helper. The UI sends "books.pref_date", "start_time", "rate", "owner.username", "user.username", "id"...
 * (orderBy on owner./user.username would be a SQL error in PHP; the mock sorts by the related username instead).
 */
function sortBooks(rows, sort, order) {
  const s = String(sort || 'id');
  let key;
  if (s === 'owner.username' || s === 'user.username') {
    const fk = s.startsWith('owner') ? 'owner_id' : 'user_id';
    key = (b) => String(db.find('users', b[fk])?.username || '').toLowerCase();
  } else key = s.replace(/^books\./, '');
  // the UI's query string is broken ("...&filter=$order=asc"), so PHP always uses desc; honour an explicit order if given
  return sortBy(rows, key, order === 'asc' ? 'asc' : 'desc');
}

const list = (req, cond, withFn, path) => {
  const rows = sortBooks(db.where('books', cond), req.query.sort, req.query.order);
  const p = paginate(rows, req.query.page, req.query.perPage || 9, path);
  p.data = p.data.map(withFn);
  return p;
};

// bookings I made (buyer side): with service + owner
route.get('/book/bookings', (req) =>
  list(req, { user_id: req.user.id }, (b) => ({ ...b, service: bookService(b.service_id), owner: bookUser(b.owner_id) }), '/book/bookings'),
{ auth: true });

// bookings on my services (seller side): with service + user
route.get('/book/services', (req) =>
  list(req, { owner_id: req.user.id }, (b) => ({ ...b, service: bookService(b.service_id), user: bookUser(b.user_id) }), '/book/services'),
{ auth: true });

// earnings: my accepted bookings, no relations
route.get('/book/earnings', (req) => list(req, { owner_id: req.user.id, status: 'accepted' }, (b) => ({ ...b }), '/book/earnings'), { auth: true });

// Carbon::parse(x)->setTimezone('Asia/Manila') for the values the pickers send
// (pref_date "YYYY-MM-DD", start_time an ISO string from a Date or "HH:mm:ss")
const manila = (v) => {
  const d = new Date(v);
  return isNaN(d) ? null : new Date(d.getTime() + 8 * 3600e3).toISOString();
};
function toTime(v) {
  if (v == null || v === '') return null;
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(v)) return v.length === 5 ? `${v}:00` : v.padStart(8, '0');
  const iso = manila(v);
  return iso ? `${iso.slice(11, 16)}:00` : null;
}
function toDate(v) {
  if (v == null || v === '') return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const iso = manila(v);
  return iso ? iso.slice(0, 10) : null;
}

const FILLABLE = ['owner_id', 'service_id', 'title', 'rate', 'details', 'type', 'pref_date', 'start_time', 'platform', 'platform_id', 'platform_url', 'currency', 'sub_total', 'fee', 'total', 'status'];

// create booking -> opens/reuses a chat thread with the owner and posts a 'book' message; returns the thread id
route.post('/book', (req) => {
  const me = req.user.id;
  const row = { user_id: me, owner_id: null, service_id: null, title: '', details: '', type: 'others', pref_date: null, start_time: null, platform: null, platform_id: null, platform_url: null, rate: 0, currency: 'USD', sub_total: 0, fee: 0, total: 0, status: 'inquiry' };
  for (const k of FILLABLE) if (req.body[k] !== undefined) row[k] = req.body[k];
  if (row.pref_date && row.start_time) {
    row.pref_date = toDate(row.pref_date);
    row.start_time = toTime(row.start_time);
  }
  row.owner_id = row.owner_id != null ? Number(row.owner_id) : null;
  row.service_id = row.service_id != null ? Number(row.service_id) : null;
  row.sub_total = Number(row.sub_total) || 0;
  row.total = row.sub_total; // "fee calculation" in PHP is just total = sub_total
  const book = db.insert('books', row);

  // BookController::newChat – ChatController::checkThreads(owner): a thread both users participate in
  const preview = String(book.details || '').slice(0, 256);
  const mine = new Set(db.where('chat_participants', { user_id: me }).map((p) => Number(p.chat_thread_id)));
  const shared = db.where('chat_participants', { user_id: book.owner_id }).find((p) => mine.has(Number(p.chat_thread_id)));
  let threadId;
  if (shared) {
    threadId = Number(shared.chat_thread_id);
    db.update('chat_threads', { id: threadId }, { preview });
  } else {
    threadId = db.insert('chat_threads', { ref_id: null, subject: null, preview, type: 'user' }).id;
    for (const uid of [me, book.owner_id]) db.insert('chat_participants', { chat_thread_id: threadId, user_id: uid, ref_id: null, type: 'user' });
  }
  db.insert('chat_messages', { chat_thread_id: threadId, user_id: me, ref_id: book.id, type: 'book', body: String(book.details || '').slice(0, 500), state: 'unread' });
  return threadId;
}, { auth: true });

// show: with user, owner, service ('' = Laravel's empty body for null)
route.get('/book/{id}', (req) => {
  const b = db.find('books', req.params.id);
  if (!b) return '';
  return { ...b, user: bookUser(b.user_id), owner: bookUser(b.owner_id), service: bookService(b.service_id) };
}, { auth: true });

// status: inquiry -> accepted | cancelled | rescheduled (no ownership check in PHP)
route.put('/book/status/{id}', (req) => {
  db.update('books', { id: req.params.id }, { status: req.input('status') });
  return true;
}, { auth: true });

// reschedule: new date/time, status = rescheduled
route.put('/book/resched/{id}', (req) => {
  const patch = { status: 'rescheduled' };
  if (req.input('pref_date') != null) patch.pref_date = toDate(req.input('pref_date'));
  if (req.input('start_time') != null) patch.start_time = toTime(req.input('start_time'));
  db.update('books', { id: req.params.id }, patch);
  return true;
}, { auth: true });
