/* Static demo layer for the Hospital Management System.
 * Loaded right after jQuery. Every "<Controller>/transaction/<action>" request is
 * answered in the browser: reads come from recorded sample data (fixtures.js),
 * writes get a "demo, not saved" reply. Nothing leaves the page. */
(function ($) {
  var FIX = window.HMS_FIXTURES || {};
  var ID_KEYS = ["patient_billing_id", "patient_prescription_id", "ref_patient_id"];
  var READS = /^(list|getitems|count)$/;

  // The sample database has no date_created on clinical records, but the table shows
  // it (DataTables alerts without it). Use the patient's latest visit date.
  Object.keys(FIX).forEach(function (key) {
    if (key.indexOf("patient_clinical/list?") !== 0) return;
    var visits = (FIX[key.replace("patient_clinical/", "patient_visiting/")] || {}).data || [];
    var latest = visits.map(function (v) { return v.visiting_date || ""; }).sort().pop() || "";
    (FIX[key].data || []).forEach(function (row) {
      if (row.date_created == null) row.date_created = latest;
    });
  });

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

    // Patients page: the record buttons were unlabelled icons in the top bar.
    // Move them under "Patient" in the sidebar with labels. The same <li> nodes
    // are moved, so the app's own click handlers keep working.
    var icons = $(".navbar-custom-menu .navbar-nav > li[class*='patient_']");
    var patientItem = $(".sidebar-menu .right_patientref_view").first();
    if (icons.length && patientItem.length) {
      $(".navbar-custom-menu .dropdown-menu li[class*='patient_']").closest("li.dropdown").remove();
      icons.each(function () {
        var link = $(this).removeClass("hidden-xs").addClass("hms-record").children("a");
        var label = link.attr("title") || link.attr("data-original-title");
        link
          .removeAttr("title data-toggle data-placement data-original-title")
          .attr("href", "javascript:void(0)")
          .append($("<span>").text(" " + label));
      });
      // The app fills every .areafullname with the selected patient's name.
      var heading = $(
        '<li class="hms-records-for">Records for <strong class="areafullname"></strong></li>'
      );
      patientItem.addClass("active").after(heading, icons);
      $(".sidebar-menu > li.active").removeClass("active");
      patientItem.closest(".treeview").addClass("active");
    }

    // Login page: prefill the demo account.
    var u = $('input[name="user_name"], input[name="user_name1"]');
    if (u.length) {
      u.val("demo");
      $('input[name="user_pword"], input[name="user_pword1"]').val("demo");
    }
  });
})(window.jQuery);
