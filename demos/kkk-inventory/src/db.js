/* The demo's "MySQL": tables kept in localStorage, built from seed.json on first visit. */
(function (KKK) {
  "use strict";

  var KEY = "kkk-inventory-db-v1";
  var data = null;

  // Seed times are minutes from today's midnight, so the data always ends today.
  function materialize(seed) {
    var now = Date.now();
    var midnight = new Date(new Date().setHours(0, 0, 0, 0)).getTime();
    var stamp = function (min) { return KKK.stamp(new Date(Math.min(midnight + min * 60000, now - 2 * 60000))); };
    var setup = stamp(seed.setup_at);
    var db = {};
    Object.keys(seed).forEach(function (name) {
      if (!Array.isArray(seed[name])) return;
      db[name] = seed[name].map(function (r) {
        r = Object.assign({}, r);
        if (name === "user_types" || name === "po_types") return r;
        r.created_at = typeof r.created_at === "number" ? stamp(r.created_at) : setup;
        r.updated_at = typeof r.updated_at === "number" ? stamp(r.updated_at) : r.created_at;
        if (name === "users") r.password = "demo";
        if (name !== "stocks" && name !== "audits") r.deleted_at = null;
        return r;
      });
    });
    return db;
  }

  function load() {
    if (data) return data;
    try { data = JSON.parse(localStorage.getItem(KEY)); } catch (e) { data = null; }
    if (!data || !data.stocks) { data = materialize(KKK.seed); save(); }
    return data;
  }
  var depth = 0;
  function save() {
    if (depth) return;
    try { localStorage.setItem(KEY, JSON.stringify(data)); }
    catch (e) { console.warn("Demo data could not be saved (storage full?)", e); }
  }

  // Another tab changed the data: drop the cached copy so the next read sees it.
  window.addEventListener("storage", function (e) { if (e.key === KEY || e.key === null) data = null; });

  KKK.db = {
    table: function (name) { return load()[name]; },
    insert: function (name, row) {
      var rows = load()[name];
      row.id = rows.reduce(function (mx, r) { return Math.max(mx, r.id); }, 0) + 1;
      rows.push(row);
      save();
      return row;
    },
    find: function (name, id) { return load()[name].find(function (r) { return r.id == id; }) || null; },
    save: save,
    // DB::beginTransaction() / commit() / rollback()
    transaction: function (fn) {
      var before = JSON.stringify(load());
      depth++;
      try { var out = fn(); depth--; save(); return out; }
      catch (err) { depth--; data = JSON.parse(before); throw err; }
    },
    reset: function () { localStorage.removeItem(KEY); data = null; },
  };
})((window.KKK = window.KKK || {}));
