/* Laravel Echo without the socket.io server: listeners are kept per channel here, and events are
 * relayed to the demo's other open tabs with a BroadcastChannel, which is what the real
 * dontBroadcastToCurrentUser() events did between browsers. */
(function (KKK) {
  "use strict";

  var listeners = {};
  var bus = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("kkk-demo-echo") : null;

  function deliver(ch, ev, payload) {
    // Like a websocket message, arrive after the current call stack (and its UI updates).
    setTimeout(function () {
      ((listeners[ch] || {})[ev] || []).slice().forEach(function (cb) {
        try { cb(JSON.parse(JSON.stringify(payload))); } catch (e) { console.error(e); }
      });
    }, 60);
  }
  if (bus) bus.onmessage = function (m) { deliver(m.data.ch, m.data.ev, m.data.payload); };

  KKK.echo = {
    // toSelf: also deliver in this tab (events that were not marked dontBroadcastToCurrentUser,
    // and events the demo plays on behalf of other users).
    emit: function (ch, ev, payload, toSelf) {
      if (toSelf) deliver(ch, ev, payload);
      if (bus) bus.postMessage({ ch: ch, ev: ev, payload: payload });
    },
    local: deliver,
  };

  window.Echo = {
    channel: function (name) {
      var api = {
        listen: function (ev, cb) {
          ev = String(ev).replace(/^\.?(App\\Events\\)?/, "");
          listeners[name] = listeners[name] || {};
          (listeners[name][ev] = listeners[name][ev] || []).push(cb);
          return api;
        },
        stopListening: function (ev) { if (listeners[name]) delete listeners[name][ev]; return api; },
      };
      return api;
    },
    leaveChannel: function (name) { delete listeners[name]; },
    leave: function (name) { delete listeners[name]; },
    socketId: function () { return "demo"; },
  };
})((window.KKK = window.KKK || {}));
