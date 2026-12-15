/* The CodeIgniter side, ported to the browser. GM.page(name, query) does what a controller's index()
 * did; GM.call("Cart/transaction/create", input) does what its transaction() did. */
(function (GM) {
  "use strict";

  var db = GM.db;
  var SESSION = "gerona-marketplace-session-v1";
  var ADMIN = 1, SELLER = 3;
  var TITLE = "Gerona Marketplace";
  var SHIPPED = 1, PROCESSING = 2, CANCELLED = 3;
  var MAX_KG = 9;

  var now = function () { return GM.stamp(new Date()); };
  var num = function (v) { return parseFloat(String(v == null ? "" : v).replace(/,/g, "")) || 0; };
  var alive = function (r) { return !r.is_deleted; };
  var has = function (v, kw) { return String(v || "").toLowerCase().indexOf(String(kw).toLowerCase()) !== -1; };
  // Stands in for XSS filtering: what people type is shown as text, never as markup.
  var clean = function (v) { return typeof v === "string" ? v.replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").trim() : v; };

  /* ---------------- session ---------------- */
  GM.session = function () {
    var id = localStorage.getItem(SESSION);
    var u = id === "0" ? null : db.find("user_accounts", id || 7);
    if (!u || !alive(u) || !u.is_active) return {};
    var b = db.find("brgy", u.brgy_id) || {};
    return Object.assign({}, u, { user_fullname: u.user_fname + " " + u.user_lname, user_photo: u.photo_path, brgy_name: b.brgy_name, eta_delivery: b.eta_delivery,
      user_group: u.user_group_id === ADMIN ? "Administrator" : u.user_group_id === SELLER ? "Seller" : "Customer" });
  };
  GM.login = function (id) { localStorage.setItem(SESSION, String(id)); };
  GM.logout = function () { localStorage.setItem(SESSION, "0"); };

  /* ---------------- joins the controllers ask for ---------------- */
  function product(p) {
    if (!p) return null;
    var c = db.find("category", p.category_id) || {}, u = db.find("user_accounts", p.created_by) || {};
    var type = db.table("product_type").find(function (t) { return t.product_type_id == c.product_type_id; }) || {};
    return Object.assign({}, c, type, p, { shop_name: u.shop_name, sellername: u.user_fname + " " + u.user_lname, user_address: u.user_address, user_mobile: u.user_mobile });
  }
  // A shop waiting for approval keeps its products off the storefront.
  var products = function () { return db.table("products").filter(function (p) { return alive(p) && (db.find("user_accounts", p.created_by) || {}).is_active; }).map(product); };
  function unit(id) {
    var u = db.find("unit", id) || {};
    return Object.assign({}, u, db.table("discount").find(function (d) { return d.discount_id === u.discount_id; }));
  }
  function cart(me, reserve) {
    if (!me.user_id) return [];
    return db.table("cart").filter(function (c) { return c.user_id === me.user_id && c.is_reserve === reserve; })
      .map(function (c) { return Object.assign({}, product(db.find("products", c.product_id)), unit(c.unit_id), c); }).filter(alive);
  }
  function orderLine(i) {
    var o = db.find("orders", i.order_id), u = db.find("user_accounts", o.user_id) || {}, b = db.find("brgy", o.order_city) || {};
    var s = db.table("order_status").find(function (x) { return x.order_status_id == i.order_status_id; }) || {};
    var name = u.user_fname + " " + u.user_lname, p = product(db.find("products", i.product_id)) || {}, date = GM.longDate(o.order_date);
    return Object.assign({}, p, o, i, s, unit(i.unit_id), b, { ordered_by: name, full_name: name, readable_date: date, order_date: date, shop_name: p.shop_name });
  }
  GM.longDate = function (s) {     // DATE_FORMAT '%M %e, %Y @ %h:%i %p'
    var d = new Date(s.replace(" ", "T")), h = d.getHours() % 12 || 12, two = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.toLocaleString("en-US", { month: "long" }) + " " + d.getDate() + ", " + d.getFullYear() + " @ " + two(h) + ":" + two(d.getMinutes()) + " " + (d.getHours() < 12 ? "AM" : "PM");
  };

  /* ---------------- pages ---------------- */
  var P = {
    str: function (v) { return v === null || v === undefined || v === false ? "" : String(v); },
    list: function (v) { return Array.isArray(v) ? v : []; },
    count: function (v) { return Array.isArray(v) ? v.length : 0; },
    number_format: function (v, d) { return num(v).toLocaleString("en-US", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); },
    round: function (v, d) { var m = Math.pow(10, d || 0); return Math.round(v * m + 1e-6) / m; },
    base_url: function () { return GM.BASE + "/"; },
  };
  function view(name, vars, me, query) { return GM.views[name](vars, me, query || {}, P); }
  function shop(name, vars, me, query) {
    var v = Object.assign({ _title: TITLE, products_cart: cart(me, 0), category: db.table("category").filter(function (c) { return alive(c) && c.is_active; }) }, vars);
    v._footer = view("template/elements/footer", v, me);
    v._def_css_files = view("template/assets/css_files", v, me);
    v._def_js_files = view("template/assets/js_files", v, me);
    v._top_navigation = view("template/elements/top_navigation", v, me);
    v._shopping_cart = view("template/elements/modal_shopping_cart", v, me);
    return view(name, v, me, query);
  }
  function office(name, title, vars, me) {
    var v = Object.assign({ _title: title }, vars), t = "template/elements/admin/";
    v._def_css_files = view("template/assets/admin/css_files", v, me);
    v._def_js_files = view("template/assets/admin/js_files", v, me);
    v._top_navigation = view(t + "top_navigation", v, me);
    v._side_navigation = view(t + "side_bar_navigation", v, me);
    v._right_navigation = view(t + "right_bar_navigation", v, me);
    return view(name, v, me);
  }
  var barangays = function () { return db.table("brgy"); };
  var go = function (to) { return { redirect: to }; };

  var PAGES = {
    Index: function (q, me) {
      var sold = {}, all = products();
      db.table("order_items").forEach(function (i) { sold[i.product_id] = (sold[i.product_id] || 0) + Number(i.order_qty); });
      return shop("index_view", {
        carousel: db.table("carousel").filter(function (c) { return alive(c) && c.is_active; }),
        products_new: all.filter(function (p) { return p.is_newarrival == 1; }),
        best_seller: all.filter(function (p) { return sold[p.product_id]; }).sort(function (a, b) { return sold[b.product_id] - sold[a.product_id]; }).slice(0, 5),
      }, me, q);
    },
    ProductCategory: function (q, me) {
      var v = { product_type: db.table("product_type"), singlecat: "" };
      if (q.product_type_id && !isNaN(q.product_type_id)) {
        v.product_type_id = q.product_type_id;
        v.product_info = products().filter(function (p) { return p.product_type_id == q.product_type_id && (!String(q.category || "").trim() || p.category_id == q.category); });
      } else if (q.searchitem !== undefined) {
        v.singlecat = "search";
        v.product_info = products().filter(function (p) { return has(p.product_name, q.searchitem.trim()) || has(p.shop_name, q.searchitem.trim()); });
      } else return go("ProductCategory?searchitem=");
      return shop("product_category_view", v, me, q);
    },
    ProductDetails: function (q, me) {
      var p = products().find(function (x) { return x.product_id == q.getprodinfo; });
      if (!p) return go("Index");
      var similar = products().filter(function (x) { return x.product_type_id === p.product_type_id && x.product_id !== p.product_id; })
        .sort(function (a, b) { return (b.category_id === p.category_id) - (a.category_id === p.category_id); }).slice(0, 4);
      return shop("product_details", { product_info: [p], units: db.table("unit"), similar_items: similar }, me, q);
    },
    ShoppingCart: function (q, me) { return shop("shopping_cart_view", { unit: db.table("unit") }, me, q); },
    ReserveCart: function (q, me) { return shop("reserve_cart_view", { products_cart1: cart(me, 1) }, me, q); },
    Checkout: function (q, me) { return cart(me, 0).length ? shop("checkout_view", { barangay: barangays() }, me, q) : go("ShoppingCart"); },
    Thankyou: function (q, me) {
      var o = db.find("orders", parseInt(q.order_id, 10));
      if (!o || o.user_id !== me.user_id) return go("Index");
      return shop("thankyou_view", { order_info: db.table("order_items").filter(function (i) { return i.order_id === o.order_id; }).map(orderLine) }, me, q);
    },
    MyOrders: function (q, me) {
      var mine = db.table("order_items").filter(function (i) { return db.find("orders", i.order_id).user_id === me.user_id; }).map(orderLine);
      return shop("my_orders_view", { myoders: mine.sort(function (a, b) { return b.order_id - a.order_id || a.order_items_id - b.order_items_id; }) }, me, q);
    },
    Profile: function (q, me) { return shop("profile_view", { barangay: barangays() }, me, q); },
    MyAccount: function (q, me) { return me.user_id ? go("Index") : shop("my_account_view", {}, me, q); },
    Register: function (q, me) { return shop("register_view", { barangay: barangays() }, me, q); },
    ForgotPassword: function (q, me) { return shop("forgot_password_view", {}, me, q); },
    About: function (q, me) { return shop("about_view", {}, me, q); },
    Contact: function (q, me) { return shop("contact_view", {}, me, q); },
    Products: function (q, me) { return office("seller_products_view", TITLE, { category: db.table("category").filter(alive), product_type: db.table("product_type") }, me); },
    Orders: function (q, me) { return office("orders_view", "Orders", {}, me); },
    AdminReservations: function (q, me) { return office("reservations_view", "Reservations", {}, me); },
    Category: function (q, me) { return office("seller_category_view", "Category", { product_type: db.table("product_type") }, me); },
    AdminCarousel: function (q, me) { return office("seller_carousel_view", "Carousel", {}, me); },
    UserAccounts: function (q, me) { return office("users_view", "User Accounts", {}, me); },
    UserShops: function (q, me) { return office("users_shops_view", "Shops", {}, me); },
  };
  var SIGNED_IN = ["Checkout", "Thankyou", "MyOrders", "Profile", "ShoppingCart", "ReserveCart"];
  var SELLING = ["Products", "Orders", "AdminReservations"];
  var ADMIN_ONLY = ["Category", "AdminCarousel", "UserAccounts", "UserShops"];

  // Names are matched without case, as Windows hosting did. Returns html, or { redirect }.
  GM.pageName = function (path) { return Object.keys(PAGES).find(function (n) { return n.toLowerCase() === path.toLowerCase(); }); };
  GM.isOffice = function (name) { return SELLING.concat(ADMIN_ONLY).indexOf(name) !== -1; };
  var allowed = function (name, me) {
    return ADMIN_ONLY.indexOf(name) !== -1 ? me.user_group_id === ADMIN : SELLING.indexOf(name) !== -1 ? me.user_group_id === ADMIN || me.user_group_id === SELLER : true;
  };
  GM.page = function (name, query) {
    var me = GM.session(), q = {};
    Object.keys(query).forEach(function (k) { q[k] = clean(query[k]); });
    if (SIGNED_IN.indexOf(name) !== -1 && !me.user_id) return go("MyAccount");
    if (!allowed(name, me)) return go("Index");
    return PAGES[name](q, me);
  };

  /* ---------------- transactions ---------------- */
  var ok = function (msg, more) { return Object.assign({ title: "Success!", stat: "success", msg: msg }, more); };
  var fail = function (msg) { return { title: "Error!", stat: "error", msg: msg }; };
  var mine = function (me) { return function (p) { return alive(p) && (me.user_group_id === ADMIN || p.created_by === me.user_id); }; };
  var addStock = function (id, kg) { var p = db.find("products", id); if (p) db.update("products", id, { qty: num(p.qty) + kg }); };

  // Adds to the cart or to the reservations. One line per product, 9 kg at most.
  function put(me, input, reserve) {
    var p = db.find("products", input.product_id), kg = num(input.unit_id);
    var line = db.table("cart").find(function (c) { return c.user_id === me.user_id && c.product_id == input.product_id && c.is_reserve === reserve; });
    var total = kg + (line ? num(line.quantity) : 0);
    if (total > MAX_KG) return fail("Max Weight Must be 9KG or less.");
    if ((reserve ? kg : total) > num(p.qty)) return fail("Out of Stock.");
    if (line) db.update("cart", line.cart_id, { quantity: total, unit_id: total });
    else line = db.insert("cart", { user_id: me.user_id, product_id: p.product_id, unit_id: kg, quantity: kg, is_reserve: reserve });
    return { stat: "success", row_added: [Object.assign(product(p), { unit_id: line.unit_id })] };
  }

  var T = {
    "MyAccount/validate": function (i) {
      var u = db.table("user_accounts").find(function (x) { return alive(x) && x.user_name.toLowerCase() === String(i.uname || "").toLowerCase(); });
      if (!u || !i.pword) return fail("Incorrect username or password.");
      if (!u.is_active) return fail("Your account is not yet approved, Please wait for the admin to approve your account before signing in.");
      GM.login(u.user_id);
      return ok("User successfully authenticated.", { user_group_id: u.user_group_id });
    },
    "MyAccount/logout": function () { GM.logout(); return go("Index"); },
    "MyAccount/update": function (i, me) {
      var a = { user_fname: i.user_fname, user_lname: i.user_lname, user_address: i.user_address, user_mobile: i.user_mobile, brgy_id: num(i.brgy_id) };
      if (i.user_image) a.photo_path = i.user_image;
      db.update("user_accounts", me.user_id, a);
      return go("Profile");
    },
    "Register/register": function (i) {
      if (db.table("user_accounts").some(function (u) { return u.user_name.toLowerCase() === String(i.user_name).toLowerCase(); })) return fail("Email address is already exist.");
      var errors = [["user_name", "Email Address"], ["user_fname", "First Name"], ["user_lname", "Last Name"], ["user_address", "Address"], ["brgy_id", "Barangay"], ["user_mobile", "Contact #"], ["user_pword", "Password"]]
        .filter(function (f) { return !i[f[0]]; }).map(function (f) { return "<p>The " + f[1] + " field is required.</p>"; });
      if (i.user_name && !/^\S+@\S+\.\S+$/.test(i.user_name)) errors.push("<p>The Email Address field must contain a valid email address.</p>");
      if (i.user_pword && i.user_pword.length < 6) errors.push("<p>The Password field must be at least 6 characters in length.</p>");
      if (errors.length) return fail(errors.join(""));
      db.insert("user_accounts", { user_name: i.user_name, user_fname: i.user_fname, user_lname: i.user_lname, user_address: i.user_address, brgy_id: num(i.brgy_id), user_mobile: i.user_mobile,
        shop_name: null, user_group_id: num(i.user_group_id) === SELLER ? SELLER : 2, is_active: 0, photo_path: "assets/img/user.png", date_created: now(), is_deleted: 0 });
      return ok("Account successfully created, please wait for the admin to approve your account.");
    },
    "ForgotPassword/resetpassword": function (i) {
      var u = db.table("user_accounts").find(function (x) { return x.user_name === i.uname && x.user_id !== 1; });
      return u ? ok("We've sent an email to <b>" + i.uname + "</b>. Click the link in the email to reset your password.") : fail("Email address not found.");
    },

    "Cart/create": function (i, me) { return put(me, i, 0); },
    "Cart/createreserve": function (i, me) {
      var r = put(me, i, 1);
      if (r.stat === "success") addStock(i.product_id, -num(i.unit_id));     // reserved stock is set aside
      return r;
    },
    "Cart/createtoreserve": function (i, me) {     // moves a reservation to the cart
      addStock(i.product_id, num(i.unit_id));
      var r = put(me, i, 0);
      if (r.stat === "success") db.remove("cart", function (c) { return c.cart_id == i.cart_id && c.user_id === me.user_id; });
      else addStock(i.product_id, -num(i.unit_id));
      return r;
    },
    "Cart/update": function (i) {
      var c = db.find("cart", i.cart_id), kg = num(i.unit_id || i.quantity);
      if (c && kg >= 1 && kg <= Math.min(MAX_KG, num(db.find("products", c.product_id).qty))) db.update("cart", c.cart_id, { unit_id: kg, quantity: kg });
      return go("ShoppingCart");
    },
    "Cart/delete": function (i, me) { db.remove("cart", function (c) { return c.cart_id == i.cart_id && c.user_id === me.user_id; }); return null; },
    "Cart/getallreservations": function (i, me) {
      return { data: db.table("cart").filter(function (c) { return c.is_reserve; }).map(function (c) {
        var p = db.find("products", c.product_id), u = db.find("user_accounts", c.user_id);
        return { owner: p.created_by, product_name: p.product_name, shop_name: product(p).shop_name, quantity: c.quantity + " KG", reservedby: u.user_fname + " " + u.user_lname };
      }).filter(function (r) { return me.user_group_id === ADMIN || r.owner === me.user_id; }) };
    },

    "Order/create": function (i, me) {
      var ids = [].concat(i["product_id[]"] || []);
      if (!ids.length) return fail("Your cart is empty.");
      var o = db.insert("orders", { user_id: me.user_id, order_address: i.order_address, order_city: num(i.order_city), order_date: now(), order_phonenum: me.user_mobile, shipping_fee: num(i.shippingfee) });
      db.update("orders", o.order_id, { order_no: "MVF-" + ("00000" + o.order_id).slice(-6) });
      ids.forEach(function (pid, k) {
        var at = function (f) { return [].concat(i[f])[k]; };
        db.insert("order_items", { order_id: o.order_id, product_id: num(pid), order_qty: num(at("order_qty[]")), order_price: num(at("order_price[]")).toFixed(2), unit_id: num(at("unit_id[]")), order_status_id: PROCESSING });
        addStock(pid, -num(at("order_qty[]")));
      });
      db.remove("cart", function (c) { return c.user_id === me.user_id && !c.is_reserve; });
      return { stat: "success", order_id: o.order_id };
    },
    "MyOrders/delete": function (i, me) {
      var it = db.find("order_items", i.order_items_id);
      if (it && it.order_status_id !== CANCELLED && db.find("orders", it.order_id).user_id === me.user_id) {
        db.update("order_items", it.order_items_id, { order_status_id: CANCELLED });
        addStock(it.product_id, num(it.order_qty));
      }
      return go("MyOrders");
    },
    "Orders/list": function (i, me) {
      var own = mine(me);
      return { data: db.table("order_items").filter(function (x) { return own(db.find("products", x.product_id)); }).map(orderLine).reverse() };
    },
    "Orders/changestat": function (i) {
      db.update("order_items", i.order_items_id, { order_status_id: num(i.order_status_id) || SHIPPED });
      return ok("Order Status successfully updated.", { row_updated: [orderLine(db.find("order_items", i.order_items_id))] });
    },

    "Products/list": function (i, me) { return { data: db.table("products").filter(mine(me)).map(product) }; },
    "Products/create": function (i, me) {
      var p = db.insert("products", Object.assign(productFields(i), { is_newarrival: 0, is_deleted: 0, created_by: me.user_id, date_created: now() }));
      return ok("Product information successfully created.", { row_added: [product(p)] });
    },
    "Products/update": function (i) { return ok("Product information successfully updated.", { row_updated: [product(db.update("products", i.product_id, productFields(i)))] }); },
    "Products/changestat": function (i) {
      return ok("Product information successfully updated.", { row_updated: [product(db.update("products", i.product_id, { is_newarrival: num(i.is_newarrival) ? 0 : 1 }))] });
    },
    "Products/delete": function (i) { db.update("products", i.product_id, { is_deleted: 1 }); return ok("Product information successfully deleted."); },

    "UserAccounts/updateshopname": function (i, me) { db.update("user_accounts", me.user_id, { shop_name: i.shop_name }); return ok("User information successfully updated."); },
  };
  function productFields(i) {
    var blank = "assets/img/product-preview.png", photo = function (v) { return !v || v === "undefined" ? blank : v; };
    return { product_name: i.product_name, product_desc: i.product_desc, price: num(i.price).toFixed(2), qty: num(i.qty), image1: photo(i.image1), image2: photo(i.image2), is_newproduct: num(i.is_newproduct), category_id: num(i.category_id) };
  }

  // Category, AdminCarousel, UserAccounts and UserShops repeat the same five actions.
  function crud(ctl, table, pk, label, fields, filter, row) {
    row = row || function (r) { return r; };
    T[ctl + "/list"] = function () { return { data: db.table(table).filter(function (r) { return alive(r) && filter(r); }).map(row) }; };
    T[ctl + "/delete"] = function (i) { db.update(table, i[pk], { is_deleted: 1 }); return ok(label + " information successfully deleted."); };
    T[ctl + "/changestat"] = function (i) { return ok(label + " information successfully updated.", { row_updated: [row(db.update(table, i[pk], { is_active: num(i.is_active) ? 0 : 1 }))] }); };
    if (!fields) return;
    var read = function (i) { var o = {}; fields.forEach(function (f) { o[f] = /_photo$/.test(f) && (!i[f] || i[f] === "undefined") ? "assets/img/product-preview.png" : i[f]; }); return o; };
    T[ctl + "/create"] = function (i) { return ok(label + " information successfully created.", { row_added: [db.insert(table, Object.assign(read(i), { is_active: 1, is_deleted: 0, date_created: now() }))] }); };
    T[ctl + "/update"] = function (i) { return ok(label + " information successfully updated.", { row_updated: [db.update(table, i[pk], read(i))] }); };
  }
  var any = function () { return true; };
  var person = function (u) { return Object.assign({}, u, { fullname: u.user_fname + " " + u.user_lname }); };
  crud("Category", "category", "category_id", "Category", ["category", "category_photo", "product_type_id"], any);
  crud("AdminCarousel", "carousel", "carousel_id", "Carousel", ["carousel", "carousel_photo"], any);
  crud("UserAccounts", "user_accounts", "user_id", "User", null, function (u) { return u.user_group_id === 2; }, person);
  crud("UserShops", "user_accounts", "user_id", "User", null, function (u) { return u.user_group_id === SELLER; }, person);
  ["UserAccounts", "UserShops"].forEach(function (c) { T[c + "/changepassword"] = function (i) { return i.new_pass ? ok("Admin Account successfully updated.") : fail("Please enter a new password."); }; });

  var OPEN = ["MyAccount", "Register", "ForgotPassword"];     // work without signing in
  GM.call = function (url, input) {
    var m = /^\/?(\w+)\/transaction\/(\w+)/i.exec(url), me = GM.session(), data = {};
    if (!m) return fail("Not found.");
    if (m[2].toLowerCase() === "upload") return input.file ? { title: "Success!", stat: "success", msg: "Image successfully uploaded.", path: input.file } : fail("Image is invalid. Please select a valid photo!");
    var key = Object.keys(T).find(function (k) { return k.toLowerCase() === (m[1] + "/" + m[2]).toLowerCase(); });
    if (!key) return fail("Not found.");
    var ctl = key.split("/")[0];
    if (OPEN.indexOf(ctl) === -1 && (!me.user_id || (key !== "UserAccounts/updateshopname" && !allowed(ctl, me)))) return fail("Please sign in first.");
    Object.keys(input || {}).forEach(function (k) { data[k] = Array.isArray(input[k]) ? input[k].map(clean) : clean(input[k]); });
    var out = T[key](data, me);
    if (GM.onCall) GM.onCall(key, out);
    return out;
  };
})((window.GM = window.GM || {}));
