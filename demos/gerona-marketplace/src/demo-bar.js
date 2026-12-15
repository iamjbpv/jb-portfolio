/* Demo-only: a bar to look at the market as a customer, a seller, the admin or a guest. */
(function (GM) {
  "use strict";

  // user id, label, where that person starts
  var VIEWS = [[7, "Customer", "Index"], [2, "Seller", "Orders"], [1, "Admin", "UserShops"], [0, "Guest", "Index"]];
  var HINT = {
    Customer: "Order something, then switch to Seller to ship it",
    Seller: "Ship orders and manage your own products",
    Admin: "Approve the new shop, or edit the storefront",
    Guest: "Any password works on the login page",
  };
  var CSS =
    "#gm-bar{position:fixed;left:12px;bottom:12px;z-index:100000;display:flex;align-items:center;gap:8px;flex-wrap:wrap;max-width:calc(100vw - 24px);" +
    "padding:6px 8px 6px 12px;border-radius:999px;background:rgba(20,24,31,.94);color:#e9edf2;font:12px/1.2 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.25)}" +
    "#gm-bar b{color:#8fd16f;font-weight:600}#gm-bar .hint{opacity:.75}" +
    "#gm-bar button,#gm-bar a{height:26px;padding:0 10px;border:1px solid #3a4250;border-radius:999px;background:transparent;color:#e9edf2;font:inherit;display:inline-flex;align-items:center;text-decoration:none;cursor:pointer}" +
    "#gm-bar button:hover,#gm-bar a:hover{background:#2c3442;color:#fff}#gm-bar button[aria-pressed=true]{background:#4f9d2f;border-color:#4f9d2f;color:#fff;font-weight:600}" +
    "@media (max-width:760px){#gm-bar{border-radius:16px}#gm-bar .hint{display:none}}@media print{#gm-bar{display:none}}";

  document.addEventListener("DOMContentLoaded", function () {
    if (!GM.current || /[?&]capture\b/.test(location.search) || document.getElementById("gm-bar")) return;
    var me = GM.session(), group = me.user_group_id === 1 ? "Admin" : me.user_group_id === 3 ? "Seller" : me.user_id ? "Customer" : "Guest";
    var style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    var bar = document.createElement("div");
    bar.id = "gm-bar";
    bar.innerHTML = "<b>Live demo</b><span>View as</span>" +
      VIEWS.map(function (v, i) { return '<button type="button" data-i="' + i + '" aria-pressed="' + (v[1] === group) + '">' + v[1] + "</button>"; }).join("") +
      '<span class="hint">' + HINT[group] + "</span>" +
      '<button type="button" data-reset title="Restore the original demo data">Reset data</button><a href="/#work" target="_top">Back to portfolio</a>';
    document.body.appendChild(bar);
    bar.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      if (b.hasAttribute("data-reset")) { GM.db.reset(); GM.login(7); location.href = GM.BASE + "/Index"; return; }
      var v = VIEWS[b.getAttribute("data-i")];
      if (v[0]) GM.login(v[0]); else GM.logout();
      location.href = GM.BASE + "/" + v[2];
    });
  });
})((window.GM = window.GM || {}));
