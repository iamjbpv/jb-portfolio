// Static copy of the HERmones pages: nothing is sent anywhere, so forms and unavailable links show a short notice.
(function () {
  var timer;
  function notice(text) {
    var box = document.getElementById("demo-notice");
    if (!box) {
      box = document.createElement("div");
      box.id = "demo-notice";
      box.setAttribute("role", "status");
      box.style.cssText =
        "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2000;max-width:calc(100% - 32px);" +
        "padding:12px 20px;border:3px solid #0d1937;border-radius:999px;background:#ffd37a;color:#0d1937;" +
        "font:600 15px/1.3 Scandia,sans-serif;box-shadow:0 4px 0 #0d1937;text-align:center";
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
    notice("UI demo: nothing was sent.");
  }, true);

  // The site's own dropdowns need Popper, which lives in a 2 MB bundle the demo leaves out.
  document.addEventListener("click", function (e) {
    var off = e.target.closest("[data-demo-off]");
    if (off) {
      e.preventDefault();
      notice("UI demo: this page is not included.");
      return;
    }
    var toggle = e.target.closest('[data-toggle="dropdown"]');
    document.querySelectorAll(".dropdown-menu.show").forEach(function (menu) {
      if (!toggle || menu.parentNode !== toggle.parentNode) menu.classList.remove("show");
    });
    if (toggle) {
      e.preventDefault();
      e.stopImmediatePropagation();
      var open = toggle.parentNode.querySelector(".dropdown-menu").classList.toggle("show");
      toggle.setAttribute("aria-expanded", String(open));
    }
  }, true);
})();
