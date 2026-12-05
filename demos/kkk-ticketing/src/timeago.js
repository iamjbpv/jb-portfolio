/* timeago.js (render / format / cancel) with its English locale, kept live by one timer. */
(function (KKK) {
  "use strict";

  var UNITS = [["second", 60], ["minute", 60], ["hour", 24], ["day", 7], ["week", 365 / 7 / 12], ["month", 12], ["year", Infinity]];
  var nodes = [];

  function format(date) {
    var diff = Math.max(0, (Date.now() - KKK.parseDate(date).getTime()) / 1000);
    if (diff < 10) return "just now";
    for (var i = 0; i < UNITS.length; i++) {
      if (diff < UNITS[i][1] || i === UNITS.length - 1) {
        var n = Math.floor(diff);
        return n === 1 && i > 0 ? "1 " + UNITS[i][0] + " ago" : n + " " + UNITS[i][0] + "s ago";
      }
      diff /= UNITS[i][1];
    }
  }

  function list(x) {
    if (!x) return [];
    if (x.jquery || x instanceof NodeList || Array.isArray(x)) return Array.prototype.slice.call(x);
    return [x];
  }

  function paint(n) { n.textContent = format(n.getAttribute("datetime")); }

  window.timeago = {
    format: format,
    render: function (els) {
      list(els).forEach(function (n) {
        paint(n);
        if (nodes.indexOf(n) === -1) nodes.push(n);
      });
    },
    cancel: function (n) { nodes = n ? nodes.filter(function (x) { return x !== n; }) : []; },
  };

  setInterval(function () {
    nodes = nodes.filter(function (n) { return n.isConnected; });
    nodes.forEach(paint);
  }, 10000);
})((window.KKK = window.KKK || {}));
