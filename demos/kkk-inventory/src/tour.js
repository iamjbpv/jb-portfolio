/* Guided walkthrough: follows one order through the real process, switching accounts at each
 * hand-off (station requests it, Boss approves it, admin receives it, issuer gives it out, and
 * it shows up in the reports). Each step is done in the app itself, or with "Do it for me". */
(function (KKK) {
  "use strict";

  var server = KKK.server, db = KKK.db, H = KKK.H;
  var STATE = "kkk-inventory-tour-v1";
  var SEEN = "kkk-inventory-tour-seen-v1";
  var capture = /[?&]capture\b/.test(location.search);

  function load() { try { return JSON.parse(localStorage.getItem(STATE)); } catch (e) { return null; } }
  function save(s) { if (s) localStorage.setItem(STATE, JSON.stringify(s)); else localStorage.removeItem(STATE); }
  var name = function (id) { var u = db.find("users", id); return u ? H.e(u.name) : "the station"; };
  var here = function (p) { return KKK.pathname === "/" + p; };
  var maxId = function (table, fn) { return db.table(table).filter(fn).reduce(function (m, r) { return Math.max(m, r.id); }, 0); };
  var lines = function (s) { return db.table("items").filter(function (i) { return i.purchase_order_id === s.po && !i.deleted_at; }); };

  // The accounts the story uses, with fallbacks in case the visitor deleted them.
  function person(id, type) {
    var u = db.find("users", id);
    if (u && !u.deleted_at) return u.id;
    u = db.table("users").find(function (x) { return !x.deleted_at && x.user_type_id === type; });
    return u ? u.id : 1;
  }
  var STATION = function () { return person(6, 3); };
  var BOSS = function () { return person(1, 1); };
  var ADMIN = function () { return person(2, 2); };
  var ISSUER = function () { return person(12, 4); };
  var set = function (el, v) { $(el).val(v).trigger("change").trigger("keyup"); };

  var STEPS = [
    {
      title: "A station asks for stock",
      as: STATION, page: "purchase-orders", target: "#save button[type=submit]",
      body: function () { return "You're <b>" + name(STATION()) + "</b>. Fill in the purchase order on the right: a name, a supplier, and the products with their quantities. Then click <b>Save</b>."; },
      done: function (s) { return "<b>KKK-PO-" + s.po + "</b> is saved and waiting <b>FOR APPROVAL</b>."; },
      match: function (n, req, out) { return n === "purchase_order_store" && out.code === 1; },
      after: function (s, me) { s.po = maxId("purchase_orders", function (p) { return p.user_id === me.id; }); },
      auto: function () {
        var products = db.table("products").filter(function (p) { return !p.deleted_at && p.category_id === 1; }).slice(0, 2);
        var f = $("form#save");
        set(f.find("[name=name]"), "Car care for the weekend");
        set(f.find("[name=supplier_id]"), db.find("suppliers", 2).deleted_at ? f.find("[name=supplier_id] option").eq(1).val() : 2);
        f.find("[name=remarks]").val("Please deliver before Friday.");
        products.forEach(function (p, i) {
          if (i) $("#add-item").click();
          var row = $(".item-duplicate-this");
          set(row.find(".product"), p.id);
          set(row.find(".estimated"), i ? 120 : 150);
          set(row.find(".quantity"), i ? 12 : 24);
        });
        setTimeout(function () { f.submit(); }, 1100);
      },
    },
    {
      title: "The Boss approves it",
      as: BOSS, page: "purchase-orders", open: true, target: "#po-approve-modal-btn",
      body: function (s) { return "Now you're <b>" + name(BOSS()) + "</b>. <b>KKK-PO-" + s.po + "</b> is open on the right. Click <b>FOR APPROVAL</b> at the top of the form and confirm."; },
      done: function () { return "Approved. The order can be printed and sent to the supplier, and it can no longer be edited."; },
      match: function (n, req, out, s) { return n === "purchase_order_approve" && req.po_id == s.po; },
      auto: function () {
        $("#po-approve-modal-btn").click();
        setTimeout(function () { $("#po-confirmation").click(); }, 700);
      },
    },
    {
      title: "The delivery arrives",
      as: ADMIN, page: "purchase-orders", open: true, target: "#po-upload-modal-btn",
      body: function () { return "You're <b>" + name(ADMIN()) + "</b>, the admin. Before anything is counted, attach proof of delivery: click <b>UPLOAD PHOTOS</b> and choose any picture."; },
      done: function () { return "The photo is attached and the order is now <b>FOR CHECKING</b>."; },
      match: function (n, req, out, s) { return n === "purchase_order_upload" && req.po_id == s.po && out.code === 1; },
      auto: function () {
        $("#modal-upload").modal("show");
        var c = document.createElement("canvas"), x = c.getContext("2d");
        c.width = 480; c.height = 360;
        x.fillStyle = "#dfe5ea"; x.fillRect(0, 0, 480, 360);
        x.fillStyle = "#b9c2c9"; x.fillRect(0, 270, 480, 90);
        [[70, 160, 150, 110, "#c89b63"], [225, 175, 130, 95, "#d4a972"], [120, 70, 140, 90, "#bd8d54"]].forEach(function (b) {
          x.fillStyle = b[4]; x.fillRect(b[0], b[1], b[2], b[3]);
          x.fillStyle = "#e8d3ad"; x.fillRect(b[0] + b[2] / 2 - 12, b[1], 24, b[3]);
        });
        c.toBlob(function (blob) {
          var dt = new DataTransfer();
          dt.items.add(new File([blob], "delivery.png", { type: "image/png" }));
          $("#upload-po-images")[0].files = dt.files;
          $("#upload-po-images").trigger("change");
          setTimeout(function () { $("#po-upload").submit(); }, 900);
        });
      },
    },
    {
      title: "The goods are counted in",
      as: ADMIN, page: "purchase-orders", open: true, target: "#po-goods-received",
      body: function () { return "Click <b>GOODS RECEIVED</b> and enter the quantity and actual unit price of each product. Short deliveries are fine: the order stays open until everything has arrived."; },
      done: function () { return "Everything arrived, so the order is <b>COMPLETED</b> and the stock now belongs to <b>" + name(STATION()) + "</b>, at the price actually paid."; },
      match: function (n, req, out, s) { var po = db.find("purchase_orders", s.po); return n === "purchase_order_goods_received" && req.po_id == s.po && po && po.status === 4; },
      auto: function (s) {
        $("#po-goods-received").click();
        setTimeout(function () {
          lines(s).forEach(function (it, i) {
            $('#save-goods [name="quantity[]"]').eq(i).val(it.quantity);
            $('#save-goods [name="price[]"]').eq(i).val(it.estimated_unit_price || 100);
          });
          setTimeout(function () { $("#save-goods").submit(); }, 1000);
        }, 900);
      },
    },
    {
      title: "Stock is given out",
      as: ISSUER, page: "issuance", target: "#save button[type=submit]",
      body: function () { return "You're <b>" + name(ISSUER()) + "</b>, the issuer. Issue some of it for use: transaction type <b>normal</b>, from <b>" + name(STATION()) + "</b>, pick the product and a quantity, then <b>Save</b>. The form shows how many are left."; },
      done: function () { return "Issued. The oldest units leave first, and their cost becomes an expense of that station."; },
      match: function (n, req, out) { return n === "issuance_store" && out.code === 1; },
      auto: function (s) {
        var f = $("form#save"), it = lines(s)[0];
        set(f.find("[name=name]"), "Weekend forecourt use");
        set("#transaction-type", "1");
        set("#from-company", STATION());
        var row = $(".item-duplicate-this");
        set(row.find(".product"), it.product_id);
        row.find(".quantity").val(Math.max(1, Math.floor(it.quantity / 4)));
        setTimeout(function () { f.submit(); }, 1200);
      },
    },
    {
      title: "It all lands in the reports",
      as: BOSS, page: "dashboard", target: '[data-target="#expense-report-modal"]',
      body: function () { return "Back as <b>" + name(BOSS()) + "</b>. Click <b>REPORTS</b> at the top. Expense reports show what each station used and what it cost, inventory reports show what is left, per station or for the whole group. The <b>Audit Trail</b> has every step you just took."; },
      autoLabel: "Open a report",
      auto: function () {
        var f = $("#generate_report");
        set("#report-type", "1");
        f.find("[name=company_id]").val(String((db.find("users", STATION()) || {}).parent_id || 3));
        f.submit();
      },
      final: true,
    },
  ];

  /* ---------------- UI ---------------- */
  var CSS =
    "#kkk-tour{position:fixed;left:12px;bottom:56px;z-index:1041;width:340px;max-width:calc(100vw - 24px);padding:14px 16px;border-radius:14px;" +
    "background:rgba(20,24,31,.96);color:#e9edf2;font:13px/1.45 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.3)}" +
    "#kkk-tour .k-top{display:flex;justify-content:space-between;align-items:center;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#ffd166;margin-bottom:6px}" +
    "#kkk-tour .k-x{background:none;border:0;color:#9aa4b2;font-size:18px;line-height:1;cursor:pointer;padding:0 2px}" +
    "#kkk-tour h4{margin:0 0 6px;font-size:15px;font-weight:600;color:#fff}" +
    "#kkk-tour p{margin:0 0 10px}#kkk-tour b{color:#fff}" +
    "#kkk-tour .k-ok{margin:0 0 10px;padding:8px 10px;border-radius:8px;background:rgba(0,166,90,.18);border:1px solid rgba(0,166,90,.5)}" +
    "#kkk-tour .k-dots{display:flex;gap:4px;margin-bottom:10px}#kkk-tour .k-dots i{flex:1;height:3px;border-radius:2px;background:#3a4250}" +
    "#kkk-tour .k-dots i.on{background:#ffd166}" +
    "#kkk-tour .k-btns{display:flex;gap:8px;justify-content:flex-end}" +
    "#kkk-tour button.k-b{height:30px;padding:0 12px;border-radius:999px;border:1px solid #3a4250;background:transparent;color:#e9edf2;font:inherit;cursor:pointer}" +
    "#kkk-tour button.k-b:hover{background:#2c3442}" +
    "#kkk-tour button.k-primary{background:#00a65a;border-color:#00a65a;color:#fff;font-weight:600}#kkk-tour button.k-primary:hover{background:#008d4c}" +
    "#kkk-tour button.k-b:disabled{opacity:.45;cursor:default}" +
    ".kkk-tour-target{outline:3px solid #ffd166 !important;outline-offset:3px;border-radius:4px;animation:kkkPulse 1.6s ease-in-out infinite}" +
    "@keyframes kkkPulse{0%,100%{outline-color:#ffd166}50%{outline-color:rgba(255,209,102,.25)}}";

  var box = null;
  function ensureBox() {
    if (box) return box;
    var st = document.createElement("style");
    st.textContent = CSS;
    document.head.appendChild(st);
    box = document.createElement("div");
    box.id = "kkk-tour";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Inventory walkthrough");
    document.body.appendChild(box);
    place();
    window.addEventListener("resize", place);
    return box;
  }
  // Sit just above the demo bar, which wraps to more lines on narrow screens.
  function place() {
    var bar = document.getElementById("kkk-demo-bar");
    if (box) box.style.bottom = (bar ? bar.offsetHeight + 20 : 12) + "px";
  }
  function closeBox() { if (box) { box.remove(); box = null; } mark(null); }
  function mark(sel) {
    $(".kkk-tour-target").removeClass("kkk-tour-target");
    var el = sel && $(sel);
    if (el && el.length) {
      el.addClass("kkk-tour-target");
      el[0].scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }

  function intro() {
    var b = ensureBox();
    b.innerHTML = '<div class="k-top"><span>Walkthrough</span><button class="k-x" aria-label="Close">&times;</button></div>' +
      "<h4>See how stock moves</h4>" +
      "<p>Follow one order from the station that needs it, through approval and delivery, to the report that shows what it cost. Six short steps; the demo switches accounts for you.</p>" +
      '<div class="k-btns"><button class="k-b" data-k="skip">Explore on my own</button><button class="k-b k-primary" data-k="start">Start walkthrough</button></div>';
    b.querySelector(".k-x").onclick = b.querySelector('[data-k="skip"]').onclick = function () { localStorage.setItem(SEEN, "1"); closeBox(); };
    b.querySelector('[data-k="start"]').onclick = start;
  }

  function render(s) {
    var step = STEPS[s.step], b = ensureBox();
    var dots = STEPS.map(function (_, i) { return "<i" + (i <= s.step ? ' class="on"' : "") + "></i>"; }).join("");
    b.innerHTML = '<div class="k-top"><span>Step ' + (s.step + 1) + " of " + STEPS.length + '</span><button class="k-x" aria-label="End walkthrough" title="End walkthrough">&times;</button></div>' +
      '<div class="k-dots">' + dots + "</div>" +
      "<h4>" + step.title + "</h4>" +
      "<p>" + step.body(s) + "</p>" +
      (s.done && step.done ? '<div class="k-ok">' + step.done(s) + "</div>" : "") +
      '<div class="k-btns">' +
      (s.done ? "" : '<button class="k-b" data-k="auto">' + (step.autoLabel || "Do it for me") + "</button>") +
      (step.final ? '<button class="k-b k-primary" data-k="finish">Finish</button>'
        : '<button class="k-b k-primary" data-k="next"' + (s.done ? "" : " disabled") + ">Next step</button>") +
      "</div>";
    b.querySelector(".k-x").onclick = finish;
    var on = function (k, fn) { var el = b.querySelector('[data-k="' + k + '"]'); if (el) el.onclick = function () { fn(el); }; };
    on("auto", function (el) { if (!step.final) el.disabled = true; step.auto(s); });
    on("next", function () { go(s.step + 1, s); });
    on("finish", finish);
    place();
    mark(s.done ? '#kkk-tour [data-k="next"]' : step.target);
  }
  function finish() { save(null); closeBox(); }

  // Move to a step: sign in as that step's person and open its page (and order).
  function go(i, s) {
    s.step = i; s.done = false;
    save(s);
    var step = STEPS[i], who = step.as(s), me = server.authUser();
    if (me && me.id === who && here(step.page)) { show(); return; }
    if (!me || me.id !== who) server.login(who);
    location.href = KKK.BASE + "/" + step.page;
  }
  function start() { localStorage.setItem(SEEN, "1"); go(0, { step: 0 }); }

  function show() {
    var s = load();
    if (!s || !STEPS[s.step]) return;
    var step = STEPS[s.step], me = server.authUser();
    if (!me || me.id !== step.as(s) || !here(step.page)) { go(s.step, s); return; }
    if (step.open && s.po && typeof window.readPurchaseOrder === "function") {
      window.readPurchaseOrder(s.po, H.route("purchase_order_read"));
      setTimeout(function () { render(load() || s); }, 700);     // its buttons appear once the order has loaded
    }
    render(s);
  }

  KKK.onAction = function (n, req, out, me) {
    var s = load();
    if (!s || s.done) return;
    var step = STEPS[s.step];
    if (!step.match || !step.match(n, req, out, s)) return;
    if (step.after) step.after(s, me);
    s.done = true;
    save(s);
    setTimeout(function () { render(s); }, 400);
  };

  KKK.tour = {
    start: start,
    stop: function () { save(null); },
    reset: function () { save(null); localStorage.removeItem(SEEN); },
  };

  document.addEventListener("DOMContentLoaded", function () {
    if (capture && !/[?&]tour\b/.test(location.search)) return;
    var route = server.routeFor(KKK.pathname.slice(1));
    if (!route || server.SHEETS.indexOf(route.name) !== -1 || !server.authUser() || typeof window.$ === "undefined") return;
    if (load()) show();
    else if (!localStorage.getItem(SEEN) && route.name !== "login") intro();
  });
})((window.KKK = window.KKK || {}));
