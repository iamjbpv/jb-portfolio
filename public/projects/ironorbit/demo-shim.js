/* Portfolio demo: stands in for the site's mail backend and reCAPTCHA. */
(function () {
  "use strict";
  var widgets = [];
  // reCAPTCHA keys only work on the client's domain; make every check pass instantly.
  // A stand-in for the reCAPTCHA checkbox, so the forms keep their layout and their "please check
  // the recaptcha" step. Ticking it fills g-recaptcha-response the way the real widget did.
  function widget(el, opts) {
    el = typeof el === "string" ? document.getElementById(el) : el;
    opts = opts || {};
    if (!el || el.__demoWidget || (opts.size || el.getAttribute("data-size")) === "invisible") return;
    el.__demoWidget = true;
    var dark = (opts.theme || el.getAttribute("data-theme")) === "dark";
    var first = !document.getElementById("g-recaptcha-response");
    el.innerHTML = '<label style="display:inline-flex;align-items:center;gap:12px;width:304px;max-width:100%;height:78px;box-sizing:border-box;padding:0 14px;border:1px solid ' +
      (dark ? "#555" : "#d3d3d3") + ";border-radius:3px;background:" + (dark ? "#222" : "#f9f9f9") + ";color:" + (dark ? "#fff" : "#222") +
      ';font:14px Roboto,Arial,sans-serif;cursor:pointer;text-transform:none;letter-spacing:0">' +
      '<input type="checkbox" style="width:24px;height:24px;margin:0;flex:none"> I&#39;m not a robot' +
      '<span style="margin-left:auto;font-size:10px;line-height:1.3;opacity:.6;text-align:center">demo<br>check</span></label>' +
      '<textarea ' + (first ? 'id="g-recaptcha-response" ' : "") + 'name="g-recaptcha-response" style="display:none"></textarea>';
    var box = el.querySelector("input"), out = el.querySelector("textarea");
    box.addEventListener("change", function () {
      out.value = box.checked ? "demo-token" : "";
      if (box.checked && typeof opts.callback === "function") opts.callback("demo-token");
    });
  }
  window.grecaptcha = {
    render: function (el, opts) { widgets.push(opts || {}); widget(el, opts); return widgets.length - 1; },
    execute: function (id) {
      var w = widgets[id || 0] || widgets[widgets.length - 1] || {};
      setTimeout(function () { if (typeof w.callback === "function") w.callback("demo-token"); }, 300);
    },
    reset: function () {},
    getResponse: function () { return "demo-token"; },
    ready: function (fn) { fn(); },
  };
  // Answer jQuery AJAX posts to the PHP mailers as they did on success.
  function install(jq) {
    if (!jq || !jq.ajaxTransport || jq.__demoShim) return;
    jq.__demoShim = true;
    jq.ajaxTransport("+*", function (opts) {
      if (!/\.php(\?|$)/.test(opts.url || "")) return;
      return {
        send: function (headers, done) {
          setTimeout(function () { done(200, "OK", { text: "Thank you!" }); }, 500);
        },
        abort: function () {},
      };
    });
  }
  var current;
  try {
    Object.defineProperty(window, "jQuery", {
      configurable: true,
      get: function () { return current; },
      set: function (v) { current = v; install(v); },
    });
  } catch (e) {}
  document.addEventListener("DOMContentLoaded", function () {
    install(window.jQuery);
    // The lead form used to download the client's PDF guide; the demo just says thanks.
    window.download_file = function () {};
    if (typeof window.onloadCallback === "function") { try { window.onloadCallback(); } catch (e) {} }
    [].forEach.call(document.querySelectorAll(".g-recaptcha"), function (el) { if (!el.children.length) widget(el); });
    // Plain (non-AJAX) form posts to a mailer go to the page's thank-you page, if it has one.
    document.addEventListener("submit", function (e) {
      var f = e.target, action = f.getAttribute("action") || "";
      if (e.defaultPrevented || !/\.php(\?|$)/.test(action)) return;
      e.preventDefault();
      var r = f.querySelector("input[name=redirect]");
      location.href = r && r.value ? r.value : "thank_you.html";
    });
  });
})();
