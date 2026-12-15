/* The Laravel side, ported to the browser: routes, middleware, validation and the controllers
 * from app/Http/Controllers. AJAX calls arrive through the axios shim (axios.js); full pages,
 * reports and print forms are rendered by boot.js through renderPage().
 *
 * One storage difference: the app keeps one stocks row per unit and counts rows. Here a row is a
 * lot with a qty, split when part of it leaves, so COUNT(stocks.id) in the app is SUM(qty) here. */
(function (KKK) {
  "use strict";

  var H = KKK.H, db = KKK.db;
  var SESSION = "kkk-inventory-session-v1";
  var DEFAULT_USER = 1;
  var USER_BOSS = 1, USER_ADMIN = 2, USER_COMPANY = 3;
  var STOCK_INCREASE = 1, STOCK_DECREASE = 2;
  var PO_APPROVAL = 1, PO_APPROVED = 2, PO_VERIFY = 3, PO_COMPLETED = 4, PO_CANCELLED = 5;
  var PER_PAGE = 15;

  /* ---------------- helpers ---------------- */
  var now = function () { return KKK.stamp(new Date()); };
  var clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  var like = function (v, kw) { return String(v == null ? "" : v).toLowerCase().indexOf(String(kw).toLowerCase()) !== -1; };
  var alive = function (r) { return !r.deleted_at; };
  var byName = function (k) { return function (a, b) { return String(a[k]).localeCompare(String(b[k])); }; };
  var byIdDesc = function (a, b) { return b.id - a.id; };
  var byDesc = function (k) { return function (a, b) { return a[k] < b[k] ? 1 : a[k] > b[k] ? -1 : b.id - a.id; }; };
  var qty = function (rows) { return rows.reduce(function (n, r) { return n + r.qty; }, 0); };
  var num = function (v) { return v === null || v === undefined || v === "" ? null : Number(v); };
  var rowsOf = function (name) { return db.table(name).filter(alive); };
  function HttpError(status, data) { this.status = status; this.data = data || { message: "" }; }

  function image(p) { return !p ? KKK.BASE + "/storage/avatar.svg" : /^(data:|\/)/.test(p) ? p : KKK.BASE + "/" + p; }
  function publicUser(u) {
    if (!u) return null;
    var o = Object.assign({}, u, { image: image(u.image) });
    delete o.password;
    return o;
  }
  var unitName = function (id) { var u = db.find("units", id); return u ? u.unit_name : ""; };

  var server = (KKK.server = {});

  // Rows as the views see them, with the models' accessors filled in.
  server.model = function (name, row) {
    if (!row) return row;
    if (name === "User") return publicUser(row);
    if (name === "Product") return Object.assign({}, row, { unit: unitName(row.unit_id) });
    return row;
  };
  var withUnit = function (p) { return server.model("Product", p); };

  server.authUser = function () {
    var s = localStorage.getItem(SESSION);
    if (s === "out") return null;
    var u = db.find("users", s || DEFAULT_USER);
    return u && alive(u) ? publicUser(u) : null;
  };
  server.login = function (id) {
    localStorage.setItem(SESSION, String(id));
    audit("User", "updated", +id, { remember_token: "" }, { remember_token: "" }, "/login", +id);
  };
  server.logout = function () { localStorage.setItem(SESSION, "out"); };

  // owen-it/laravel-auditing, plus the stock entries the controllers write themselves.
  function audit(model, event, id, oldV, newV, url, userId) {
    var t = now();
    db.insert("audits", {
      user_id: userId || server.authUser().id, event: event, auditable_type: "App\\" + model, auditable_id: id,
      old_values: oldV ? JSON.stringify(oldV) : "[]", new_values: newV ? JSON.stringify(newV) : "[]",
      url: url || "/" + KKK.currentPath, created_at: t, updated_at: t,
    });
  }
  function auditStock(event, id, productId, n) {
    audit("Stock", event, id, null, { qty: String(n), product_id: String(productId), product_name: db.find("products", productId).name });
  }
  // $model->save(): writes only what changed, and records it.
  function update(table, model, row, attrs) {
    var oldV = {}, newV = {};
    Object.keys(attrs).forEach(function (k) { if (row[k] != attrs[k]) { oldV[k] = row[k]; newV[k] = attrs[k]; } });
    if (!Object.keys(newV).length) return row;
    Object.assign(row, newV, { updated_at: now() });
    delete oldV.password; delete newV.password;
    audit(model, "updated", row.id, oldV, newV);
    db.save();
    return row;
  }
  function create(table, model, attrs) {
    var t = now();
    var row = db.insert(table, Object.assign({}, attrs, { deleted_at: null, created_at: t, updated_at: t }));
    var v = Object.assign({}, attrs, { id: row.id });
    delete v.password;
    audit(model, "created", row.id, null, v);
    return row;
  }
  function softDelete(model, row) {
    row.deleted_at = now();
    var v = Object.assign({}, row);
    delete v.password; delete v.deleted_at; delete v.image;
    audit(model, "deleted", row.id, v, null);
    db.save();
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
    };
    return Object.assign(Object.create(proto), input);
  }

  /* ---------------- validation (subset of Illuminate\Validation) ---------------- */
  var MESSAGES = {
    required: "The :attribute field is required.", required_if: "The :attribute field is required.",
    required_with: "The :attribute field is required.", min: "The :attribute must be at least :arg.",
    max: "The :attribute may not be greater than :arg characters.", in: "The selected :attribute is invalid.",
    email: "The :attribute must be a valid email address.", unique: "The :attribute has already been taken.",
    same: "The :attribute does not match.", numeric: "The :attribute must be a number.", different: "The :attribute must be different.",
    starts_with: "The :attribute must start with :arg.", digits: "The :attribute must be :arg digits.", mimes: "The :attribute must be a file of type: :arg.",
  };
  var blank = function (v) { return v === null || v === undefined || v === "" || (Array.isArray(v) && !v.length); };
  var IMPLICIT = ["required", "required_if", "required_with", "same"];

  // rules: { field: "required|max:50", "items.*": [..., function] }. Array fields use ".*" as in Laravel.
  function validate(input, rules, custom) {
    custom = custom || {};
    var errors = {}, out = {};
    var get = function (f) { var p = f.split("."); return p.length === 2 ? (input[p[0]] || [])[p[1]] : input[f]; };
    Object.keys(rules).forEach(function (field) {
      var base = field.replace(".*", ""), wild = base !== field;
      if (base in input) out[base] = input[base];
      var list = typeof rules[field] === "string" ? rules[field].split("|") : rules[field];
      var numeric = list.indexOf("numeric") !== -1, bail = list.indexOf("bail") !== -1;
      var keys = wild ? (input[base] || []).map(function (_, i) { return i; }) : [null];
      keys.forEach(function (i) {
        var key = wild ? base + "." + i : field, val = get(key), empty = blank(val), msgs = [];
        for (var k = 0; k < list.length; k++) {
          var rule = list[k], name, arg;
          if (!rule || rule === "bail" || rule === "nullable") continue;
          if (typeof rule === "function") { name = rule.ruleName; arg = rule; }
          else { var c = rule.indexOf(":"); name = c < 0 ? rule : rule.slice(0, c); arg = c < 0 ? "" : rule.slice(c + 1).replace("*", i); }
          if (empty && IMPLICIT.indexOf(name) === -1) continue;
          var ok = true, p;
          switch (name) {
            case "required": ok = !empty; break;
            case "required_if": p = arg.split(","); ok = !(String(get(p[0])) === p[1] && empty); break;
            case "required_with": ok = blank(get(arg)) || !empty; break;
            case "min": ok = numeric ? Number(val) >= +arg : String(val).length >= +arg; break;
            case "max": ok = String(val).length <= +arg; break;
            case "in": case "unique": ok = arg(val); break;
            case "email": ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(val)); break;
            case "same": ok = (blank(get(arg)) ? null : get(arg)) === (empty ? null : val); break;
            case "different": ok = String(get(arg)) !== String(val); break;
            case "numeric": ok = !isNaN(Number(val)); break;
            case "starts_with": ok = String(val).indexOf(arg) === 0; break;
            case "digits": ok = /^\d+$/.test(String(val)) && String(val).length === +arg; break;
            case "mimes": ok = !!(val && val.__file && arg.split(",").indexOf((val.name.split(".").pop() || "").toLowerCase()) !== -1); break;
          }
          if (!ok) {
            msgs.push((custom[base + "." + name] || custom["*." + name] || MESSAGES[name])
              .replace(":attribute", base.replace(/_/g, " ")).replace(":arg", typeof arg === "string" ? arg : ""));
            if (bail) break;
          }
        }
        if (msgs.length) errors[key] = msgs;
      });
    });
    if (Object.keys(errors).length) throw new HttpError(422, { message: "The given data was invalid.", errors: errors });
    return out;
  }
  var ruleIn = function (rows) {
    var ids = rows.map(function (r) { return String(r.id); });
    var f = function (v) { return ids.indexOf(String(v)) !== -1; };
    f.ruleName = "in";
    return f;
  };
  var ruleUnique = function (col, id) {
    var f = function (v) { return !rowsOf("users").some(function (u) { return u.id != id && String(u[col]).toLowerCase() === String(v).toLowerCase(); }); };
    f.ruleName = "unique";
    return f;
  };

  /* ---------------- shared queries ---------------- */
  var isCompany = function (me) { return me.user_type_id === USER_COMPANY; };
  var companies = function () { return rowsOf("users").filter(isCompany); };
  var pair = function (u) { return { id: u.id, name: u.name }; };
  var childrenOf = function (id) { return rowsOf("users").filter(function (u) { return u.parent_id == id; }).map(function (u) { return u.id; }); };
  // The stations an account may see: itself, plus its stations when it is a mother company.
  var scopeIds = function (me) { return !isCompany(me) ? null : me.parent_id ? [me.id] : childrenOf(me.id).concat(me.id); };
  var sees = function (ids, id) { return !ids || ids.indexOf(Number(id)) !== -1; };

  // AppServiceProvider: the $global array shared with every view.
  function globals(me) {
    var all = companies().map(pair);
    return {
      user_types: db.table("user_types"), po_status: db.table("po_types"),
      companies: isCompany(me) ? all.filter(function (c) { return c.id === me.id; }) : all,
      all_companies: all,
      mother_companies: companies().filter(function (c) { return !c.parent_id; }).map(pair),
      suppliers: rowsOf("suppliers").sort(byName("supplier_name")),
      employees: rowsOf("employees").sort(byName("employee_name")),
      categories: rowsOf("categories").sort(byName("category_name")),
      units: rowsOf("units").sort(byName("unit_name")),
      products: KKK.collect(rowsOf("products").sort(byName("name")).map(withUnit)),
    };
  }
  function paginate(rows, req, routeName) { return new KKK.Paginator(rows, PER_PAGE, req.page, H.route(routeName), req.input()); }
  var done = function (msg, route) { return { code: 1, toast_type: "success", toast_title: "Success", toast_message: msg, search_url: H.route(route) }; };
  var failed = function (msg) { return { code: 0, toast_type: "error", toast_title: "Error", toast_message: msg }; };
  // Controllers catch exceptions inside the transaction and answer with an error toast.
  function attempt(fn, route) {
    try { return db.transaction(fn); }
    catch (err) {
      if (err instanceof HttpError) throw err;
      return Object.assign(failed(err.message), { search_url: H.route(route) });
    }
  }

  /* ---------------- controllers ---------------- */
  var C = {};

  // Product::stocks(): what is on hand, limited by the account and the page's filters.
  function onHand(productId, req, me) {
    return db.table("stocks").filter(function (s) {
      return s.product_id == productId && s.type === STOCK_INCREASE &&
        (isCompany(me) ? s.user_id === me.id : !req.user_id || s.user_id == req.user_id) &&
        (!req.created_at || s.created_at.slice(0, 10) <= req.created_at);
    });
  }
  function withStocks(p, req, me) {
    var lots = onHand(p.id, req, me), n = qty(lots);
    return Object.assign(withUnit(p), { stocks_count: n, unit_price_avg: n ? lots.reduce(function (s, l) { return s + l.qty * l.price; }, 0) / n : 0 });
  }
  var isLow = function (p) { return p.is_alert == 1 && p.stocks_count <= p.intensity; };

  // Units issued (type 2) or on hand (type 1) with their product and station, as the report queries join them.
  function movement(type, from, to) {
    var out = [];
    db.table("stocks").forEach(function (s) {
      if (s.type !== type) return;
      var p = db.find("products", s.product_id), d = s.updated_at.slice(0, 10);
      if (p && alive(p) && (!from || d >= from) && (!to || d <= to)) out.push({ s: s, p: p, u: db.find("users", s.user_id) });
    });
    return out;
  }

  // DashboardController
  C.dashboard = function (req, me) {
    var mine = function (r) { return !isCompany(me) || r.user_id === me.id; };
    var pos = rowsOf("purchase_orders").filter(mine), ids = scopeIds(me);
    var low = rowsOf("products").map(function (p) { return withStocks(p, req, me); }).filter(isLow).sort(byName("name"));
    var expense = movement(STOCK_DECREASE).filter(function (x) { return sees(ids, x.s.user_id); }).reduce(function (t, x) { return t + x.s.qty * x.s.price; }, 0);
    return { view: "dashboard", vars: {
      po_count: pos.length, issue_count: rowsOf("issuances").filter(mine).length,
      latest_po: pos.slice().sort(byDesc("created_at")).slice(0, 5),
      stock_alerts: low.slice(0, 5), stock_alerts_count: low, total_expense: [{ total_expense: expense }],
    } };
  };

  // ProductController
  function productRows(req, me, kw) {
    return rowsOf("products").filter(function (p) {
      return (!kw || like(p.name, kw) || like(p.description, kw)) && (!req.category_id || p.category_id == req.category_id) &&
        (!req.unit_id || p.unit_id == req.unit_id) && (!req.product_id || p.id == req.product_id);
    }).map(function (p) { return withStocks(p, req, me); }).filter(function (p) { return !Number(req.low_stocks) || isLow(p); }).sort(byName("name"));
  }
  C.product_list = function (req, me) {
    var vars = { products: paginate(productRows(req, me), req, "product_list"), title: "Name" };
    return req.ajax() ? H.view("paginations.product-result", vars) : { view: "product", vars: vars };
  };
  C.product_search = function (req, me) {
    return H.view("paginations.product-result", { products: paginate(productRows(req, me, req.keyword), req, "product_search"), title: "Name" });
  };
  C.product_read = function (req, me) {
    var p = rowsOf("products").find(function (x) { return x.id == req.id; });
    return { result: p ? Object.assign({}, p, { stocks_count: qty(onHand(p.id, {}, me)) }) : null, search_url: H.route("product_search") };
  };
  C.product_delete = function (req, me) {
    var p = rowsOf("products").find(function (x) { return x.id == req.id && !onHand(x.id, {}, me).length; });
    if (p) softDelete("Product", p);
    return { code: !!p, toast_message: p ? "Product deleted." : "Products with stock on hand can't be deleted.", search_url: H.route("product_search") };
  };
  C.product_store = function (req) {
    var many = Array.isArray(req.name), star = many ? ".*" : "", rules = { max_po_quantity: "nullable|numeric" };
    rules["category_id" + star] = ["required", ruleIn(rowsOf("categories"))];
    rules["name" + star] = "required|max:50";
    rules["description" + star] = "required|max:100";
    rules["unit_id" + star] = ["required", ruleIn(rowsOf("units"))];
    if (!many) { rules.is_alert = "required"; rules.intensity = "required_if:is_alert,1"; }
    var v = validate(req, rules, { "name.max": "upto 50 characters", "description.max": "upto 100 characters", "*.required": "required" });
    return attempt(function () {
      if (many) {
        v.name.forEach(function (name, i) {
          var p = create("products", "Product", { category_id: +v.category_id[i], unit_id: +v.unit_id[i], name: name, description: v.description[i], is_alert: 0, intensity: 0, max_po_quantity: null });
          // Opening stock typed into the form comes in at no cost, as in the app.
          var n = num((req.quantity || [])[i]), owner = num((req.user_id || [])[i]), t = now();
          if (n > 0 && owner) {
            db.insert("stocks", { batch_id: "n" + Date.now() + i, user_id: owner, product_id: p.id, purchase_order_id: null, issuance_id: null, item_id: null, price: 0, unit_reference_id: null, unit_reference_quantity: null, type: STOCK_INCREASE, qty: n, created_at: t, updated_at: t });
          }
        });
      } else {
        var attrs = { category_id: +v.category_id, unit_id: +v.unit_id, name: v.name, description: v.description, is_alert: +v.is_alert || 0, intensity: num(v.intensity) || 0, max_po_quantity: num(v.max_po_quantity) };
        var p = req.id && db.find("products", req.id);
        if (p) update("products", "Product", p, attrs); else create("products", "Product", attrs);
      }
      return done("Awesome! Products saved.", "product_search");
    }, "product_search");
  };

  // PurchaseOrderController
  var byId = function (a, b) { return a.id - b.id; };
  function poItems(po) {
    return rowsOf("items").filter(function (i) { return i.purchase_order_id === po.id && i.type === 1; }).sort(byId).map(function (i) {
      var got = db.table("stocks").filter(function (s) { return s.item_id === i.id; });
      var refs = got.filter(function (s) { return s.unit_reference_quantity; });
      return Object.assign({}, i, {
        added_stocks_count: qty(got),
        reference_quantity_total: refs.length ? refs.reduce(function (n, s) { return n + Number(s.unit_reference_quantity); }, 0) : null,
      });
    });
  }
  var poType = function (po) { return db.table("po_types").find(function (t) { return t.status === po.status; }); };
  function poRows(req, me, searching) {
    var ids = scopeIds(me), kw = req.keyword;
    return rowsOf("purchase_orders").filter(function (po) {
      if (!sees(ids, po.user_id)) return false;
      if (!searching) return true;
      return (!kw || like(po.name, kw) || like(po.id, kw)) && (!req.user_id || po.user_id == req.user_id) &&
        (!req.created_at || po.created_at.slice(0, 10) <= req.created_at) && (!req.status || po.status == req.status);
    }).sort(byIdDesc).map(function (po) { return Object.assign({}, po, { po_type: poType(po) }); });
  }
  var visibleCompanies = function (me) { var ids = scopeIds(me); return companies().filter(function (c) { return sees(ids, c.id); }).map(pair); };

  C.purchase_order_list = function (req, me) {
    var vars = { purchase_orders: paginate(poRows(req, me), req, "purchase_order_list"), title: "Purchase Orders", companies: visibleCompanies(me) };
    return req.ajax() ? H.view("paginations.purchase-order-result", vars) : { view: "purchase-order", vars: vars };
  };
  C.purchase_order_search = function (req, me) {
    return H.view("paginations.purchase-order-result", { purchase_orders: paginate(poRows(req, me, true), req, "purchase_order_search"), title: "Purchase Orders" });
  };
  C.purchase_order_read = function (req) {
    var po = rowsOf("purchase_orders").find(function (x) { return x.id == req.id; });
    return {
      result: po ? Object.assign({}, po, {
        items: poItems(po), po_type: poType(po),
        images: db.table("purchase_order_images").filter(function (i) { return i.purchase_order_id === po.id; })
          .map(function (i) { return Object.assign({}, i, { image: image(i.image) }); }),
      }) : null,
      search_url: H.route("purchase_order_search"),
    };
  };
  function findPo(req, statuses) {
    var po = rowsOf("purchase_orders").find(function (x) { return x.id == req.po_id && (!statuses || statuses.indexOf(x.status) !== -1); });
    if (!po) throw new HttpError(404);
    return po;
  }
  C.purchase_order_show_details = function (req) {
    var po = findPo(req);
    return Object.assign({}, po, { items: poItems(po) });
  };
  C.purchase_order_delete = function (req) {
    var po = rowsOf("purchase_orders").find(function (x) { return x.id == req.id && x.status === PO_APPROVAL; });
    if (po) softDelete("PurchaseOrder", po);
    return { code: !!po, toast_message: po ? "Purchase order deleted." : "Only orders waiting for approval can be deleted.", search_url: H.route("purchase_order_search") };
  };

  var LINE_MESSAGES = {
    "name.max": "upto 100 characters", "*.min": "min quantity is 1", "*.required": "required", "*.required_if": "required",
    "*.numeric": "must be numeric", "*.in": "invalid", "*.different": 'same as "from company"',
  };
  // Empty rows are fine as long as one row has a product and a quantity.
  function lineRules(req) {
    var any = function (a) { return (a || []).some(Number); };
    var need = any(req.quantity) && any(req.product_id) ? "nullable" : "required";
    return {
      "product_id.*": [need, "required_with:quantity.*", ruleIn(rowsOf("products"))],
      "quantity.*": need + "|required_with:product_id.*|numeric|min:1",
    };
  }
  var at = function (list, i) { return num((list || [])[i]); };
  C.purchase_order_store = function (req) {
    var v = validate(req, Object.assign({
      name: "required|max:100",
      user_id: ["required", ruleIn(companies())],
      supplier_id: ["required", ruleIn(rowsOf("suppliers"))],
      "unit_reference_id.*": ["nullable", "required_with:unit_reference_quantity.*", ruleIn(rowsOf("units"))],
      "unit_reference_quantity.*": "nullable|required_with:unit_reference_id.*|numeric|min:1",
      remarks: "nullable", "estimated_unit_price.*": "nullable|numeric",
    }, lineRules(req)), LINE_MESSAGES);
    return attempt(function () {
      var attrs = { name: v.name, user_id: +v.user_id, supplier_id: +v.supplier_id, remarks: v.remarks || null };
      var po = req.id && db.find("purchase_orders", req.id);
      if (po) update("purchase_orders", "PurchaseOrder", po, attrs);
      else po = create("purchase_orders", "PurchaseOrder", Object.assign(attrs, { status: PO_APPROVAL, force_closed: 0 }));
      var keep = (req.item_id || []).map(Number);
      rowsOf("items").forEach(function (i) { if (i.purchase_order_id === po.id && keep.indexOf(i.id) === -1) i.deleted_at = now(); });
      v.product_id.forEach(function (pid, i) {
        if (!pid) return;
        var line = {
          purchase_order_id: po.id, issuance_id: null, product_id: +pid, quantity: at(v.quantity, i), type: STOCK_INCREASE, added: 0,
          unit_reference_id: at(v.unit_reference_id, i), unit_reference_quantity: at(v.unit_reference_quantity, i),
          estimated_unit_price: at(v.estimated_unit_price, i), updated_at: now(),
        };
        var item = keep[i] && db.find("items", keep[i]);
        if (item) Object.assign(item, line);
        else db.insert("items", Object.assign(line, { created_at: now(), deleted_at: null }));
      });
      return done("Awesome! Purchase order created.", "purchase_order_search");
    }, "purchase_order_search");
  };

  function movePo(from, attrs) {
    return function (req) {
      var po = update("purchase_orders", "PurchaseOrder", findPo(req, from), attrs);
      return { search_url: H.route("purchase_order_search"), results: po };
    };
  }
  C.purchase_order_approve = movePo([PO_APPROVAL], { status: PO_APPROVED });
  C.purchase_order_close = movePo([PO_VERIFY], { status: PO_COMPLETED, force_closed: 1 });
  C.purchase_order_cancel = movePo([PO_APPROVAL, PO_APPROVED], { status: PO_CANCELLED });

  C.purchase_order_upload = function (req) {
    var po = findPo(req, [PO_APPROVED, PO_VERIFY]), files = [].concat(req.image || []);
    if (!files.length || !files.every(function (f) { return f && /^image\/(jpeg|png)$/.test(f.type) && f.dataUrl; })) {
      return Object.assign(failed("Please choose JPG or PNG photos."), { search_url: H.route("purchase_order_search") });
    }
    return attempt(function () {
      files.forEach(function (f) { db.insert("purchase_order_images", { purchase_order_id: po.id, image: f.dataUrl, created_at: now(), updated_at: now() }); });
      update("purchase_orders", "PurchaseOrder", po, { status: PO_VERIFY });
      return done("Awesome! Images succesfully uploaded.", "purchase_order_search");
    }, "purchase_order_search");
  };
  C.purchase_order_goods_received = function (req) {
    var v = validate(req, {
      "quantity.*": "required|required_with:product_id.*|numeric", "price.*": "required|numeric",
      "product_id.*": ["required", "required_with:quantity.*", ruleIn(rowsOf("products"))],
      "unit_reference_id.*": ["nullable", "required_with:unit_reference_quantity.*", ruleIn(rowsOf("units"))],
      "unit_reference_quantity.*": "nullable|required_with:unit_reference_id.*|numeric",
    }, LINE_MESSAGES);
    return attempt(function () {
      var po = findPo(req);
      (v.product_id || []).forEach(function (pid, i) {
        var item = rowsOf("items").find(function (x) { return x.purchase_order_id === po.id && x.product_id == pid; });
        if (!item) throw new Error("Item not found on this purchase order.");
        var n = Math.floor(at(v.quantity, i)), t = now();
        if (n > 0) {
          db.insert("stocks", {
            batch_id: "r" + Date.now() + "-" + i, user_id: po.user_id, product_id: +pid, purchase_order_id: po.id, issuance_id: null, item_id: item.id, price: at(v.price, i),
            unit_reference_id: at(v.unit_reference_id, i), unit_reference_quantity: at(v.unit_reference_quantity, i), type: STOCK_INCREASE, qty: n, created_at: t, updated_at: t,
          });
          auditStock("addstock", po.id, pid, n);
        }
        if (qty(db.table("stocks").filter(function (s) { return s.item_id === item.id; })) >= item.quantity) item.added = 1;
      });
      if (!rowsOf("items").some(function (x) { return x.purchase_order_id === po.id && x.type === 1 && !x.added; })) {
        update("purchase_orders", "PurchaseOrder", po, { status: PO_COMPLETED });
      }
      return done("Awesome! Stocks successfully added.", "purchase_order_search");
    }, "purchase_order_search");
  };
  C.purchase_order_print = function (req) {
    var po = db.find("purchase_orders", req.id);
    if (!po) throw new HttpError(404);
    return { view: "templates.purchase-order", vars: { title: "KKK-PO-" + po.id, purchase_order: Object.assign({}, po, { items: poItems(po), current_stocks: stockAt }) } };
  };

  // IssuanceController
  function lotsAt(pid, uid) {
    return db.table("stocks").filter(function (s) { return s.product_id == pid && s.user_id == uid && s.type === STOCK_INCREASE; }).sort(byId);
  }
  function stockAt(pid, uid) { return qty(lotsAt(pid, uid)); }

  function issuanceRows(req, me, searching) {
    var ids = scopeIds(me), kw = req.keyword;
    return rowsOf("issuances").filter(function (is) {
      if (!sees(ids, is.user_id) && !(is.transferred_to && sees(ids, is.transferred_to))) return false;
      if (!searching) return true;
      return (!kw || like(is.name, kw) || like(is.id, kw)) && (!req.user_id || is.user_id == req.user_id || is.transferred_to == req.user_id) &&
        (!req.created_at || is.created_at.slice(0, 10) <= req.created_at) && (!req.status || is.status == req.status) &&
        (!req.transaction_type || is.transaction_type == req.transaction_type);
    }).sort(byIdDesc);
  }
  C.issuance_list = function (req, me) {
    var vars = { issuances: paginate(issuanceRows(req, me), req, "issuance_list"), title: "Issuances", companies: visibleCompanies(me) };
    return req.ajax() ? H.view("paginations.issuance-result", vars) : { view: "issuance", vars: vars };
  };
  C.issuance_search = function (req, me) {
    return H.view("paginations.issuance-result", { issuances: paginate(issuanceRows(req, me, true), req, "issuance_search"), title: "Issuances" });
  };
  C.issuance_stock = function (req) { return stockAt(req.product_id, req.user_id); };
  var issuanceItems = function (id) { return rowsOf("items").filter(function (i) { return i.issuance_id == id && i.type === 2; }).sort(byId); };
  C.issuance_read = function (req) {
    var is = rowsOf("issuances").find(function (x) { return x.id == req.id; });
    return { result: is ? Object.assign({}, is, { items: issuanceItems(is.id) }) : null, search_url: H.route("issuance_search") };
  };
  C.issuance_cancel = function (req) {
    var is = db.find("issuances", req.id);
    if (!is) throw new HttpError(404);
    return attempt(function () {
      if (is.id < rowsOf("issuances").sort(byIdDesc)[0].id) throw new Error("You can't cancel this anymore");
      db.table("stocks").forEach(function (s) {
        if (s.issuance_id === is.id) Object.assign(s, { type: STOCK_INCREASE, user_id: is.user_id, issuance_id: null, updated_at: now() });
      });
      issuanceItems(is.id).forEach(function (i) { auditStock("returnstock", is.id, i.product_id, i.quantity); });
      update("issuances", "Issuance", is, { status: 2 });
      return done("Awesome! Issuance cancelled.", "issuance_search");
    }, "issuance_search");
  };
  C.issuance_store = function (req) {
    var v = validate(req, Object.assign({
      name: "required|max:100",
      user_id: ["required", ruleIn(companies())],
      transaction_type: "required",
      transferred_to: ["required_if:transaction_type,2", "different:user_id", ruleIn(companies())],
      remarks: "nullable",
    }, lineRules(req)), LINE_MESSAGES);
    return attempt(function () {
      var transfer = v.transaction_type == 2;
      var is = create("issuances", "Issuance", {
        name: v.name, user_id: +v.user_id, transaction_type: +v.transaction_type, transferred_to: transfer ? +v.transferred_to : null, remarks: v.remarks || null, status: 1,
      });
      v.product_id.forEach(function (pid, i) {
        if (!pid) return;
        var n = Math.floor(at(v.quantity, i)), have = stockAt(pid, is.user_id), t = now();
        db.insert("items", {
          purchase_order_id: null, issuance_id: is.id, product_id: +pid, quantity: n, unit_reference_id: null, unit_reference_quantity: null,
          estimated_unit_price: null, type: STOCK_DECREASE, added: 1, deleted_at: null, created_at: t, updated_at: t,
        });
        if (have < n) throw new Error(db.find("products", pid).name + " doesn't have enough stocks. " + have + " left.");
        // Oldest units leave first.
        var left = n;
        lotsAt(pid, is.user_id).some(function (lot) {
          var part = lot;
          if (lot.qty > left) {
            lot.qty -= left;
            part = db.insert("stocks", Object.assign({}, lot, { qty: left, unit_reference_id: null, unit_reference_quantity: null }));
          }
          left -= part.qty;
          Object.assign(part, { issuance_id: is.id, updated_at: t }, transfer ? { user_id: is.transferred_to } : { type: STOCK_DECREASE });
          return left <= 0;
        });
        auditStock(transfer ? "transfer" : "decreasestock", is.id, pid, n);
      });
      return done("Awesome! Issuance created.", "issuance_search");
    }, "issuance_search");
  };
  C.issuance_print = function (req) {
    var is = db.find("issuances", req.id);
    if (!is) throw new HttpError(404);
    var st = issuanceItems(is.id);
    if (is.transaction_type === 1) {
      // Grouped by batch, so units bought at different prices get their own line.
      var groups = {};
      db.table("stocks").forEach(function (s) {
        if (s.issuance_id !== is.id) return;
        var p = withUnit(db.find("products", s.product_id)), g = (groups[s.batch_id] = groups[s.batch_id] || []);
        for (var i = 0; i < s.qty; i++) g.push({ batch_id: s.batch_id, price: s.price, product_name: p.name, product: p });
      });
      st = {};
      Object.keys(groups).forEach(function (k) { st[k] = KKK.collect(groups[k]); });
    }
    return { view: "templates.issuance", vars: { issuance: is, st: st, title: "KKK-ISSUANCE-" + is.id } };
  };

  // ExpenseReportController / InventoryReportController
  function reportRows(type, from, to) {
    var lines = {}, totals = {};
    movement(type, from, to).forEach(function (x) {
      var uid = x.s.user_id, k = x.p.id + "-" + uid, amount = x.s.qty * x.s.price, parent = x.u ? x.u.parent_id : null;
      var l = (lines[k] = lines[k] || { product_id: x.p.id, name: x.p.name, price: x.s.price, category_id: x.p.category_id, qty: 0, user_id: uid, parent_id: parent, prod_grand_total: 0 });
      var t = (totals[uid] = totals[uid] || { user_id: uid, parent_id: parent, company_total: 0, company_qty: 0 });
      l.qty += x.s.qty; l.prod_grand_total += amount;
      t.company_qty += x.s.qty; t.company_total += amount;
    });
    var values = function (o) { return KKK.collect(Object.keys(o).map(function (k) { return o[k]; })); };
    return { stocks: values(lines), consolidated_summary: values(totals) };
  }
  // ORDER BY LENGTH(name), name
  var byLength = function (a, b) { return a.name.length - b.name.length || a.name.localeCompare(b.name); };
  function report(kind, type) {
    return function (req, me) {
      var vars = Object.assign({ from: req.from_date, to: req.to_date, font_size: req.font_size || 11 }, reportRows(type, req.from_date, req.to_date));
      if (req.report_type == 2 || req.report_type == 4) {
        vars.companies = companies().filter(function (c) { return !c.parent_id && (!isCompany(me) || c.id === me.id); })
          .map(function (c) { return Object.assign(pair(c), { child_count: childrenOf(c.id).length }); }).sort(byLength);
        return { view: "templates." + kind + "-report-consolidated", vars: vars };
      }
      var company = db.find("users", req.company_id);
      if (!company) throw new HttpError(404);
      // Per-station columns: each company counts only its own stock here.
      var own = function (c) { return Object.assign(pair(c), { child_count: 0 }); };
      vars.company_name = company.name;
      if (!childrenOf(company.id).length) {
        vars.companies_single = [own(company)];
        return { view: "templates." + kind + "-report", vars: vars };
      }
      vars.companies_child = companies().filter(function (c) { return c.id === company.id || c.parent_id === company.id; }).sort(byLength).map(own);
      return { view: "templates." + kind + "-report-parent", vars: vars };
    };
  }
  C.expense_report = report("expense", STOCK_DECREASE);
  C.inventory_report = report("inventory", STOCK_INCREASE);

  // AuditController
  function auditRows(req) {
    var kw = req.keyword, names = {};
    db.table("users").forEach(function (u) { names[u.id] = u.name; });
    return db.table("audits").filter(function (a) {
      var d = a.created_at.slice(0, 10);
      return (!kw || like(a.auditable_type, kw) || like(a.event, kw) || like(names[a.user_id], kw) || like(a.new_values, kw)) &&
        (!(req.from_date && req.to_date) || (d >= req.from_date && d <= req.to_date));
    }).map(function (a) { return Object.assign({}, a, { user: { name: names[a.user_id] } }); }).sort(byDesc("created_at"));
  }
  C.audit_trail_list = function (req) {
    var vars = { audits: paginate(auditRows({}), req, "audit_trail_list"), title: "Audits" };
    return req.ajax() ? H.view("paginations.audit-result", vars) : { view: "audit", vars: vars };
  };
  C.audit_trail_search = function (req) { return H.view("paginations.audit-result", { audits: paginate(auditRows(req), req, "audit_trail_search"), title: "Audits" }); };

  // UserController
  function userRows(req, kw) {
    return rowsOf("users").filter(function (u) {
      return (!kw || like(u.name, kw) || like(u.email, kw) || like(u.tin, kw)) && (!req.type || u.user_type_id == req.type);
    }).sort(byDesc("updated_at")).map(function (u) { return Object.assign(publicUser(u), { user_type: db.find("user_types", u.user_type_id) }); });
  }
  C.user_list = function (req) {
    var vars = { users: paginate(userRows({}), req, "user_list"), title: "Name" };
    return req.ajax() ? H.view("paginations.user-result", vars) : { view: "user", vars: vars };
  };
  C.user_search = function (req) { return H.view("paginations.user-result", { users: paginate(userRows(req, req.keyword), req, "user_search"), title: "Name" }); };
  C.user_read = function (req) {
    var u = rowsOf("users").find(function (x) { return x.id == req.id; });
    if (!u) throw new HttpError(404);
    return { cdn: "", result: publicUser(u), search_url: H.route("user_search") };
  };
  C.user_delete = function (req, me) {
    var u = rowsOf("users").find(function (x) { return x.id == req.id; });
    if (!u) throw new HttpError(404);
    var self = u.id === me.id;
    if (!self) softDelete("User", u);
    return { code: !self, toast_message: self ? "You can't delete the account you're using." : "User deleted.", search_url: H.route("user_search") };
  };
  C.user_store = function (req) {
    var u = req.id && db.find("users", req.id);
    var v = validate(req, {
      image: "nullable|mimes:jpg,jpeg,png",
      password: (u ? "nullable" : "required") + "|min:6", password_confirmation: "same:password",
      name: "required|max:100", email: ["required", "max:254", "email", ruleUnique("email", req.id)],
      user_type_id: ["required", ruleIn(db.table("user_types"))],
      mobile: "bail|required|starts_with:09|digits:11",
      tin: ["required_if:user_type_id,3", ruleUnique("tin", req.id)],
      parent_id: "nullable", address: "required|max:100",
    }, {
      "password.min": "at least 6 characters.", "password_confirmation.same": "password does not match.", "user_type_id.required": "user type is required.",
      "mobile.required": "mobile is required", "mobile.digits": "mobile must be 11 digits", "mobile.starts_with": "mobile must start with 09",
      "*.required": "required", "*.required_if": "required",
    });
    var attrs = {
      name: v.name, email: v.email, user_type_id: +v.user_type_id, mobile: v.mobile, tin: v.tin || null, address: v.address,
      parent_id: v.user_type_id == USER_COMPANY && !(u && u.id == v.parent_id) ? num(v.parent_id) : null,
    };
    if (v.password) attrs.password = v.password;
    if (u) update("users", "User", u, attrs);
    else u = create("users", "User", Object.assign({ image: "storage/avatar.svg" }, attrs));
    if (v.image && v.image.dataUrl) { u.image = v.image.dataUrl; db.save(); }     // kept out of the audit entry
    return done("Awesome! User saved.", "user_search");
  };

  // SupplierController, CategoryController, UnitController, EmployeeController: same shape each time.
  function simple(name, table, model, title, hasAddress) {
    var col = name + "_name";
    var vars = function (req, kw, action, t) {
      var rows = rowsOf(table).filter(function (r) { return !kw || like(r[col], kw); }).sort(byName(col)), o = { title: t };
      o[table] = paginate(rows, req, name + action);
      return o;
    };
    C[name + "_list"] = function (req) {
      var v = vars(req, null, "_list", title);
      return req.ajax() ? H.view("paginations." + name + "-result", v) : { view: name, vars: v };
    };
    C[name + "_search"] = function (req) { return H.view("paginations." + name + "-result", vars(req, req.keyword, "_search", model + " Name")); };
    C[name + "_read"] = function (req) { return { result: rowsOf(table).find(function (r) { return r.id == req.id; }) || null, search_url: H.route(name + "_search") }; };
    C[name + "_delete"] = function (req) {
      var r = rowsOf(table).find(function (x) { return x.id == req.id; });
      if (r) softDelete(model, r);
      return { code: !!r, toast_message: model + " deleted.", search_url: H.route(name + "_search") };
    };
    C[name + "_store"] = function (req) {
      var rules = {}, attrs = {};
      rules[col] = "required|max:100";
      if (hasAddress) { rules.address = "required|min:5|max:200"; rules.phone_number = "nullable"; }
      var v = validate(req, rules);
      Object.keys(rules).forEach(function (k) { attrs[k] = v[k] || null; });
      var r = req.id && db.find(table, req.id);
      if (r) update(table, model, r, attrs); else create(table, model, attrs);
      return done("Awesome! " + model + " saved.", name + "_search");
    };
  }
  simple("supplier", "suppliers", "Supplier", "Supplier / Station List", true);
  simple("category", "categories", "Category", "Category");
  simple("unit", "units", "Unit", "Unit");
  simple("employee", "employees", "Employee", "Employee / Station List", true);

  /* ---------------- routing ---------------- */
  var ADMIN_ONLY = /^(user|supplier|category|unit|employee)_/;
  var STOP_COMPANY = ["product_store", "product_delete", "purchase_order_delete", "purchase_order_approve", "purchase_order_close",
    "purchase_order_cancel", "purchase_order_goods_received", "issuance_store"];
  server.SHEETS = ["expense_report", "inventory_report", "purchase_order_print", "issuance_print"];
  server.PAGES = ["dashboard", "product_list", "purchase_order_list", "issuance_list", "audit_trail_list", "user_list", "supplier_list",
    "category_list", "unit_list", "employee_list"].concat(server.SHEETS);
  server.blocked = function (name, me) { return ADMIN_ONLY.test(name) && [USER_BOSS, USER_ADMIN].indexOf(me.user_type_id) === -1; };
  // "issuance/print/12" -> { name: "issuance_print", params: { id: "12" } }
  server.routeFor = function (path) {
    var found = null;
    Object.keys(KKK.ROUTES).some(function (n) {
      var keys = [];
      var re = new RegExp("^" + KKK.ROUTES[n].replace(/\{(\w+)\}/g, function (_, k) { keys.push(k); return "([^/]+)"; }) + "$");
      var m = path.match(re);
      if (!m) return false;
      found = { name: n, params: {} };
      keys.forEach(function (k, i) { found.params[k] = m[i + 1]; });
      return true;
    });
    return found;
  };

  // Full page render (non-AJAX GET).
  server.renderPage = function (name, query) {
    var me = server.authUser();
    var req = (KKK.currentRequest = makeRequest(cleanInput(query || {}), name, false));
    var res = C[name](req, me);
    return H.view(res.view, Object.assign({ global: globals(me) }, res.vars));
  };
  server.renderLogin = function (wrong) {
    KKK.currentRequest = makeRequest({}, "login", false);
    return H.view("auth.login", { errors: { count: function () { return wrong ? 1 : 0; } } });
  };

  // AJAX: resolves {status, data} like an HTTP response.
  server.handle = function (path, input) {
    var route = server.routeFor(path), name = route && route.name;
    var me = server.authUser();
    if (!name || !C[name]) return { status: 404, data: { message: "" } };
    if (!me) return { status: 401, data: { message: "Unauthenticated." } };
    if (server.blocked(name, me)) return { status: 403, data: { message: "Unauthorized action." } };
    if (isCompany(me) && STOP_COMPANY.indexOf(name) !== -1) return { status: 500, data: { message: "Action not allowed!" } };
    KKK.currentPath = path;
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
