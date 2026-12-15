/* Runs the Coursebank pages without a server: sample course data, working forms and a demo badge. */
(function ($) {
  "use strict";

  var IMG = "./images/course-placeholder";
  // [key, title, topic, colour, photo, tabs]
  var COURSES = [
    ["c1", "Using HTML and CSS to design website", "Information Technology", "#387aa6", "", "most-popular free"],
    ["c2", "Project Management Fundamentals", "Business", "#d94cdc", "-2", "most-popular trending"],
    ["c3", "Communication Enhancement Course", "Communication", "#e39600", "-3", "most-popular free trending"],
    ["c4", "Digital Marketing Essentials", "Marketing", "#e36d00", "", "trending"],
    ["c5", "Agile Teams in Practice", "Information Technology", "#387aa6", "-2", "free"],
    ["c6", "Public Speaking for Beginners", "Communication", "#e39600", "-3", "latest"],
  ];

  // The home page asks three addresses for its courses. Answer them here instead.
  $.ajax = function (options) {
    var tab = /^demo:courses\/(.+)$/.exec(options.url);
    var data = { results: [] };
    if (options.url === "demo:courses") {
      data.results = COURSES.map(function (c) {
        return { canonical_course_run_key: c[0], title: c[1], topics: [c[2]], color: c[3], card_image_url: IMG + c[4] + ".webp" };
      });
    } else if (tab) {
      data = COURSES.filter(function (c) { return tab[1] === "latest" || c[5].split(" ").indexOf(tab[1]) > -1; })
        .map(function (c) { return { course_id: c[0] }; });
    }
    setTimeout(function () { options.success(data); }, 0);
  };

  $(function () {
    var badge = document.createElement("div");
    badge.className = "cb-demo-badge";
    badge.innerHTML = "Demo · sample data" + (window.self !== window.top ? "" : ' · <a href="/">Back to portfolio</a>');
    document.body.appendChild(badge);

    $(document).on("click", 'a[href="#"]', function (e) { e.preventDefault(); });

    $(".demo-subscribe").on("click", function (e) {
      e.preventDefault();
      $(this).text("Demo only, nothing was sent");
    });

    // The forms check their fields first, then move on. Nothing is sent.
    $("#loginForm").on("submit", function (e) { e.preventDefault(); location.href = "./activity-page.html"; });
    $("#signupForm").on("submit", function (e) { e.preventDefault(); location.href = "./login.html"; });
    $("#forgotPasswordForm").on("submit", function (e) {
      e.preventDefault();
      $("#forgotPassSent b").text($(this).find("input").val());
      bootstrap.Modal.getOrCreateInstance(document.getElementById("forgotPassSent")).show();
    });
  });
})(jQuery);
