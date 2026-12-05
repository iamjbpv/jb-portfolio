/* The Laravel side, ported to the browser: routes, middleware, validation and the seven
 * controllers from app/Http/Controllers. AJAX calls arrive through the axios shim (axios.js);
 * full pages are rendered by boot.js through renderPage(). */
(function (KKK) {
  "use strict";

  var H = KKK.H, db = KKK.db;
  var SESSION = "kkk-demo-session-v1";
  var DEFAULT_USER = 1;
  var USER_BOSS = 1, USER_ADMIN = 2, USER_HQ = 3, USER_BRANCH_MANAGER = 4;
  var PER_PAGE = 15;

  /* ---------------- helpers ---------------- */
  var now = function () { return KKK.stamp(new Date()); };
  var addDays = function (n) { return KKK.stamp(new Date(Date.now() + n * 864e5)); };
  var clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  var like = function (v, kw) { return String(v == null ? "" : v).toLowerCase().indexOf(String(kw).toLowerCase()) !== -1; };
  var e = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;"); };
  var alive = function (r) { return !r.deleted_at; };
  var byDesc = function (k) { return function (a, b) { return a[k] < b[k] ? 1 : a[k] > b[k] ? -1 : b.id - a.id; }; };
  function HttpError(status, data) { this.status = status; this.data = data || { message: "" }; }

  function publicUser(u) {
    if (!u) return null;
    var o = Object.assign({}, u);
    delete o.password; delete o.remember_token;
    return o;
  }
  var userRow = function (id) { return db.find("users", id); };      // withTrashed()
  var mini = function (u, fields) {
    if (!u) return null;
    var o = {};
    (fields || ["id", "full_name"]).forEach(function (f) { o[f] = u[f]; });
    return o;
  };

  var server = (KKK.server = {});

  server.authUser = function () {
    var s = localStorage.getItem(SESSION);
    if (s === "out") return null;
    var u = db.find("users", s || DEFAULT_USER);
    return u && alive(u) ? u : null;
  };
  server.login = function (id) { localStorage.setItem(SESSION, String(id)); };
  server.logout = function () { localStorage.setItem(SESSION, "out"); };

  function audit(tx_type, info, userId) {
    var t = now();
    db.insert("audits", { user_id: userId || server.authUser().id, tx_type: tx_type, transaction_info: info, created_at: t, updated_at: t });
  }

  // Laravel's ConvertEmptyStringsToNull + TrimStrings middleware
  function cleanInput(v, key) {
    if (typeof v === "string") { if (key !== "password" && key !== "password_confirmation") v = v.trim(); return v === "" ? null : v; }
    if (Array.isArray(v)) return v.map(function (x) { return cleanInput(x); });
    if (v && typeof v === "object" && !v.__file) { var o = {}; Object.keys(v).forEach(function (k) { o[k] = cleanInput(v[k], k); }); return o; }
    return v;
  }

  function makeRequest(input, name, ajax) {
    var proto = {
      input: function () { return input; },
      route: function () { return { getName: function () { return name; } }; },
      ajax: function () { return ajax; },
      filled: function (k) { return input[k] !== null && input[k] !== undefined && input[k] !== ""; },
    };
    return Object.assign(Object.create(proto), input);
  }

  /* ---------------- validation (subset of Illuminate\Validation) ---------------- */
  var MESSAGES = {
    required: "The :attribute field is required.",
    required_if: "The :attribute field is required when :other is :value.",
    min: "The :attribute must be at least :min characters.",
    max: "The :attribute may not be greater than :max characters.",
    in: "The selected :attribute is invalid.",
    email: "The :attribute must be a valid email address.",
    unique: "The :attribute has already been taken.",
    same: "The :attribute and :other must match.",
    numeric: "The :attribute must be a number.",
    starts_with: "The :attribute must start with one of the following: :values",
    digits: "The :attribute must be :digits digits.",
    mimes: "The :attribute must be a file of type: :values.",
  };

  function validate(input, rules, custom, names) {
    custom = custom || {}; names = names || {};
    var errors = {};
    var attr = function (f) { return names[f] || f.replace(/_/g, " "); };
    Object.keys(rules).forEach(function (field) {
      var list = rules[field], val = input[field];
      var empty = val === null || val === undefined || val === "" || (Array.isArray(val) && !val.length);
      var bail = list.indexOf("bail") !== -1;
      var msgs = [];
      for (var i = 0; i < list.length; i++) {
        var rule = list[i];
        if (typeof rule === "string" && (rule === "bail" || rule === "nullable" || !rule)) continue;
        var rname, arg;
        if (typeof rule === "function") { rname = rule.ruleName; arg = rule; }
        else { var c = rule.indexOf(":"); rname = c < 0 ? rule : rule.slice(0, c); arg = c < 0 ? "" : rule.slice(c + 1); }
        var implicit = rname === "required" || rname === "required_if" || rname === "same";
        if (empty && !implicit) continue;
        var ok = true, rep = {};
        switch (rname) {
          case "required": ok = !empty; break;
          case "required_if": { var p = arg.split(","); ok = !(String(input[p[0]]) === p[1] && empty); rep = { other: attr(p[0]), value: p[1] }; break; }
          case "min": ok = String(val).length >= +arg; rep = { min: arg }; break;
          case "max": ok = String(val).length <= +arg; rep = { max: arg }; break;
          case "in": ok = arg(val); break;
          case "unique": ok = arg(val); break;
          case "email": ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(val)); break;
          case "same": ok = (input[arg] == null ? null : input[arg]) === (empty ? null : val); rep = { other: attr(arg) }; break;
          case "numeric": ok = /^-?\d+(\.\d+)?$/.test(String(val)); break;
          case "starts_with": ok = arg.split(",").some(function (s) { return String(val).indexOf(s) === 0; }); rep = { values: arg }; break;
          case "digits": ok = /^\d+$/.test(String(val)) && String(val).length === +arg; rep = { digits: arg }; break;
          case "mimes": ok = !!(val && val.__file && arg.split(",").indexOf((val.name.split(".").pop() || "").toLowerCase()) !== -1); rep = { values: arg.replace(/,/g, ", ") }; break;
        }
        if (!ok) {
          var msg = custom[field + "." + rname] || MESSAGES[rname];
          msg = msg.replace(":attribute", attr(field));
          Object.keys(rep).forEach(function (k) { msg = msg.replace(":" + k, rep[k]); });
          msgs.push(msg);
          if (bail) break;
        }
      }
      if (msgs.length) errors[field] = msgs;
    });
    if (Object.keys(errors).length) throw new HttpError(422, { message: "The given data was invalid.", errors: errors });
    var out = {};
    Object.keys(rules).forEach(function (f) { if (f in input) out[f] = input[f]; });
    return out;
  }
  var ruleIn = function (values) { var f = function (v) { return values.map(String).indexOf(String(v)) !== -1; }; f.ruleName = "in"; return f; };
  var ruleUnique = function (fn) { fn.ruleName = "unique"; return fn; };

  /* ---------------- shared queries ---------------- */
  function globals() {
    return {
      branches: db.table("branches").filter(alive).sort(function (a, b) { return a.branch_name.localeCompare(b.branch_name); }),
      users: db.table("users").filter(alive).map(publicUser).sort(function (a, b) { return a.full_name.localeCompare(b.full_name); }),
      priorities: db.table("priorities"),
    };
  }

  function ticketScope(me) {
    return function (t) {
      if (me.user_type_id === USER_BRANCH_MANAGER) return t.branch_id == me.branch_id || t.user_id == me.id || t.assigned_to == me.id;
      if (me.user_type_id === USER_HQ) return t.user_id == me.id || t.assigned_to == me.id;
      return true;
    };
  }
  function ticketFilters(req) {
    return function (t) {
      if (req.type && t.status != req.type) return false;
      if (req.branch_id) {
        if (req.branch_id === "Office") { if (t.branch_id != null) return false; }
        else if (t.branch_id != req.branch_id) return false;
      }
      return true;
    };
  }
  function sortTickets(a, b) {
    return a.status - b.status || (a.updated_at < b.updated_at ? 1 : a.updated_at > b.updated_at ? -1 : b.id - a.id);
  }
  function withCreator(t) { return Object.assign({}, t, { creator: mini(userRow(t.user_id)) }); }
  function ticketRows(req, me, extra) {
    return db.table("tickets").filter(alive).filter(ticketFilters(req)).filter(ticketScope(me)).filter(extra || function () { return true; })
      .sort(sortTickets).map(withCreator);
  }
  function paginate(rows, req, routeName) {
    return new KKK.Paginator(rows, PER_PAGE, req.page, H.route(routeName), req.input());
  }
  var ok = function (msg) { return { code: 1, toast_type: "success", toast_title: "Success", toast_message: msg }; };

  // Ticket rows joined with branch and user names (ReportsController / App\Report).
  function reportRows(where, from, to) {
    return db.table("tickets").filter(alive).filter(where).filter(function (t) {
      var c = KKK.parseDate(t.created_at); return c >= from && c <= to;
    }).sort(sortTickets).map(function (t) {
      var b = db.find("branches", t.branch_id), a = userRow(t.assigned_to), u = userRow(t.user_id);
      return Object.assign({}, t, { branch_name: b ? b.branch_name : null, assigned: a ? a.full_name : null, full_name: u ? u.full_name : null });
    });
  }
  server.reportRows = reportRows;

  /* ---------------- events (Laravel Echo) ---------------- */
  // Events marked dontBroadcastToCurrentUser() only reach other tabs; the rest reach this one too.
  function broadcast(ch, ev, payload, toSelf) { KKK.echo.emit(ch, ev, clone(payload), toSelf); }

  /* ---------------- controllers ---------------- */
  var C = {};

  // DashboardController
  function dashboardVars(me) {
    var basic = me.user_type_id === USER_HQ || me.user_type_id === USER_BRANCH_MANAGER;
    var mine = function (t) { return !basic || t.user_id == me.id || t.assigned_to == me.id; };
    var all = db.table("tickets").filter(alive);
    var scoped = all.filter(mine);
    var count = function (s) { return scoped.filter(function (t) { return t.status === s; }).length; };
    var total = scoped.length, pct = function (n) { return total ? Math.round((n / total) * 10000) / 100 : 0; };
    var data = {
      total_ticket: total,
      unassigned: pct(count(1)), unassigned_count: count(1),
      pending: pct(count(2)), pending_count: count(2),
      completed: pct(count(3)), completed_count: count(3),
    };
    var year = new Date().getFullYear();
    var annual = [];
    for (var mth = 0; mth < 12; mth++) {
      var start = new Date(year, mth, 1), end = new Date(year, mth + 1, 0, 23, 59, 59);
      var inMonth = all.filter(function (t) {
        var c = KKK.parseDate(t.created_at);
        return c >= start && c <= end && (me.user_type_id === USER_ADMIN || me.user_type_id === USER_BOSS || t.user_id == me.id || t.assigned_to == me.id);
      });
      var by = function (s) { return inMonth.filter(function (t) { return t.status === s; }).length; };
      annual.push({ m: KKK.phpDate("Y-m-d", start), Unassigned: by(1), Pending: by(2), Completed: by(3), Total: inMonth.length });
    }
    var groups = {};
    all.forEach(function (t) {
      var b = t.branch_id ? db.find("branches", t.branch_id) : null;
      var k = b ? b.id : "Office";
      groups[k] = groups[k] || { label: b ? b.branch_name : "Office", branchid: b ? b.id : "Office", color: b ? b.branch_color : "#bf3030", value: 0 };
      groups[k].value++;
    });
    var perBranch = Object.keys(groups).map(function (k) { return groups[k]; })
      .sort(function (a, b) { return a.color < b.color ? 1 : a.color > b.color ? -1 : b.value - a.value; });
    var latest = all.slice().sort(byDesc("created_at")).slice(0, 5);
    return { data: data, annual_ticket: annual, ticket_perbranch: perBranch, latest_tickets: latest, BasicUser: basic };
  }

  // TicketController
  C.ticket_list = function (req, me) {
    var tickets = paginate(ticketRows(req, me), req, "ticket_list");
    if (req.ajax()) return H.view("paginations.ticket-result", { tickets: tickets, title: "Ticket Name", global: globals() });
    return { view: "ticket", vars: { tickets: tickets, title: "Ticket Name" } };
  };
  C.ticket_search = function (req, me) {
    var kw = req.keyword || "";
    var rows = ticketRows(req, me, function (t) { return like(t.subject, kw) || like(t.id, kw); });
    return H.view("paginations.ticket-result", { tickets: paginate(rows, req, "ticket_search"), title: "Ticket Name" });
  };
  C.ticket_read = function (req, me) {
    var t = db.table("tickets").filter(alive).filter(ticketFilters(req)).filter(ticketScope(me)).find(function (x) { return x.id == req.id; });
    var result = null;
    if (t) {
      var b = t.branch_id ? db.find("branches", t.branch_id) : null;
      result = Object.assign(withCreator(t), {
        replies: db.table("replies").filter(function (r) { return r.ticket_id == t.id; }).sort(function (a, b) { return a.id - b.id; }).map(function (r) {
          var u = userRow(r.user_id);
          return { id: u.id, full_name: u.full_name, image: u.image, pivot: { ticket_id: r.ticket_id, user_id: r.user_id, id: r.id, message: r.message, image: r.image, created_at: r.created_at } };
        }),
        branch_details: b ? mini(b, ["id", "branch_name"]) : null,
      });
    }
    return { result: result, search_url: H.route("ticket_search") };
  };
  C.ticket_delete = function (req, me) {
    var t = db.table("tickets").filter(alive).filter(ticketScope(me)).find(function (x) { return x.id == req.id; });
    if (t) {
      broadcast("ticket-delete", "TicketDeleted", { ticket_id: t.id }, true);
      t.deleted_at = now();
      db.save();
      audit("Deleted Ticket", "Ticket # : " + t.id);
    }
    return { code: !!t, search_url: H.route("ticket_search") };
  };
  C.ticket_store = function (req, me) {
    var priorities = db.table("priorities");
    var v = validate(req, {
      image: ["nullable", "mimes:jpg,jpeg,png"],
      subject: ["required", "min:6", "max:30"],
      for: ["required"],
      priority: ["required", ruleIn(priorities.map(function (p) { return p.id; }))],
      branch_id: ["nullable", ruleIn(db.table("branches").map(function (b) { return b.id; }))],
      assigned_to: ["nullable", ruleIn(db.table("users").map(function (u) { return u.id; }))],
      description: ["required", "min:5"],
    });
    var p = priorities.find(function (x) { return x.id == v.priority; });
    var t = now();
    var ticket = db.insert("tickets", {
      user_id: me.id, assigned_to: req.assigned_to ? +req.assigned_to : null,
      branch_id: req.branch_id ? +req.branch_id : me.user_type_id === USER_BRANCH_MANAGER ? me.branch_id : null,
      for: v.for, subject: v.subject, description: v.description, shortened_url: null,
      image: req.image && req.image.__file ? req.image.dataUrl : null,
      priority: +v.priority, status: req.assigned_to ? 2 : 1,
      due_at: addDays(p.max_days), completed_at: null, deleted_at: null, created_at: t, updated_at: t,
    });
    var assigned = req.assigned_to ? userRow(req.assigned_to) : null;
    audit("Created Ticket", "Ticket # : " + ticket.id + (assigned ? " and assigned to " + assigned.full_name : ""));
    broadcast("ticket", "TicketCreated", { ticket: withCreator(ticket) }, false);
    return Object.assign(ok("Awesome! Ticket created."), { search_url: H.route("ticket_search") });
  };
  function ticketState(t, msg) {
    return Object.assign(ok(msg), { assigned_to: t.assigned_to, priority: t.priority, status: t.status, due_at: t.due_at || "", completed_at: t.completed_at || "" });
  }
  C.ticket_assign = function (req) {
    var u = userRow(req.assigned_to), t = db.find("tickets", req.ticket_id);
    if (!u || !t) throw new HttpError(404);
    var p = db.find("priorities", t.priority);
    Object.assign(t, { due_at: addDays(p.max_days), status: 2, assigned_to: u.id, updated_at: now() });
    db.save();
    broadcast("ticket-update", "TicketUpdated", { ticket: withCreator(t) }, false);
    audit("Assigned Ticket", "Ticket # " + t.id + " Assigned To " + u.full_name);
    return ticketState(t, "Awesome! Ticket assigned.");
  };
  C.ticket_priority = function (req) {
    var t = db.find("tickets", req.ticket_id), p = db.find("priorities", req.priority_id);
    if (!t || !p) throw new HttpError(404);
    if (t.assigned_to) t.status = 2;
    Object.assign(t, { priority: p.id, due_at: addDays(p.max_days), updated_at: now() });
    db.save();
    broadcast("ticket-update", "TicketUpdated", { ticket: withCreator(t) }, false);
    return ticketState(t, "Awesome! Priority changed.");
  };
  C.ticket_feedback = function (req, me) {
    var t = db.find("tickets", req.ticket_id);
    if (!t) throw new HttpError(404);
    var stamp = now();
    var img = req.image && req.image.__file && /^image\/(jpeg|png|gif)$/.test(req.image.type) ? req.image.dataUrl : null;
    var reply = db.insert("replies", { user_id: me.id, ticket_id: t.id, message: e(req.message || ""), image: img, created_at: stamp, updated_at: stamp });
    broadcast("feedback", "FeedbackSent", { feedback: feedbackPayload(reply, me, t) }, false);
    KKK.sim && KKK.sim.replyTo(t.id, me.id);
    var out = { user_id: me.id, ticket_id: String(t.id), message: reply.message, updated_at: stamp, created_at: stamp, id: reply.id };
    if (img) out.image = img;
    return out;
  };
  function feedbackPayload(reply, u, t) {
    return {
      full_name: u.full_name, user_id: u.id, user_photo: u.image, ticket_id: String(t.id), message: reply.message,
      created_at: reply.created_at, attachment: reply.image, ticket_branch_id: t.branch_id, ticket_assigned_to: t.assigned_to, ticket_user_id: t.user_id,
    };
  }
  server.feedbackPayload = feedbackPayload;
  function closeable(req, me, wantCompleted) {
    var t = db.table("tickets").filter(alive).find(function (x) {
      return x.id == req.ticket_id && (wantCompleted ? x.status === 3 : x.status !== 3) &&
        !((me.user_type_id === USER_HQ || me.user_type_id === USER_BRANCH_MANAGER) && x.user_id != me.id);
    });
    if (!t) throw new HttpError(404);
    return t;
  }
  C.ticket_close = function (req, me) {
    var t = closeable(req, me, false);
    Object.assign(t, { completed_at: now(), status: 3, updated_at: now() });
    db.save();
    audit("Closed Ticket", "Ticket # : " + t.id);
    broadcast("ticket-update", "TicketUpdated", { ticket: withCreator(t) }, false);
    return withCreator(t);
  };
  C.ticket_open = function (req, me) {
    var t = closeable(req, me, true);
    Object.assign(t, { completed_at: null, status: t.assigned_to ? 2 : 1, updated_at: now() });
    db.save();
    audit("Re-Open Ticket", "Ticket # : " + t.id);
    broadcast("ticket-update", "TicketUpdated", { ticket: withCreator(t) }, false);
    return withCreator(t);
  };

  // BranchController
  var branchRows = function (kw) {
    return db.table("branches").filter(alive).filter(function (b) { return !kw || like(b.branch_name, kw); })
      .sort(function (a, b) { return a.branch_name.localeCompare(b.branch_name); });
  };
  C.branch_list = function (req) {
    var branches = paginate(branchRows(), req, "branch_list");
    if (req.ajax()) return H.view("paginations.branch-result", { branches: branches, title: "Branch Name" });
    return { view: "branch", vars: { branches: branches, title: "Branch Name" } };
  };
  C.branch_read = function (req) {
    var b = db.table("branches").filter(alive).find(function (x) { return x.id == req.id; }) || null;
    return { result: b, search_url: H.route("branch_search") };
  };
  C.branch_search = function (req) {
    return H.view("paginations.branch-result", { branches: paginate(branchRows(req.keyword || ""), req, "branch_search"), title: "Branch Name" });
  };
  C.branch_delete = function (req) {
    var b = db.table("branches").filter(alive).find(function (x) { return x.id == req.id; });
    if (b) { audit("Deleted Branch", b.branch_name); b.deleted_at = now(); db.save(); }
    return { code: !!b, search_url: H.route("branch_search") };
  };
  C.branch_store = function (req) {
    var v = validate(req, {
      branch_name: ["required", "max:100"],
      branch_address: ["required", "min:5", "max:200"],
      branch_color: ["required", "min:7"],
    }, {}, { branch_name: "branch name", branch_address: "branch address" });
    var b = db.table("branches").find(function (x) { return x.id == req.id; });
    var old = null, t = now();
    if (b) { old = b.branch_name + " To "; Object.assign(b, v, { updated_at: t }); db.save(); }
    else b = db.insert("branches", Object.assign({ deleted_at: null, created_at: t, updated_at: t }, v));
    audit(old ? "Modified Branch" : "Created Branch", (old || "") + b.branch_name);
    return Object.assign(ok("Awesome! Branch saved."), { search_url: H.route("branch_search") });
  };

  // UserController
  function userRows(req, me, kw) {
    return db.table("users").filter(alive).filter(function (u) {
      if (u.id === me.id) return false;
      if (me.user_type_id === USER_ADMIN && [USER_HQ, USER_BRANCH_MANAGER].indexOf(u.user_type_id) === -1) return false;
      if (kw && !(like(u.full_name, kw) || like(u.email, kw))) return false;
      if (kw !== undefined && req.type && u.user_type_id != req.type) return false;
      return true;
    }).sort(byDesc("updated_at")).map(function (u) {
      return Object.assign(publicUser(u), { user_type: mini(db.find("user_types", u.user_type_id), ["id", "name"]) });
    });
  }
  var allowedTypes = function (me) {
    return db.table("user_types").filter(function (t) { return me.user_type_id !== USER_ADMIN || t.id === USER_HQ || t.id === USER_BRANCH_MANAGER; });
  };
  C.user_list = function (req, me) {
    var vars = { users: paginate(userRows(req, me), req, "user_list"), title: "Full Name", hq: USER_HQ, branch_manager: USER_BRANCH_MANAGER };
    if (req.ajax()) return H.view("paginations.user-result", vars);
    vars.user_types = allowedTypes(me);
    vars.branches = db.table("branches").filter(alive);
    return { view: "user", vars: vars };
  };
  C.user_read = function (req, me) {
    var u = db.table("users").filter(alive).find(function (x) {
      return x.id == req.id && (me.user_type_id !== USER_ADMIN || x.user_type_id === USER_HQ || x.user_type_id === USER_BRANCH_MANAGER);
    });
    if (!u) throw new HttpError(404);
    return { cdn: "", result: publicUser(u), search_url: H.route("user_search") };
  };
  C.user_search = function (req, me) {
    return H.view("paginations.user-result", { users: paginate(userRows(req, me, req.keyword || ""), req, "user_search"), title: "Full Name", hq: USER_HQ, branch_manager: USER_BRANCH_MANAGER });
  };
  C.user_delete = function (req, me) {
    var u = db.table("users").filter(alive).find(function (x) {
      return x.id == req.id && x.id !== me.id && (me.user_type_id !== USER_ADMIN || x.user_type_id === USER_HQ || x.user_type_id === USER_BRANCH_MANAGER);
    });
    if (u) { audit("Deleted Account", u.full_name); u.deleted_at = now(); db.save(); }
    return { code: !!u, search_url: H.route("user_search") };
  };
  var userMessages = {
    "branch_id.required_if": "branch field is required.",
    "department_name.required_if": "department name is required.",
    "password.min": "at least 6 characters.",
    "password_confirmation.same": "password does not match.",
    "user_type_id.required": "user type is required.",
    "mobile.required": "mobile is required",
    "mobile.digits": "mobile must be 11 digits",
    "mobile.starts_with": "mobile must start with 09",
    "mobile.numeric": "mobile must be numeric",
  };
  var emailFree = function (ignoreId, includeDeleted) {
    return ruleUnique(function (v) {
      return !db.table("users").some(function (u) { return u.id != ignoreId && (includeDeleted || alive(u)) && String(u.email).toLowerCase() === String(v).toLowerCase(); });
    });
  };
  C.user_store = function (req, me) {
    var existing = db.table("users").find(function (u) { return u.id == req.id; });
    var v = validate(req, {
      image: ["nullable", "mimes:jpg,jpeg,png"],
      password: existing ? ["nullable", "min:6"] : ["required", "min:6"],
      password_confirmation: ["same:password"],
      full_name: ["required", "max:100"],
      email: ["required", "max:254", "email", emailFree(req.id, false)],
      user_type_id: ["required", ruleIn(allowedTypes(me).map(function (t) { return t.id; }))],
      branch_id: ["required_if:user_type_id," + USER_BRANCH_MANAGER, req.user_type_id == USER_BRANCH_MANAGER ? ruleIn(db.table("branches").map(function (b) { return b.id; })) : ""],
      department_name: ["required_if:user_type_id," + USER_HQ],
      mobile: ["bail", "required", "numeric", "starts_with:09", "digits:11"],
    }, userMessages);
    var t = now();
    var fields = { full_name: v.full_name, email: v.email, mobile: v.mobile, user_type_id: +v.user_type_id,
      branch_id: req.user_type_id == USER_BRANCH_MANAGER ? +req.branch_id : null,
      department_name: req.user_type_id == USER_HQ ? req.department_name : null, updated_at: t };
    if (req.image && req.image.__file) fields.image = req.image.dataUrl;
    if (existing) {
      var info = existing.full_name !== v.full_name ? existing.full_name + " To " + v.full_name : "";
      Object.assign(existing, fields); db.save();
      audit("Modified Account", info);
    } else {
      db.insert("users", Object.assign({ image: "storage/images/avatar.svg", password: "demo", remember_token: null, deleted_at: null, created_at: t }, fields));
      audit("Created Account", v.full_name);
    }
    return Object.assign(ok("Awesome! User saved."), { search_url: H.route("user_search") });
  };
  C.profile_store = function (req, me) {
    var v = validate(req, {
      image: ["nullable", "mimes:jpg,jpeg,png"],
      password: ["nullable", "min:6"],
      password_confirmation: ["same:password"],
      full_name: ["required", "max:100"],
      email: ["required", "max:254", "email", emailFree(me.id, true)],
      mobile: ["bail", "required", "numeric", "starts_with:09", "digits:11"],
    }, userMessages);
    Object.assign(me, { full_name: v.full_name, email: v.email, mobile: v.mobile, updated_at: now() });
    if (req.image && req.image.__file) me.image = req.image.dataUrl;
    db.save();
    return ok("Awesome! Profile saved.");
  };

  // ReportsController
  var ALL_TIME = function () { return [new Date(2018, 10, 30), new Date()]; }; // Carbon::parse('2019-00-00') .. now
  C.reports_list = function (req) {
    var r = ALL_TIME();
    var rows = reportRows(function (t) { return !req.type || t.status == req.type; }, new Date(0), r[1]);
    var tickets = paginate(rows, req, "reports_list");
    if (req.ajax()) return H.view("paginations.reports-result", { tickets: tickets, title: "Reports" });
    return { view: "reports", vars: { tickets: tickets, title: "Reports" } };
  };
  C.reports_search = function (req) {
    var kw = Array.isArray(req.keyword) ? req.keyword : [];
    var conds = kw.slice(0, 4).filter(function (i) { return i && i.value != null && i.value !== "All"; });
    var range = ALL_TIME();
    if (kw[4] && kw[5] && kw[4].value && kw[5].value) range = [KKK.parseDate(kw[4].value), KKK.parseDate(kw[5].value)];
    var rows = reportRows(function (t) { return conds.every(function (c) { return String(t[c.name]) === String(c.value); }); }, range[0], range[1]);
    return H.view("paginations.reports-result", { tickets: paginate(rows, req, "reports_search"), title: "Reports" });
  };

  // AuditController
  function auditRows(kw) {
    return db.table("audits").map(function (a) { return Object.assign({}, a, { audit_by: mini(userRow(a.user_id)) }); })
      .filter(function (a) { return !kw || like(a.transaction_info, kw) || like(a.audit_by && a.audit_by.full_name, kw); })
      .sort(byDesc("created_at"));
  }
  C.audit_list = function (req) {
    var audits = paginate(auditRows(), req, "audit_list");
    if (req.ajax()) return H.view("paginations.audit-result", { audits: audits, title: "Audits" });
    return { view: "audit", vars: { audits: audits, title: "Audits" } };
  };
  C.audit_search = function (req) {
    return H.view("paginations.audit-result", { audits: paginate(auditRows(req.keyword || ""), req, "audit_search"), title: "Audits" });
  };

  C.dashboard_list = function (req, me) { return { view: "dashboard", vars: dashboardVars(me) }; };

  /* ---------------- activity played on behalf of other users (demo-bar.js) ---------------- */
  server.systemReply = function (ticketId, userId, message, at) {
    var t = db.find("tickets", ticketId), u = userRow(userId);
    if (!t || !u || t.deleted_at) return null;
    var stamp = at || now();
    var reply = db.insert("replies", { user_id: u.id, ticket_id: t.id, message: e(message), image: null, created_at: stamp, updated_at: stamp });
    return { feedback: feedbackPayload(reply, u, t) };
  };
  server.systemTicket = function (creatorId, f) {
    var p = db.find("priorities", f.priority), t = now();
    var ticket = db.insert("tickets", {
      user_id: creatorId, assigned_to: f.assigned_to || null, branch_id: f.branch_id || null, for: f.for,
      subject: f.subject, description: f.description, shortened_url: null, image: null,
      priority: p.id, status: f.assigned_to ? 2 : 1, due_at: addDays(p.max_days), completed_at: null,
      deleted_at: null, created_at: t, updated_at: t,
    });
    var assigned = f.assigned_to ? userRow(f.assigned_to) : null;
    audit("Created Ticket", "Ticket # : " + ticket.id + (assigned ? " and assigned to " + assigned.full_name : ""), creatorId);
    return { ticket: withCreator(ticket) };
  };

  /* ---------------- routing ---------------- */
  var ADMIN_ONLY = ["branch_list", "branch_store", "branch_search", "branch_read", "branch_delete",
    "user_list", "user_store", "user_search", "user_read", "user_delete",
    "ticket_delete", "ticket_assign", "ticket_priority", "reports_list", "reports_search", "reports_export", "audit_list", "audit_search"];
  server.PAGES = ["dashboard_list", "ticket_list", "branch_list", "user_list", "reports_list", "audit_list"];
  server.isAdminOnly = function (name) { return ADMIN_ONLY.indexOf(name) !== -1; };
  server.routeFor = function (path) {
    return Object.keys(KKK.ROUTES).find(function (n) { return KKK.ROUTES[n] === path; }) || null;
  };

  // Full page render (non-AJAX GET).
  server.renderPage = function (name, query) {
    var me = server.authUser();
    var req = (KKK.currentRequest = makeRequest(cleanInput(query || {}), name, false));
    var res = C[name](req, me);
    var vars = Object.assign({ global: globals(), errors: { count: function () { return 0; } } }, res.vars);
    return H.view(res.view, vars);
  };
  server.renderLogin = function (failed) {
    KKK.currentRequest = makeRequest({}, "login", false);
    return H.view("auth.login", { errors: { count: function () { return failed ? 1 : 0; } } });
  };

  // AJAX: resolves {status, data} like an HTTP response.
  server.handle = function (path, input) {
    var name = server.routeFor(path);
    var me = server.authUser();
    if (!name || !C[name]) return { status: 404, data: { message: "" } };
    if (!me) return { status: 401, data: { message: "Unauthenticated." } };
    if (server.isAdminOnly(name) && [USER_BOSS, USER_ADMIN].indexOf(me.user_type_id) === -1) return { status: 403, data: { message: "This action is unauthorized." } };
    var req = (KKK.currentRequest = makeRequest(cleanInput(input), name, true));
    try {
      var out = C[name](req, me);
      if (KKK.onAction) setTimeout(function () { KKK.onAction(name, req, out, me); }, 0);
      return { status: 200, data: typeof out === "string" ? out : clone(out) };
    } catch (err) {
      if (err instanceof HttpError) return { status: err.status, data: err.data };
      console.error(err);
      return { status: 500, data: { message: "Server Error" } };
    }
  };
})((window.KKK = window.KKK || {}));
