// No-op stand-in for pusher-js (realtime is simulated by the Echo stub).
export default class Pusher {
  constructor() {
    this.connection = { bind() {}, unbind() {}, state: 'connected' };
  }
  subscribe() {
    return { bind() {}, unbind() {} };
  }
  unsubscribe() {}
  disconnect() {}
}
