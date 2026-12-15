/* Demo-only additions: the "viewing as" bar, and the forms that used to post to Laravel
 * (login, logout, and the report form, which opens its report in a new tab as before). */
(function (KKK) {
  "use strict";

  var server = KKK.server, db = KKK.db;
  var SESSION = "kkk-inventory-session-v1";
  var PERSONAS = [1, 2, 12, 3, 6];
  var PORTFOLIO = KKK.BASE.replace(/\/projects\/kkk-inventory$/, "") + "/#work";
  var here = server.routeFor(KKK.pathname.slice(1));
  var onSheet = !!here && server.SHEETS.indexOf(here.name) !== -1;     // a report or printed form
  var onLogin = KKK.pathname === "/login";

  var endsWith = function (s, tail) { return s.slice(-tail.length) === tail; };

  document.addEventListener("submit", function (e) {
    var form = e.target, action = form.getAttribute("action") || "";
    if (form.id === "generate_report") { e.preventDefault(); openReport(form); return; }
    if (endsWith(action, "/logout")) {
      e.preventDefault();
      server.logout();
      location.href = KKK.BASE + "/login";
    } else if (endsWith(action, "/login")) {
      e.preventDefault();
      var email = String(form.elements.email.value || "").trim().toLowerCase();
      var u = db.table("users").find(function (x) { return !x.deleted_at && x.email.toLowerCase() === email; });
      if (u && form.elements.password.value) { server.login(u.id); location.href = KKK.BASE + "/dashboard"; }
      else location.href = KKK.BASE + "/login?failed=1";
    }
  }, true);

  // form.submit() called from a script (the Sign out link does this) skips the submit event, so
  // route it through requestSubmit for the forms handled above.
  var nativeSubmit = HTMLFormElement.prototype.submit;
  HTMLFormElement.prototype.submit = function () {
    var action = this.getAttribute("action") || "";
    if (this.id === "generate_report" || endsWith(action, "/logout") || endsWith(action, "/login")) this.requestSubmit();
    else nativeSubmit.call(this);
  };

  /* ---------------- reports ---------------- */
  function openReport(form) {
    var get = function (k) { return form.elements[k].value; };
    var type = get("report_type");
    if (["1", "2", "3", "4"].indexOf(type) === -1) return window.toast("error", "Please choose a report type.", "Error");
    if (type % 2 && !get("company_id")) return window.toast("error", "Please choose a company.", "Error");
    if (get("from_date") > get("to_date")) return window.toast("error", "From Date must be before To Date.", "Error");
    var params = { report_type: type, from_date: get("from_date"), to_date: get("to_date"), font_size: get("font_size") };
    if (type % 2) params.company_id = get("company_id");
    window.open(form.getAttribute("action") + "?" + KKK.buildQuery(params), "_blank");
    if (KKK.onReport) KKK.onReport(type);
  }
  // The sample data covers the last five months, so start the form on the last three.
  function prefillReport() {
    var form = document.getElementById("generate_report");
    if (!form) return;
    var d = new Date();
    form.elements.to_date.value = KKK.phpDate("Y-m-d", d);
    form.elements.from_date.value = KKK.phpDate("Y-m-d", new Date(d.getFullYear(), d.getMonth() - 2, 1));
  }

  /* ---------------- the bar ---------------- */
  var CSS =
    "#kkk-demo-bar{position:fixed;left:12px;bottom:12px;z-index:1040;display:flex;align-items:center;gap:8px;flex-wrap:wrap;" +
    "max-width:calc(100vw - 24px);padding:6px 8px 6px 12px;border-radius:999px;background:rgba(20,24,31,.92);color:#e9edf2;" +
    "font:12px/1.2 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.25);backdrop-filter:blur(6px)}" +
    "#kkk-demo-bar b{color:#ffd166;font-weight:600;letter-spacing:.02em}" +
    "#kkk-demo-bar select{height:24px;padding:0 6px;border:1px solid #3a4250;border-radius:999px;background:#232a35;color:#e9edf2;font:inherit}" +
    "#kkk-demo-bar button,#kkk-demo-bar a{height:24px;padding:0 10px;border:1px solid #3a4250;border-radius:999px;background:transparent;" +
    "color:#e9edf2;font:inherit;display:inline-flex;align-items:center;text-decoration:none;cursor:pointer}" +
    "#kkk-demo-bar button:hover,#kkk-demo-bar a:hover{background:#2c3442;color:#fff}" +
    "#kkk-demo-bar button.go{background:#00a65a;border-color:#00a65a;color:#fff;font-weight:600}#kkk-demo-bar button.go:hover{background:#008d4c}" +
    "#kkk-demo-bar .hint{opacity:.7}" +
    "@media (max-width:600px){#kkk-demo-bar{border-radius:16px}#kkk-demo-bar .hint{display:none}}" +
    "@media print{#kkk-demo-bar{display:none}}";

  function sheetBar(el) {
    el.innerHTML = "<b>Live demo</b>" + '<span class="hint">Made-up sample data</span>' +
      '<button type="button" class="go" data-act="print">Print</button><a href="' + KKK.BASE + '/dashboard" target="_top">Back to the app</a>';
    document.body.style.paddingBottom = "64px";
    el.querySelector('[data-act="print"]').addEventListener("click", function () { window.print(); });
  }

  function appBar(el) {
    var me = server.authUser(), types = {};
    db.table("user_types").forEach(function (t) { types[t.id] = t.name; });
    var label = function (u) { return u.user_type_id === 3 ? (u.parent_id ? "Station" : "Company") : types[u.user_type_id]; };
    var options = PERSONAS.map(function (id) { return db.find("users", id); })
      .filter(function (u) { return u && !u.deleted_at; })
      .map(function (u) {
        return '<option value="' + u.id + '"' + (me && me.id === u.id ? " selected" : "") + ">" + KKK.H.e(u.name) + " (" + KKK.H.e(label(u)) + ")</option>";
      }).join("");
    if (me && PERSONAS.indexOf(me.id) === -1) options = '<option value="' + me.id + '" selected>' + KKK.H.e(me.name) + "</option>" + options;
    if (!me) options = '<option value="" selected>Choose an account</option>' + options;
    el.innerHTML = "<b>Live demo</b>" +
      '<span class="hint">' + (onLogin ? "Any password works. Or sign in as" : "Viewing as") + "</span>" +
      '<select aria-label="Demo account">' + options + "</select>" +
      (onLogin ? "" : '<button type="button" data-act="tour" title="Follow one order from request to report">Walkthrough</button>') +
      '<button type="button" data-act="reset" title="Restore the original demo data">Reset data</button>' +
      '<a href="' + PORTFOLIO + '" target="_top">Back to portfolio</a>';

    el.querySelector("select").addEventListener("change", function () {
      if (!this.value) return;
      KKK.tour.stop();
      server.login(this.value);
      location.href = onLogin ? KKK.BASE + "/dashboard" : location.pathname;
    });
    var tourBtn = el.querySelector('[data-act="tour"]');
    if (tourBtn) tourBtn.addEventListener("click", function () { KKK.tour.start(); });
    el.querySelector('[data-act="reset"]').addEventListener("click", function () {
      db.reset();
      KKK.tour.reset();
      localStorage.removeItem(SESSION);
      location.href = KKK.BASE + "/dashboard";
    });
  }

  function bar() {
    if (/[?&]capture\b/.test(location.search)) return;
    var style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    var el = document.createElement("div");
    el.id = "kkk-demo-bar";
    document.body.appendChild(el);
    if (onSheet) sheetBar(el); else appBar(el);
  }

  // Switching account in another tab switches this one too, as a shared session cookie would.
  window.addEventListener("storage", function (e) { if (e.key === SESSION && !onSheet) location.reload(); });

  document.addEventListener("DOMContentLoaded", function () {
    if (!document.body || document.getElementById("kkk-demo-bar")) return;
    prefillReport();
    bar();
  });
})((window.KKK = window.KKK || {}));
