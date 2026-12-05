/*
 * Stand-in for laravel-echo + pusher-js. Channels are local: the mock backend
 * emits events through window.__ssEchoBus so realtime UI (new chat messages,
 * unread badges) still works without a websocket server.
 */
const listeners = new Map(); // channel -> [{event, cb}]

export const bus = {
  emit(channel, event, payload) {
    (listeners.get(channel) || []).forEach((l) => {
      if (l.event === event || l.event === '.' + event || '.' + l.event === event) {
        try {
          l.cb(payload);
        } catch (e) {
          console.error('[selectstart demo] echo listener error', e);
        }
      }
    });
  },
};
window.__ssEchoBus = bus;

class Channel {
  constructor(name) {
    this.name = name;
  }
  listen(event, cb) {
    if (!listeners.has(this.name)) listeners.set(this.name, []);
    listeners.get(this.name).push({ event, cb });
    return this;
  }
  stopListening(event) {
    listeners.set(this.name, (listeners.get(this.name) || []).filter((l) => l.event !== event));
    return this;
  }
  notification() {
    return this;
  }
  whisper() {
    return this;
  }
  listenForWhisper() {
    return this;
  }
  here() {
    return this;
  }
  joining() {
    return this;
  }
  leaving() {
    return this;
  }
}

export default class Echo {
  constructor(options) {
    this.options = options;
    this.connector = { pusher: { connection: { bind() {} } } };
  }
  channel(name) {
    return new Channel(name);
  }
  private(name) {
    return new Channel(name);
  }
  join(name) {
    return new Channel(name);
  }
  leave(name) {
    listeners.delete(name);
  }
  leaveChannel(name) {
    listeners.delete(name);
  }
  socketId() {
    return 'demo-socket';
  }
}
