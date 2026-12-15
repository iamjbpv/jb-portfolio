/* Static demo layer for BlkOwnedShops. Loaded before the site's own scripts.
 * 1. Answers the site's requests (search, categories, forms) in the browser from made-up data.
 * 2. Draws the maps with Leaflet and OpenStreetMap through the few HERE Maps calls the site makes,
 *    so no map key is needed. Nothing typed into a form leaves the page. */
(function () {
  var DATA = window.BOS_DEMO_DATA;

  // ---------------------------------------------------------------- requests
  function required(form, rules) {
    var errors = {};
    Object.keys(rules).forEach(function (field) {
      var value = String(form[field] == null ? "" : form[field]).trim();
      var label = field.replace(/_/g, " ");
      if (!value) errors[field] = ["The " + label + " field is required."];
      else if (value.length < rules[field]) errors[field] = ["The " + label + " must be at least " + rules[field] + " characters."];
      else if (field === "email" && !/^\S+@\S+\.\S+$/.test(value)) errors[field] = ["The email must be a valid email address."];
    });
    return Object.keys(errors).length ? { status: 422, body: { message: "The given data was invalid.", errors: errors } } : null;
  }
  function search(params) {
    var form = params.searchForm || {};
    var text = String(form.name || "").trim().toLowerCase();
    return DATA.businesses.filter(function (b) {
      return (!form.category || b.category_id === +form.category) &&
        (!text || (b.name + " " + b.address).toLowerCase().indexOf(text) >= 0);
    });
  }
  function formPart(data, key) {
    try { return JSON.parse(data.get(key)); } catch (e) { return {}; }
  }
  function answer(url, data) {
    var json = {};
    if (typeof data === "string") try { json = JSON.parse(data); } catch (e) { /* not JSON */ }
    if (/category-list/.test(url)) return { status: 200, body: { data: DATA.categories } };
    if (/search-business/.test(url)) return { status: 201, body: { data: search(json) } };
    if (/contact-us\/send/.test(url)) return required(json, { name: 1, email: 5, message: 20 }) || { status: 201, body: {} };
    if (/subscribe$/.test(url)) return required(json, { email: 5 }) || { status: 201, body: {} };
    if (/review\/save/.test(url)) {
      return required(formPart(data, "review_info"), { name: 1, email: 5, comment: 1, quality: 1 }) || { status: 201, body: "Thank you!" };
    }
    if (/receipt\/save/.test(url)) {
      var bad = required(formPart(data, "receipt_info"), { full_name: 1, email: 5, business_name: 1, city: 1, amount: 1 });
      if (!data.get("files[]")) {
        bad = bad || { status: 422, body: { errors: {} } };
        bad.body.errors.receipt_file = ["The receipt file field is required."];
      }
      return bad || { status: 201, body: {} };
    }
    if (/sanctum/.test(url)) return { status: 204, body: "" };
    if (/authentication$/.test(url)) return { status: 200, body: { isAuthenticated: false, message: "Sign in is turned off in this demo." } };
    if (/register$/.test(url)) return { status: 422, body: { errors: { password: ["Sign up is turned off in this demo."] } } };
    return { status: 404, body: {} };
  }

  function DemoRequest() { this.readyState = 0; this.status = 0; this.upload = {}; }
  DemoRequest.prototype = {
    open: function (method, url) { this.url = url.split("?")[0]; this.readyState = 1; },
    setRequestHeader: function () {},
    getAllResponseHeaders: function () { return "content-type: application/json"; },
    getResponseHeader: function () { return null; },
    abort: function () { this.aborted = true; },
    send: function (data) {
      var self = this;
      setTimeout(function () {
        if (self.aborted) return;
        var reply = answer(self.url, data);
        self.readyState = 4;
        self.status = reply.status;
        self.responseURL = self.url;
        self.responseText = self.response = JSON.stringify(reply.body);
        if (self.onreadystatechange) self.onreadystatechange();
        if (self.onload) self.onload();
      }, 150);
    }
  };
  window.XMLHttpRequest = DemoRequest;

  // ---------------------------------------------------------------- maps
  if (window.L) {
    var toLatLng = function (p) { return [+p.lat, +p.lng]; };

    var DemoMap = function (el, layer, options) {
      el.style.zIndex = 0;
      this.map = L.map(el, { scrollWheelZoom: false }).setView(toLatLng(options.center), options.zoom);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      }).addTo(this.map);
      this.objects = [];
      var map = this.map;
      // The search page shows the map on phones only after a tap, so it starts with no size.
      if (window.ResizeObserver) new ResizeObserver(function () { map.invalidateSize(); }).observe(el);
    };
    DemoMap.prototype = {
      setCenter: function (p) { if (p.lat && p.lng) this.map.panTo(toLatLng(p)); },
      getObjects: function () { return this.objects.slice(); },
      addObject: function (o) { this.objects.push(o); if (o.layer) o.layer.addTo(this.map); },
      removeObject: function (o) {
        this.objects = this.objects.filter(function (x) { return x !== o; });
        if (o.layer) o.layer.remove();
      },
      removeObjects: function (list) { list.forEach(this.removeObject, this); },
      dispose: function () { this.map.remove(); }
    };

    var DomMarker = function (p, options) {
      var self = this;
      this.b = { lat: +p.lat, lng: +p.lng };
      this.handlers = {};
      this.layer = L.marker(toLatLng(p), {
        icon: L.divIcon({ html: options.icon.el.innerHTML, className: "bos-marker", iconSize: [32, 32], iconAnchor: [16, 32] })
      }).on("click", function () { self.dispatchEvent("tap"); });
    };
    DomMarker.prototype = {
      addEventListener: function (type, fn) { (this.handlers[type] = this.handlers[type] || []).push(fn); },
      dispatchEvent: function (type) {
        var self = this;
        (this.handlers[type] || []).forEach(function (fn) { fn({ target: self, currentTarget: self }); });
      },
      getGeometry: function () { return this.b; },
      setData: function (d) { this.data = d; },
      getData: function () { return this.data; }
    };

    window.H = {
      service: { Platform: function () { this.createDefaultLayers = function () { return { vector: { normal: { map: {} } } }; }; } },
      Map: DemoMap,
      map: { DomIcon: function (el) { this.el = el; }, DomMarker: DomMarker, Group: function () {} },
      mapevents: { MapEvents: function () {}, Behavior: function () {} },
      ui: {
        InfoBubble: function (p, options) {
          this.popup = L.popup({ offset: [0, -28], autoPan: false }).setLatLng(toLatLng(p)).setContent(options.content);
        },
        UI: {
          createDefault: function (hMap) {
            var open = [];
            return {
              getBubbles: function () { return open.slice(); },
              addBubble: function (b) { open.push(b); b.popup.openOn(hMap.map); },
              removeBubble: function (b) { open = open.filter(function (x) { return x !== b; }); b.popup.remove(); }
            };
          }
        }
      }
    };
  }

  // ---------------------------------------------------------------- page
  document.addEventListener("DOMContentLoaded", function () {
    var badge = document.createElement("div");
    badge.className = "bos-demo-badge";
    badge.innerHTML = "Demo · sample data" + (window.self !== window.top ? "" : ' · <a href="/">Back to portfolio</a>');
    document.body.appendChild(badge);

    // Links that led to outside pages or were never finished stay where they are.
    document.addEventListener("click", function (e) {
      var link = e.target.closest && e.target.closest('a[href="#"]');
      if (link) e.preventDefault();
    });
    // The banner button had no action; take visitors to the review form.
    var write = document.querySelector(".share-button .btn");
    var form = document.getElementById("review_container");
    if (write && form) write.addEventListener("click", function () { form.scrollIntoView({ behavior: "smooth", block: "center" }); });
  });
})();
