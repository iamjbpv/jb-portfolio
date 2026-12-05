/* The demo's "MySQL": tables kept in localStorage, built from seed.json on first visit. */
(function (KKK) {
  "use strict";

  var KEY = "kkk-demo-db-v1";
  var MIN = 60 * 1000;
  var data = null;

  // Seed times are relative: each ticket has a position f in [0, 1] inside a window that ends
  // now and starts on Jan 1 (so the dashboard's annual chart is filled), or 300 days back early
  // in the year. Everything else is an offset in minutes from its ticket's creation time.
  function materialize(seed) {
    var now = Date.now();
    var jan1 = new Date(new Date().getFullYear(), 0, 1).getTime();
    var start = now - jan1 < 75 * 24 * 60 * MIN ? now - 300 * 24 * 60 * MIN : jan1;
    var latest = now - 20 * MIN;
    var stamp = function (ms) { return KKK.stamp(new Date(ms)); };
    var clamp = function (ms) { return Math.min(ms, now - 2 * MIN); };
    var created = {};

    var db = {
      user_types: seed.user_types.map(function (r) { return Object.assign({ created_at: null, updated_at: null }, r); }),
      priorities: seed.priorities.slice(),
      branches: [], users: [], tickets: [], replies: [], audits: [],
    };
    var setupAt = stamp(start - 41 * 24 * 60 * MIN);
    seed.branches.forEach(function (b) { db.branches.push(Object.assign({}, b, { deleted_at: null, created_at: setupAt, updated_at: setupAt })); });
    seed.users.forEach(function (u) { db.users.push(Object.assign({}, u, { password: "demo", deleted_at: null, created_at: setupAt, updated_at: setupAt })); });

    seed.tickets.forEach(function (t) {
      var c = Math.min(start + t.f * (latest - start), latest);
      created[t.id] = c;
      var completed = t.completed_offset == null ? null : clamp(c + t.completed_offset * MIN);
      db.tickets.push({
        id: t.id, user_id: t.user_id, assigned_to: t.assigned_to, branch_id: t.branch_id, for: t.for,
        subject: t.subject, description: t.description, shortened_url: null, image: t.image,
        priority: t.priority, status: t.status,
        due_at: stamp(c + t.due_offset * MIN), completed_at: completed ? stamp(completed) : null,
        deleted_at: null, created_at: stamp(c), updated_at: stamp(completed || c), _u: completed || c,
      });
    });
    seed.replies.forEach(function (r, i) {
      var at = clamp(created[r.ticket_id] + r.offset * MIN);
      db.replies.push({ id: i + 1, user_id: r.user_id, ticket_id: r.ticket_id, message: r.message, image: r.image, created_at: stamp(at), updated_at: stamp(at) });
      var t = db.tickets[r.ticket_id - 1];
      if (at > t._u) { t._u = at; t.updated_at = stamp(at); }
    });
    db.tickets.forEach(function (t) { delete t._u; });
    seed.audits
      .map(function (a) { return Object.assign({}, a, { at: a.ticket_id ? clamp(created[a.ticket_id] + a.offset * MIN) : start + a.offset * MIN }); })
      .sort(function (a, b) { return a.at - b.at; })
      .forEach(function (a, i) {
        db.audits.push({ id: i + 1, user_id: a.user_id, tx_type: a.tx_type, transaction_info: a.transaction_info, created_at: stamp(a.at), updated_at: stamp(a.at) });
      });
    return db;
  }

  function load() {
    if (data) return data;
    try { data = JSON.parse(localStorage.getItem(KEY)); } catch (e) { data = null; }
    if (!data || !data.tickets) { data = materialize(KKK.seed); save(); }
    return data;
  }
  function save() {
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
    reset: function () { localStorage.removeItem(KEY); data = null; },
  };
})((window.KKK = window.KKK || {}));
