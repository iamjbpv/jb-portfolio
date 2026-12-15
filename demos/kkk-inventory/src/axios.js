/* A small stand-in for axios: every request goes to the in-browser server (server.js) instead of
 * the network, with a short delay so spinners and toasts behave as they did against Laravel. */
(function (KKK) {
  "use strict";

  var MAX_SIDE = 800;

  // Uploaded images are shrunk and kept as data: URLs, so they fit in localStorage.
  function readFile(file) {
    return new Promise(function (resolve) {
      var out = { __file: true, name: file.name, type: file.type, size: file.size, dataUrl: null };
      if (!/^image\//.test(file.type)) return resolve(out);
      var reader = new FileReader();
      reader.onerror = function () { resolve(out); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { resolve(out); };
        img.onload = function () {
          var k = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
          var c = document.createElement("canvas");
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          out.dataUrl = c.toDataURL(file.type === "image/png" ? "image/png" : "image/jpeg", 0.82);
          resolve(out);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function body(data) {
    if (typeof FormData !== "undefined" && data instanceof FormData) {
      var input = {}, pending = [];
      // "quantity[]" fields arrive as arrays, in form order, as PHP would collect them.
      var put = function (key, value) {
        if (key.slice(-2) !== "[]") { input[key] = value; return; }
        key = key.slice(0, -2);
        (input[key] = input[key] || []).push(value);
      };
      data.forEach(function (value, key) {
        if (value instanceof File) {
          // An empty <input type="file"> posts a nameless, empty file; PHP sees no upload.
          if (value.name || value.size) pending.push(readFile(value).then(function (f) { put(key, f); }));
        } else put(key, value);
      });
      return Promise.all(pending).then(function () { return input; });
    }
    if (typeof data === "string") return Promise.resolve(KKK.parseQuery(data));
    return Promise.resolve(data ? JSON.parse(JSON.stringify(data)) : {});
  }

  // Answers come back in the order they were asked for, so a slow early reply can't overwrite a later one.
  var lastDue = 0;

  function request(method, url, data, config) {
    var u = new URL(url, location.href);
    var path = u.pathname.indexOf(KKK.BASE) === 0 ? u.pathname.slice(KKK.BASE.length) : u.pathname;
    path = path.replace(/^\/+|\/+$/g, "");
    return body(data).then(function (input) {
      input = Object.assign(KKK.parseQuery(u.search), input);
      return new Promise(function (resolve, reject) {
        lastDue = Math.max(Date.now() + 120 + Math.random() * 230, lastDue + 1);
        setTimeout(function () {
          var res = KKK.server.handle(path, input);
          var response = { data: res.data, status: res.status, statusText: res.status === 200 ? "OK" : "Error", headers: {}, config: config || {} };
          if (res.status >= 200 && res.status < 300) resolve(response);
          else {
            var err = new Error("Request failed with status code " + res.status);
            err.response = response;
            reject(err);
          }
        }, lastDue - Date.now());
      });
    });
  }

  window.axios = {
    defaults: { headers: { common: {} } },
    interceptors: { request: { use: function () {} }, response: { use: function () {} } },
    post: function (url, data, config) { return request("post", url, data, config); },
    get: function (url, config) { return request("get", url, null, config); },
    request: function (c) { return request(c.method || "get", c.url, c.data, c); },
  };
})((window.KKK = window.KKK || {}));
