/* PHP / Laravel helpers used by the compiled Blade views (the "H" object). */
(function (KKK) {
  "use strict";

  var m = location.pathname.match(/^(.*?\/kkk-inventory)(?=\/|$)/);
  var BASE = (KKK.BASE = m ? m[1] : "");
  // The path as Laravel saw it, for scripts that compare window.location.pathname.
  KKK.pathname = "/" + location.pathname.slice(BASE.length).replace(/^\/+|\/+$/g, "");

  // Route names -> paths, from routes/web.php.
  var ROUTES = (KKK.ROUTES = {
    login: "login", logout: "logout", dashboard: "dashboard",
    purchase_order_approve: "purchase-orders/approve", purchase_order_close: "purchase-orders/close",
    purchase_order_cancel: "purchase-orders/cancel", purchase_order_upload: "purchase-orders/upload",
    purchase_order_show_details: "purchase-orders/show-details", purchase_order_goods_received: "purchase-orders/goods-received",
    purchase_order_print: "purchase-orders/print/{id}",
    issuance_stock: "issuance/get-stocks", issuance_cancel: "issuance/cancel", issuance_print: "issuance/print/{id}",
    expense_report: "expense-report", inventory_report: "inventory-report",
  });
  var LISTS = { product: "products", purchase_order: "purchase-orders", issuance: "issuance", audit_trail: "audit-trail",
    user: "users", supplier: "suppliers", category: "categories", unit: "units", employee: "employees" };
  Object.keys(LISTS).forEach(function (n) {
    ROUTES[n + "_list"] = LISTS[n];
    ["store", "search", "read", "delete"].forEach(function (a) { ROUTES[n + "_" + a] = LISTS[n] + "/" + a; });
  });

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#039;");
  }

  // PHP's echo: null/false -> "", true -> "1".
  function str(v) {
    if (v === null || v === undefined || v === false) return "";
    if (v === true) return "1";
    return String(v);
  }

  /* ---------- dates: Carbon::parse()->format() with PHP date() codes ---------- */
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var pad = function (n, w) { n = String(n); while (n.length < (w || 2)) n = "0" + n; return n; };

  function parseDate(v) {
    if (v instanceof Date) return v;
    var s = String(v);
    var p = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
    if (p) return new Date(+p[1], +p[2] - 1, +p[3], +(p[4] || 0), +(p[5] || 0), +(p[6] || 0));
    return new Date(s);
  }

  function phpDate(fmt, d) {
    var out = "";
    for (var i = 0; i < fmt.length; i++) {
      var c = fmt[i];
      var h = d.getHours();
      switch (c) {
        case "\\": out += fmt[++i] || ""; break;
        case "d": out += pad(d.getDate()); break;
        case "j": out += d.getDate(); break;
        case "D": out += DAYS[d.getDay()].slice(0, 3); break;
        case "l": out += DAYS[d.getDay()]; break;
        case "F": out += MONTHS[d.getMonth()]; break;
        case "M": out += MONTHS[d.getMonth()].slice(0, 3); break;
        case "m": out += pad(d.getMonth() + 1); break;
        case "n": out += d.getMonth() + 1; break;
        case "Y": out += d.getFullYear(); break;
        case "y": out += String(d.getFullYear()).slice(2); break;
        case "a": out += h < 12 ? "am" : "pm"; break;
        case "A": out += h < 12 ? "AM" : "PM"; break;
        case "g": out += (h % 12) || 12; break;
        case "G": out += h; break;
        case "h": out += pad((h % 12) || 12); break;
        case "H": out += pad(h); break;
        case "i": out += pad(d.getMinutes()); break;
        case "s": out += pad(d.getSeconds()); break;
        default: out += c;
      }
    }
    return out;
  }
  KKK.phpDate = phpDate;
  KKK.parseDate = parseDate;
  // Laravel's default model date serialization.
  KKK.stamp = function (d) { return phpDate("Y-m-d H:i:s", d || new Date()); };

  /* ---------- query strings (http_build_query / PHP-style parsing) ---------- */
  function buildQuery(obj, prefix) {
    var parts = [];
    Object.keys(obj).forEach(function (k) {
      var v = obj[k];
      var key = prefix ? prefix + "[" + k + "]" : k;
      if (v === null || v === undefined) return;
      if (typeof v === "object") { var sub = buildQuery(v, key); if (sub) parts.push(sub); }
      else parts.push(encodeURIComponent(key) + "=" + encodeURIComponent(v === true ? 1 : v === false ? 0 : v));
    });
    return parts.join("&");
  }
  function parseQuery(qs) {
    var out = {};
    (qs || "").replace(/^\?/, "").split("&").forEach(function (pair) {
      if (!pair) return;
      var i = pair.indexOf("=");
      var key = decodeURIComponent((i < 0 ? pair : pair.slice(0, i)).replace(/\+/g, " "));
      var val = i < 0 ? "" : decodeURIComponent(pair.slice(i + 1).replace(/\+/g, " "));
      var path = key.match(/^[^[]+|\[[^\]]*\]/g) || [key];
      path = path.map(function (p) { return p[0] === "[" ? p.slice(1, -1) : p; });
      var cur = out;
      for (var j = 0; j < path.length; j++) {
        var k = path[j];
        if (j === path.length - 1) cur[k] = val;
        else cur = cur[k] = cur[k] && typeof cur[k] === "object" ? cur[k] : {};
      }
    });
    // {0:..,1:..} -> arrays, like PHP would hand them to the controller
    return (function arrays(o) {
      if (!o || typeof o !== "object") return o;
      Object.keys(o).forEach(function (k) { o[k] = arrays(o[k]); });
      var keys = Object.keys(o);
      if (keys.length && keys.every(function (k, i) { return String(i) === k; })) return keys.map(function (k) { return o[k]; });
      return o;
    })(out);
  }
  KKK.buildQuery = buildQuery;
  KKK.parseQuery = parseQuery;

  /* ---------- LengthAwarePaginator ---------- */
  function Paginator(all, perPage, page, path, query) {
    this.total = all.length;
    this.perPage = perPage;
    this.lastPageN = Math.max(1, Math.ceil(this.total / perPage));
    this.page = Math.max(1, parseInt(page, 10) || 1);
    this.items = all.slice((this.page - 1) * perPage, this.page * perPage);
    this.path = path;
    this.query = {};
    var self = this;
    Object.keys(query || {}).forEach(function (k) { if (k !== "page") self.query[k] = query[k]; });
  }
  Paginator.prototype = {
    currentPage: function () { return this.page; },
    lastPage: function () { return this.lastPageN; },
    hasMorePages: function () { return this.page < this.lastPageN; },
    onFirstPage: function () { return this.page <= 1; },
    hasPages: function () { return this.page !== 1 || this.hasMorePages(); },
    url: function (p) {
      var params = Object.assign({}, this.query, { page: Math.max(1, p) });
      return this.path + "?" + buildQuery(params);
    },
    previousPageUrl: function () { return this.page > 1 ? this.url(this.page - 1) : null; },
    nextPageUrl: function () { return this.hasMorePages() ? this.url(this.page + 1) : null; },
    appends: function (q) { var self = this; Object.keys(q || {}).forEach(function (k) { if (k !== "page") self.query[k] = q[k]; }); return this; },
    urlRange: function (a, b) { var r = {}; for (var p = a; p <= b; p++) r[p] = this.url(p); return r; },
    // Illuminate\Pagination\UrlWindow (onEachSide = 3)
    elements: function () {
      var last = this.lastPageN, cur = this.page, each = 3, win = each * 2, w;
      if (last < win + 6) w = { first: this.urlRange(1, last), slider: null, last: null };
      else if (cur <= win) w = { first: this.urlRange(1, win + 2), slider: null, last: this.urlRange(last - 1, last) };
      else if (cur > last - win) w = { first: this.urlRange(1, 2), slider: null, last: this.urlRange(last - (win + 2), last) };
      else w = { first: this.urlRange(1, 2), slider: this.urlRange(cur - each, cur + each), last: this.urlRange(last - 1, last) };
      return [w.first, w.slider ? "..." : null, w.slider, w.last ? "..." : null, w.last].filter(Boolean);
    },
    links: function (view) {
      return { __html: H.view(view, { paginator: this, elements: this.elements() }) };
    },
  };
  KKK.Paginator = Paginator;

  /* ---------- Illuminate\Support\Collection (the methods the reports use) ---------- */
  class Collection extends Array {
    where(col, val) { return this.filter(function (r) { return r[col] == val; }); }
    sum(col) { return this.reduce(function (s, r) { return s + Number(r[col] || 0); }, 0); }
    count() { return this.length; }
    first() { return this[0]; }
  }
  KKK.collect = function (rows) { var c = new Collection(); rows.forEach(function (r) { c.push(r); }); return c; };

  /* ---------- the H object ---------- */
  var H = (KKK.H = {
    e: function (v) { return v && v.__html !== undefined ? v.__html : esc(str(v)); },
    raw: function (v) { return v && v.__html !== undefined ? v.__html : str(v); },
    iter: function (x) {
      if (!x) return [];
      if (x instanceof Paginator) x = x.items;
      if (Array.isArray(x)) return x.map(function (v, i) { return [i, v]; });
      return Object.keys(x).map(function (k) { return [k, x[k]]; });
    },
    view: function (name, vars) {
      var fn = KKK.views[name];
      if (!fn) throw new Error("View [" + name + "] not found.");
      return fn(vars, H);
    },
    route: function (name, params) {
      if (!(name in ROUTES)) throw new Error("Route [" + name + "] not defined.");
      return BASE + "/" + ROUTES[name].replace(/\{(\w+)\}/g, function (_, p) { return params[p]; });
    },
    url: function (p) { return BASE + (p || "/"); },
    asset: function (p) { return BASE + "/" + p; },
    // Images come out of the server as full paths or data: URLs, so the CDN prefix is empty.
    env: function () { return ""; },
    csrf_token: function () { return "demo-csrf-token"; },
    csrf_field: function () { return { __html: '<input type="hidden" name="_token" value="demo-csrf-token">' }; },
    request: function () { return KKK.currentRequest; },
    auth: function () { return H.Auth; },
    date: function (f, d) { return phpDate(f, d || new Date()); },
    strtotime: function (v) { return parseDate(v); },
    date_format: function (v, f) { return phpDate(f, parseDate(v)); },
    number_format: function (n, dec) {
      return Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: dec || 0, maximumFractionDigits: dec || 0 });
    },
    floor: function (n) { return Math.floor(n); },
    count: function (x) { return x ? (Array.isArray(x) ? x.length : Object.keys(x).length) : 0; },
    in_array: function (v, a) { return a.some(function (x) { return x == v; }); },
    array_push: function (a, v) { a.push(v); },
    array_sum: function (a) { return a.reduce(function (s, x) { return s + Number(x); }, 0); },
    array_column: function (a, k) { return a.map(function (r) { return r[k]; }); },
    explode: function (sep, s) { return str(s).split(sep); },
    rtrim: function (s, chars) {
      s = str(s);
      while (s && (chars || " \t\n\r").indexOf(s[s.length - 1]) !== -1) s = s.slice(0, -1);
      return s;
    },
    nl2br: function (s) { return str(s).replace(/\r?\n/g, "<br />\n"); },
    json_decode: function (s) { return JSON.parse(s); },
    property_exists: function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); },
    parse_url: function (u) { return { path: str(u).replace(/^\w+:\/\/[^/]+/, "").split("?")[0] }; },
    stdClass: function () {},
    URL: { to: function (p) { return BASE + "/" + p; } },
    strtoupper: function (s) { return str(s).toUpperCase(); },
    str_replace: function (a, b, s) { return str(s).split(a).join(b); },
    is_array: function (v) { return v !== null && typeof v === "object"; },
    is_string: function (v) { return typeof v === "string"; },
    lang: function (k) { return { "pagination.previous": "Previous", "pagination.next": "Next" }[k] || k; },
    Auth: {
      user: function () { return KKK.server.authUser(); },
      id: function () { var u = KKK.server.authUser(); return u ? u.id : null; },
    },
    UserType: {
      where: function (col, val) {
        var rows = KKK.db.table("user_types").filter(function (r) { return r[col] == val; });
        return { pluck: function (c) { var vals = rows.map(function (r) { return r[c]; }); return { first: function () { return vals[0]; } }; } };
      },
    },
  });
  // Model::find() in the views. Deleted rows are included, so old forms and audit entries still render.
  var MODELS = { User: "users", Supplier: "suppliers", Product: "products", Unit: "units", Category: "categories", PurchaseOrder: "purchase_orders" };
  Object.keys(MODELS).forEach(function (m) { H[m] = { find: function (id) { return KKK.server.model(m, KKK.db.find(MODELS[m], id)); } }; });
  H.UserType.find = function (id) { return KKK.db.find("user_types", id); };
})((window.KKK = window.KKK || {}));
