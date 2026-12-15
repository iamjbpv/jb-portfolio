// Static demo on sample content: the search and filters work here, and nothing is sent.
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
        "padding:12px 20px;border-radius:999px;border:1px solid #000;background:#fff;color:#000;font:600 15px/1.3 system-ui,sans-serif;text-align:center";
      document.body.appendChild(box);
    }
    box.textContent = text;
    box.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(function () { box.hidden = true; }, 3500);
  }
  document.addEventListener("submit", function (e) {
    e.preventDefault();
    if (e.target.classList.contains("find")) return;
    e.target.reset();
    notice("Demo: the sign-up works, but nothing was sent.");
  }, true);
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-demo-off]")) {
      e.preventDefault();
      notice("Demo: this part is not connected.");
    }
  });

  // Articles page: keyword search plus section and writer filters. The first match gets the wide layout.
  var results = document.querySelector("[data-results]");
  if (results) {
    var cards = [].slice.call(results.querySelectorAll(".post"));
    var first = results.querySelector(".first");
    var grid = results.querySelector(".grid");
    var none = results.querySelector(".none");
    var panel = document.querySelector(".panel");
    var toggle = document.querySelector("[data-filters]");
    var input = document.querySelector(".find input");
    var picked = { cat: new URLSearchParams(location.search).get("section") || "", by: "" };
    var show = function () {
      var words = input.value.trim().toLowerCase();
      var hits = cards.filter(function (c) {
        return (!picked.cat || c.dataset.cat === picked.cat) && (!picked.by || c.dataset.by === picked.by) &&
          (!words || c.textContent.toLowerCase().indexOf(words) > -1);
      });
      cards.forEach(function (c) { c.remove(); });
      hits.forEach(function (c, i) { (i ? grid : first).appendChild(c); });
      none.hidden = hits.length > 0;
      [].forEach.call(panel.querySelectorAll("button"), function (b) {
        b.setAttribute("aria-pressed", String(picked[b.dataset.key] === b.value));
      });
    };
    toggle.addEventListener("click", function () {
      panel.hidden = !panel.hidden;
      toggle.setAttribute("aria-expanded", String(!panel.hidden));
    });
    panel.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (b) { picked[b.dataset.key] = b.value; show(); }
    });
    input.addEventListener("input", show);
    if (location.hash === "#search") input.focus();
    show();
  }

  if (window.self === window.top && !new URLSearchParams(location.search).has("embed")) {
    var badge = document.createElement("a");
    badge.href = "/#work";
    badge.textContent = "Site demo · Back to portfolio";
    badge.style.cssText =
      "position:fixed;left:16px;bottom:16px;z-index:2999;padding:8px 14px;border-radius:9999px;border:1px solid #555;" +
      "background:rgba(17,17,17,.9);color:#fff;font:500 13px/1.2 system-ui,sans-serif;text-decoration:none";
    document.body.appendChild(badge);
  }
})();
