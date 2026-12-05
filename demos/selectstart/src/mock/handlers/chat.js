/*
 * ChatController (ss_v2/app/Http/Controllers/ChatController.php) – /chat/* routes (all behind `auth`).
 *
 * Realtime: the real backend broadcasts App\Events\MessageSent / MessageRead over Pusher. Here those
 * broadcasts are delivered to in-page subscribers registered with onChatMessage() / onChatEvent(),
 * so the Echo stub can forward them to the `.listen('.MessageSent' | '.MessageRead')` callbacks in
 * TopNav.js, Messages.js and ChatView.js.
 */
import { db, now } from '../db.js';
import { route, paginate, like, validationError } from '../http.js';
import { userWith, userFull } from '../serialize.js';
import { unauthorized } from './groups.js';

// ------------------------------------------------------------------ broadcast stub
const messageSubs = new Set();
const eventSubs = new Set();

/**
 * Subscribe to MessageSent broadcasts. cb(payload, meta)
 *   payload = { message: {...chat_messages row, user:{username,id,state,details}}, threadId, senderId, participantIds, socket: null }
 *             (exactly the public properties of App\Events\MessageSent)
 *   meta    = { event: 'MessageSent', channels: ['chat.<threadId>', 'user.<pid>' for every participant except the sender] }
 * Returns an unsubscribe function.
 */
export function onChatMessage(cb) {
  messageSubs.add(cb);
  return () => messageSubs.delete(cb);
}

/**
 * Subscribe to every chat broadcast: cb(eventName, payload, channels).
 *   'MessageSent' – see onChatMessage
 *   'MessageRead' – { threadId, readerId, readCount, socket: null } on channel 'user.<readerId>'
 */
export function onChatEvent(cb) {
  eventSubs.add(cb);
  return () => eventSubs.delete(cb);
}

function broadcast(event, payload, channels) {
  // async like a websocket push, so the HTTP response resolves first
  setTimeout(() => {
    if (event === 'MessageSent') messageSubs.forEach((cb) => safe(() => cb(payload, { event, channels })));
    eventSubs.forEach((cb) => safe(() => cb(event, payload, channels)));
  }, 0);
}
const safe = (fn) => {
  try {
    fn();
  } catch (e) {
    console.error('[selectstart demo] chat subscriber error', e);
  }
};

// ------------------------------------------------------------------ helpers
const participantIds = (threadId) => db.where('chat_participants', { chat_thread_id: threadId }).map((p) => Number(p.user_id));
const isParticipant = (threadId, user) => participantIds(threadId).includes(Number(user.id));

/** ChatMessage with(['user']) – user select('username','id','state') + details */
const serializeMessage = (m) => ({ ...m, user: userWith(m.user_id, ['username', 'id', 'state']) });

/** Insert a message, refresh the thread preview/updated_at and broadcast MessageSent. */
function createMessage(threadId, userId, body, serviceID) {
  const data = { chat_thread_id: Number(threadId), user_id: Number(userId), ref_id: null, type: 'chat', body, state: 'unread' };
  if (serviceID != null && serviceID !== '') {
    data.ref_id = Number(serviceID);
    data.type = 'service';
  }
  db.update('chat_threads', { id: threadId }, { preview: String(body).slice(0, 256), updated_at: now() });
  const msg = db.insert('chat_messages', data);
  const pids = participantIds(threadId);
  broadcast(
    'MessageSent',
    { message: serializeMessage(msg), threadId: Number(threadId), senderId: Number(userId), participantIds: pids, socket: null },
    [`chat.${threadId}`, ...pids.filter((p) => p !== Number(userId)).map((p) => `user.${p}`)]
  );
  return msg;
}

// Demo auto-reply so the inbox feels alive (no realtime backend). One reply per message, from the other participant.
const REPLIES = [
  'Thanks for the message! (auto-reply from the Selectstart demo)',
  'Sounds good to me 👍 (demo auto-reply)',
  'Got it, I’ll get back to you shortly. (demo auto-reply)',
  'Nice! Let’s set it up. (demo auto-reply)',
  'Awesome, talk soon! 🎮 (demo auto-reply)',
];
function scheduleAutoReply(threadId, senderId) {
  const other = participantIds(threadId).find((p) => p !== Number(senderId));
  if (!other) return;
  setTimeout(() => {
    if (!db.find('chat_threads', threadId)) return;
    createMessage(threadId, other, REPLIES[Math.floor(Math.random() * REPLIES.length)]);
  }, 1500);
}

const requireBody = (body) => {
  if (body == null || String(body).trim() === '') validationError({ body: ['The body field is required.'] });
};

// ------------------------------------------------------------------ routes (api.php order)

// GET /chat/threads?page=&filter=  – threads of the current user, newest activity first
route.get(
  '/chat/threads',
  (req) => {
    const me = Number(req.user.id);
    const filter = req.query.filter;
    let threads = db.where('chat_threads', (t) => isParticipant(t.id, req.user));
    // whereHas participants username LIKE %filter% (any participant, like the PHP query)
    if (filter) threads = threads.filter((t) => participantIds(t.id).some((uid) => like(db.find('users', uid)?.username, filter)));
    const page = paginate(byRecent(threads), req.query.page, 8, '/chat/threads');
    page.data = page.data.map((t) => ({
      ...t,
      messages: db.where('chat_messages', { chat_thread_id: t.id }).map((m) => ({ ...m })),
      participants: db
        .where('chat_participants', (p) => p.chat_thread_id == t.id && Number(p.user_id) !== me) // eslint-disable-line eqeqeq
        .map((p) => db.find('users', p.user_id))
        .filter((u) => u && !u.deleted_at)
        .map((u) => ({ ...userFull(u), pivot: { chat_thread_id: t.id, user_id: u.id } })),
    }));
    return page;
  },
  { auth: true }
);
const byRecent = (rows) => [...rows].sort((a, b) => (a.updated_at < b.updated_at ? 1 : a.updated_at > b.updated_at ? -1 : b.id - a.id));

// GET /chat/check/{userId}  – existing thread shared with that user (empty body when none)
route.get(
  '/chat/check/{id}',
  (req) => {
    const t = db.table('chat_threads').find((th) => {
      const pids = participantIds(th.id);
      return pids.includes(Number(req.params.id)) && pids.includes(Number(req.user.id));
    });
    return t ? { ...t } : '';
  },
  { auth: true }
);

// GET /chat/{id}?page=  – messages (latest first); marks unread ones as read (owner:chat = participant only)
route.get(
  '/chat/{id}',
  (req) => {
    const id = req.params.id;
    if (!db.find('chat_threads', id) || !isParticipant(id, req.user)) return unauthorized();
    // PHP marks every unread message in the thread as read (incl. the reader's own) and broadcasts MessageRead
    const read = db.update('chat_messages', { chat_thread_id: id, state: 'unread' }, (r) => ({ state: 'read', updated_at: r.updated_at })); // keep the original time shown in the UI
    if (read.length) {
      broadcast('MessageRead', { threadId: Number(id), readerId: Number(req.user.id), readCount: read.length, socket: null }, [`user.${req.user.id}`]);
    }
    const rows = db
      .where('chat_messages', { chat_thread_id: id })
      .sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : b.id - a.id));
    return paginate(rows.map(serializeMessage), req.query.page, 8, `/chat/${id}`);
  },
  { auth: true }
);

// POST /chat  {body, userID, serviceID?}  – new thread (also service inquiries); returns the thread id
route.post(
  '/chat',
  (req) => {
    const { body, userID, serviceID } = req.body;
    requireBody(body);
    const thread = db.insert('chat_threads', { ref_id: null, subject: null, preview: String(body).slice(0, 256), type: 'user' });
    for (const uid of [req.user.id, userID]) {
      if (uid == null || uid === '') continue;
      db.insert('chat_participants', { chat_thread_id: thread.id, user_id: Number(uid), ref_id: null, type: 'user', created_at: null, updated_at: null });
    }
    createMessage(thread.id, req.user.id, body, serviceID);
    scheduleAutoReply(thread.id, req.user.id);
    return thread.id;
  },
  { auth: true }
);

// POST /chat/{id}  {body, serviceID?}  – send a message; returns the created message
route.post(
  '/chat/{id}',
  (req) => {
    const id = req.params.id;
    requireBody(req.body.body);
    if (!db.find('chat_threads', id)) return unauthorized();
    const msg = createMessage(id, req.user.id, req.body.body, req.body.serviceID);
    scheduleAutoReply(id, req.user.id);
    return { ...msg };
  },
  { auth: true }
);
