/* Picks the page from the URL, applies the auth / adminonly middleware, and writes the rendered
 * Blade output into the document while it is still loading, so the page's own scripts run in
 * order exactly as they did when Laravel served the HTML. */
(function (KKK) {
  "use strict";

  var server = KKK.server;
  var ADMIN_TYPES = [1, 2];

  function go(path) { location.replace(KKK.BASE + "/" + path); }

  function write(html) {
    document.write(html.replace(/^\s*<!DOCTYPE[^>]*>/i, ""));
  }

  KKK.boot = function () {
    var rest = location.pathname.slice(KKK.BASE.length).replace(/^\/+|\/+$/g, "");
    var query = KKK.parseQuery(location.search);
    var me = server.authUser();

    if (rest === "" || rest === "index.html") return go(me ? "dashboard" : "login");
    if (rest === "logout") { server.logout(); return go("login"); }
    if (rest === "login") return me ? go("dashboard") : write(server.renderLogin(!!query.failed));

    var name = server.routeFor(rest);
    if (!name || server.PAGES.indexOf(name) === -1) return go("dashboard");
    if (!me) return go("login");
    if (server.isAdminOnly(name) && ADMIN_TYPES.indexOf(me.user_type_id) === -1) return go("dashboard");

    try {
      write(server.renderPage(name, query));
    } catch (err) {
      console.error(err);
      write('<pre style="padding:2em;white-space:pre-wrap">The demo could not render this page.\n\n' +
        String(err && err.stack || err).replace(/</g, "&lt;") + "</pre>");
    }
  };
})((window.KKK = window.KKK || {}));
