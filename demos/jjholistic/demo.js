// Static copy on sample content: forms are answered here and nothing is sent.
(function () {
  var timer;
  function notice(text) {
    var box = document.getElementById("demo-notice");
    if (!box) {
      box = document.createElement("div");
      box.id = "demo-notice";
      box.setAttribute("role", "status");
      box.style.cssText =
        "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:3000;max-width:calc(100% - 32px);" +
        "padding:12px 20px;border-radius:999px;background:#1f3d2c;color:#fff;font:600 15px/1.3 system-ui,sans-serif;text-align:center";
      document.body.appendChild(box);
    }
    box.textContent = text;
    box.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(function () { box.hidden = true; }, 3500);
  }
  document.addEventListener("submit", function (e) {
    e.preventDefault();
    e.target.reset();
    notice("Demo: the form works, but nothing was sent.");
  }, true);
  document.addEventListener("click", function (e) {
    var off = e.target.closest("[data-demo-off]");
    if (off) {
      e.preventDefault();
      notice("Demo: this page is not included.");
    } else if (e.target.closest('a[href="#"]')) {
      e.preventDefault();
    }
  });
  if (window.self === window.top && !new URLSearchParams(location.search).has("embed")) {
    var badge = document.createElement("a");
    badge.href = "/#work";
    badge.textContent = "Site demo \u00b7 Back to portfolio";
    badge.style.cssText =
      "position:fixed;left:16px;bottom:16px;z-index:2999;padding:8px 14px;border-radius:9999px;" +
      "background:rgba(17,17,17,.9);color:#fff;font:500 13px/1.2 system-ui,sans-serif;text-decoration:none";
    document.body.appendChild(badge);
  }
})();
