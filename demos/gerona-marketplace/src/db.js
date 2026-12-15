/* Tables in localStorage, one copy per visitor. */
(function (GM) {
  "use strict";

  var KEY = "gerona-marketplace-db-v1";
  var PK = { user_accounts: "user_id", products: "product_id", category: "category_id", carousel: "carousel_id", cart: "cart_id", orders: "order_id", order_items: "order_items_id", brgy: "brgy_id", unit: "unit_id" };
  var two = function (n) { return (n < 10 ? "0" : "") + n; };
  var data = null;

  GM.stamp = function (d) {
    return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()) + " " + two(d.getHours()) + ":" + two(d.getMinutes()) + ":" + two(d.getSeconds());
  };

  function load() {
    if (data) return data;
    try { data = JSON.parse(localStorage.getItem(KEY)); } catch (e) { data = null; }
    if (!data) { data = GM.seed(); save(); }
    return data;
  }
  // Uploaded photos are the only thing that could fill the storage; say so instead of losing the change quietly.
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
    catch (e) { console.warn("The browser's storage is full; this change lasts until the page is closed.", e); return false; }
  }

  GM.db = {
    table: function (name) { return load()[name]; },
    find: function (name, id) { var pk = PK[name]; return load()[name].find(function (r) { return r[pk] == id; }) || null; },
    insert: function (name, row) {
      var pk = PK[name], t = load()[name];
      row[pk] = t.reduce(function (m, r) { return Math.max(m, r[pk]); }, 0) + 1;
      t.push(row); save();
      return row;
    },
    update: function (name, id, attrs) { var r = this.find(name, id); if (r) { Object.assign(r, attrs); save(); } return r; },
    remove: function (name, fn) { var d = load(); d[name] = d[name].filter(function (r) { return !fn(r); }); save(); },
    reset: function () { localStorage.removeItem(KEY); data = null; load(); },
  };
  window.addEventListener("storage", function (e) { if (e.key === KEY) data = null; });
})((window.GM = window.GM || {}));
