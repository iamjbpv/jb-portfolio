/* Picks the page from the URL and writes it into the document while it is still loading, so the
 * page's own scripts run in order. jQuery's AJAX and the POST forms go to GM.call. */
(function (GM) {
  "use strict";

  var BASE = (GM.BASE = "/projects/gerona-marketplace");

  var go = function (to) { location.replace(BASE + "/" + to); };
  GM.query = function (s) { var o = {}; new URLSearchParams(s).forEach(function (v, k) { o[k] = v; }); return o; };

  GM.boot = function () {
    var path = location.pathname.slice(BASE.length).replace(/^\/+|\/+$/g, "");
    if (/\/transaction\//i.test(path)) { var r = GM.call(path, GM.query(location.search)); return go((r && r.redirect) || "Index"); }
    var name = /^(index\.html|homepage)?$/i.test(path) ? "Index" : GM.pageName(path);
    if (!name) return go("Index");
    // Links and images are relative to the page, so the address needs its last part ("/Index").
    if (path !== name) history.replaceState(null, "", BASE + "/" + name + location.search + location.hash);
    GM.current = name;
    var html;
    try { html = GM.page(name, GM.query(location.search)); }
    catch (err) { console.error(err); html = '<pre style="padding:2em">The demo could not show this page.</pre>'; }
    if (html && html.redirect) return go(html.redirect);
    document.write(html.replace(/^\s*<!DOCTYPE[^>]*>/i, ""));
  };

  // "a=1&b[]=2&b[]=3" -> { a: "1", "b[]": ["2", "3"] }
  function parse(data) {
    var o = {};
    new URLSearchParams(data || "").forEach(function (v, k) {
      if (/\[\]$/.test(k)) (o[k] = o[k] || []).push(v); else o[k] = v;
    });
    return o;
  }
  // Uploads are scaled down and kept in the browser.
  function readImage(file) {
    return new Promise(function (resolve) {
      if (!file || !/^image\/(png|jpeg|bmp)$/.test(file.type)) return resolve({});
      var im = new Image();
      im.onerror = function () { resolve({}); };
      im.onload = function () {
        var k = Math.min(1, 600 / Math.max(im.width, im.height)), c = document.createElement("canvas");
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        var x = c.getContext("2d");
        x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
        x.drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(im.src);
        resolve({ file: c.toDataURL("image/jpeg", 0.8) });
      };
      im.src = URL.createObjectURL(file);
    });
  }

  GM.hook = function ($) {
    $.ajaxTransport("+*", function (options) {
      if (!/\/transaction\//i.test(options.url)) return;
      return {
        send: function (headers, complete) {
          var data = options.data, upload = data instanceof FormData;
          var input = upload ? readImage(Array.from(data.values())[0]) : Promise.resolve(parse(data));
          input.then(function (i) {
            setTimeout(function () {
              var url = options.url.replace(/^https?:\/\/[^/]+/, "").replace(BASE + "/", ""), out = GM.call(url, i);
              complete(200, "OK", { text: out === null ? "" : JSON.stringify(out) });
            }, 250);
          });
        },
        abort: function () {},
      };
    });
  };

  /* POST forms that used to reload the page (weight in the cart, cancel an order, profile). */
  var posts = function (form) { return /\/transaction\//i.test(form.getAttribute("action") || ""); };
  function post(form) {
    var r = GM.call(form.getAttribute("action"), parse(new FormData(form)));
    location.href = BASE + "/" + ((r && r.redirect) || GM.current);
  }
  document.addEventListener("submit", function (e) { if (posts(e.target)) { e.preventDefault(); post(e.target); } });
  var nativeSubmit = HTMLFormElement.prototype.submit;
  HTMLFormElement.prototype.submit = function () { if (posts(this)) post(this); else nativeSubmit.call(this); };
})((window.GM = window.GM || {}));
