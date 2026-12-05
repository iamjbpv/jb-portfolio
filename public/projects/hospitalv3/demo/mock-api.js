/* Static demo layer for the Hospital Management System.
 * Loaded right after jQuery. Every "<Controller>/transaction/<action>" request is
 * answered in the browser: reads come from recorded sample data (fixtures.js),
 * writes get a "demo, not saved" reply. Nothing leaves the page. */
(function ($) {
  var FIX = window.HMS_FIXTURES || {};
  var ID_KEYS = ["patient_billing_id", "patient_prescription_id", "ref_patient_id"];
  var READS = /^(list|getitems|count)$/;

  function parseParams(data) {
    var out = {};
    if (!data) return out;
    if (typeof data !== "string") data = $.param(data);
    data.split("&").forEach(function (pair) {
      if (!pair) return;
      var i = pair.indexOf("=");
      var k = decodeURIComponent((i < 0 ? pair : pair.slice(0, i)).replace(/\+/g, " "));
      var v = i < 0 ? "" : decodeURIComponent(pair.slice(i + 1).replace(/\+/g, " "));
      out[k] = v;
    });
    return out;
  }

  function route(url) {
    var m = /([A-Za-z_]+)\/transaction\/([a-z_]+)/.exec(url || "");
    return m ? { ctrl: m[1].toLowerCase(), action: m[2] } : null;
  }

  function fixtureKey(r, params) {
    var base = r.ctrl + "/" + r.action;
    for (var i = 0; i < ID_KEYS.length; i++) {
      var v = params[ID_KEYS[i]];
      if (v) return base + "?" + ID_KEYS[i] + "=" + v;
    }
    return base;
  }

  function answer(r, params) {
    if (r.ctrl === "login") {
      if (r.action === "validate")
        return { title: "Welcome", stat: "success", msg: "Signed in to the demo." };
      return { stat: "success" };
    }
    if (READS.test(r.action)) {
      var key = fixtureKey(r, params);
      if (key in FIX) return FIX[key];
      if (r.ctrl + "/" + r.action in FIX) return FIX[r.ctrl + "/" + r.action];
      return { data: [] };
    }
    return {
      title: "Demo mode",
      stat: "info",
      msg: "This is a read-only demo with sample data, so changes are not saved."
    };
  }

  $.ajaxTransport("+*", function (opts) {
    var r = route(opts.url);
    if (!r) return; // let real files (scripts, images) load normally
    return {
      send: function (_headers, done) {
        var params = parseParams(opts.data);
        var body = answer(r, params);
        setTimeout(function () {
          done(200, "OK", { json: body, text: JSON.stringify(body) }, "Content-Type: application/json");
        }, 120);
      },
      abort: function () {}
    };
  });

  // File uploads go through FormData; answer them the same way.
  $.ajaxPrefilter(function (opts) {
    if (route(opts.url) && opts.data instanceof window.FormData) opts.data = "";
  });

  $(function () {
    var embedded = window.self !== window.top;
    var badge = $(
      '<div class="hms-demo-badge">UI demo · sample data' +
        (embedded ? "" : ' · <a href="/">Back to portfolio</a>') +
        "</div>"
    );
    $("body").append(badge);

    // Login page: prefill the demo account.
    var u = $('input[name="user_name"], input[name="user_name1"]');
    if (u.length) {
      u.val("demo");
      $('input[name="user_pword"], input[name="user_pword1"]').val("demo");
    }
  });
})(window.jQuery);
