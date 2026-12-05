/* Portfolio demo: the SACA job board without PHP or MySQL.
 *
 * On the live site, job postings lived in a MySQL table managed from a small admin panel
 * (login.php -> job_postings.php, with connection/crud.php doing the inserts, updates and
 * soft deletes), and the careers pages read from the same table. Here the table is kept in
 * localStorage and seeded with fictional postings; the markup matches what the PHP rendered.
 */
(function () {
  "use strict";
  var KEY = "saca-demo-jobs-v1";
  var SESSION = "saca-demo-admin-v1";
  var page = (location.pathname.split("/").pop() || "index.html").replace(/\.html$/, "");

  function day(offset) {
    var d = new Date();
    d.setDate(d.getDate() + offset);
    return d.toISOString().slice(0, 10);
  }

  function seed() {
    return [
      {
        id: 1, title: "Help Desk Technician (Tier 1)", job_location: "Orange, CA",
        work_hours: "Full-time, Mon to Fri, 8am to 5pm", industry: "Information Technology",
        estimated_salary: "$20 to $24 per hour", posting_date: day(-3), expiry_date: day(27),
        description:
          "<p>We're looking for a friendly, patient technician to be the first voice our clients hear when they call for help.</p>" +
          "<h4>What you'll do</h4><ul><li>Answer support calls, emails and chats, and log every request in our ticketing system</li>" +
          "<li>Troubleshoot Windows 10, Office 365, printers and VPN connections</li>" +
          "<li>Reset passwords and manage user accounts in Active Directory</li>" +
          "<li>Escalate network and server issues to the Tier 2 team with clear notes</li></ul>" +
          "<h4>What you'll need</h4><ul><li>1+ year of help desk or desktop support experience</li>" +
          "<li>CompTIA A+ (or working toward it)</li><li>Clear, calm communication on the phone</li></ul>",
      },
      {
        id: 2, title: "Network Engineer", job_location: "Irvine, CA",
        work_hours: "Full-time, on-call rotation", industry: "Managed IT Services",
        estimated_salary: "$85,000 to $100,000 per year", posting_date: day(-6), expiry_date: day(24),
        description:
          "<p>Design, build and look after the networks our clients run their businesses on, from small offices to multi-site companies.</p>" +
          "<h4>What you'll do</h4><ul><li>Configure and maintain firewalls, switches, wireless and site-to-site VPNs</li>" +
          "<li>Plan and carry out network upgrades and office moves</li>" +
          "<li>Monitor performance and respond to alerts from our 24x7 NOC</li>" +
          "<li>Document client networks and keep the documentation current</li></ul>" +
          "<h4>What you'll need</h4><ul><li>3+ years in network administration or engineering</li>" +
          "<li>CCNA or equivalent experience</li><li>Hands-on experience with SonicWall, Fortinet or Meraki</li></ul>",
      },
      {
        id: 3, title: "Systems Administrator (Windows Server and VMware)", job_location: "Los Angeles, CA",
        work_hours: "Full-time, Mon to Fri", industry: "Information Technology",
        estimated_salary: "$75,000 to $90,000 per year", posting_date: day(-10), expiry_date: day(20),
        description:
          "<p>Keep our clients' servers healthy, patched and backed up, and help move their workloads to the cloud.</p>" +
          "<h4>What you'll do</h4><ul><li>Administer Windows Server, Active Directory, Group Policy and Exchange</li>" +
          "<li>Manage VMware vSphere hosts and virtual machines</li>" +
          "<li>Run backups and test disaster recovery plans</li>" +
          "<li>Take part in server migrations to hosted desktops and cloud servers</li></ul>" +
          "<h4>What you'll need</h4><ul><li>3+ years administering Windows Server environments</li>" +
          "<li>Experience with VMware or Hyper-V</li><li>MCSA or VCP is a plus</li></ul>",
      },
      {
        id: 4, title: "Field Service Technician", job_location: "Orange County, CA",
        work_hours: "Full-time, travel between client sites", industry: "Managed IT Services",
        estimated_salary: "$22 to $27 per hour plus mileage", posting_date: day(-14), expiry_date: day(16),
        description:
          "<p>Be our hands on site: set up workstations, run cabling, and fix the problems that can't be solved remotely.</p>" +
          "<h4>What you'll do</h4><ul><li>Install and configure desktops, laptops, printers and phones</li>" +
          "<li>Run and test network cabling and patch panels</li>" +
          "<li>Replace failed hardware and handle warranty repairs</li></ul>" +
          "<h4>What you'll need</h4><ul><li>A valid driver's license and reliable vehicle</li>" +
          "<li>1+ year of hardware or field support experience</li><li>Able to lift 50 lbs</li></ul>",
      },
      {
        id: 5, title: "Cloud Support Specialist", job_location: "Orange, CA (hybrid)",
        work_hours: "Full-time, rotating shifts", industry: "Cloud Hosting",
        estimated_salary: "$55,000 to $65,000 per year", posting_date: day(-20), expiry_date: day(10),
        description:
          "<p>Support businesses that run their desktops and applications in our data centers.</p>" +
          "<h4>What you'll do</h4><ul><li>Help users connect to hosted desktops from any device</li>" +
          "<li>Install and update hosted applications such as QuickBooks and Office</li>" +
          "<li>Onboard new clients and migrate their data</li></ul>" +
          "<h4>What you'll need</h4><ul><li>2+ years of IT support experience</li>" +
          "<li>Familiarity with Remote Desktop Services or Citrix</li><li>A knack for explaining technical things simply</li></ul>",
      },
    ];
  }

  function all() {
    try {
      var list = JSON.parse(localStorage.getItem(KEY));
      if (Array.isArray(list)) return list;
    } catch (e) {}
    var fresh = seed();
    store(fresh);
    return fresh;
  }
  function store(list) { localStorage.setItem(KEY, JSON.stringify(list)); }
  // SELECT * FROM job_postings WHERE deleted_at IS NULL
  function live() { return all().filter(function (j) { return !j.deleted_at; }); }
  function find(id) { return live().filter(function (j) { return String(j.id) === String(id); })[0]; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function param(name) {
    var m = new RegExp("[?&]" + name + "(?:=([^&]*))?(?:&|$)").exec(location.search);
    return m ? decodeURIComponent(m[1] || "") : null;
  }
  function ready(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
    else fn();
  }

  window.SacaJobsDemo = {
    reset: function () { localStorage.removeItem(KEY); location.reload(); },
    all: all,
  };

  // ---- active-job-openings: the public list ----
  function renderListing() {
    var row = document.querySelector(".rec_row_1 .row");
    if (!row) return;
    var jobs = live();
    if (!jobs.length) { row.innerHTML = "0 results"; return; }
    row.innerHTML = jobs.map(function (j) {
      return '<div class="col-12 active-job-container">' +
        '<a href="job_details.html?id=' + j.id + '"><h3>' + esc(j.title) + "</h3></a>" +
        '<div class="location"><i class="fa fa-map-marker"></i>&nbsp;' + esc(j.job_location) + "</div>" +
        '<div class="industry"><i class="fa fa-building"></i>&nbsp; Industry: ' + esc(j.industry) + "</div>" +
        '<div class="date-posted"><i class="fa fa-calendar"></i>&nbsp; Date Posted: ' + esc(j.posting_date) + "</div>" +
        "</div><br>";
    }).join("");
  }

  // ---- job_details?id=N ----
  function renderDetails() {
    var box = document.querySelector(".job-detail-container");
    if (!box) return;
    var j = find(param("id"));
    if (!j) {
      box.innerHTML = '<div class="job-detail-header"><h1>This job posting is no longer available.</h1>' +
        '<p><a href="active-job-openings.html">See all job openings</a></p></div>';
      return;
    }
    document.title = j.title + " | SACA Job Opportunities";
    var css = document.createElement("style");
    css.textContent = ".job-detail-content ul{list-style:disc;padding-left:22px;margin:0 0 16px}" +
      ".job-detail-content li{list-style:disc;margin:2px 0}.job-detail-content h4{margin:18px 0 8px;font-weight:bold}";
    document.head.appendChild(css);
    box.innerHTML = '<div class="row"><div class="col-md-12"><div class="job-detail-header">' +
      "<h1>" + esc(j.title) + "</h1>" +
      '<div class="location"><i class="fa fa-map-marker"></i>&nbsp;' + esc(j.job_location) + "</div>" +
      '<div class="other-info" style="padding-top: 3px;">' +
      '<div class="info-container"><i class="fa fa-money"></i>&nbsp; Salary: ' + esc(j.estimated_salary) + "</div>" +
      '<div class="info-container"><i class="fa fa-building"></i>&nbsp; Industry: ' + esc(j.industry) + "</div></div>" +
      '<div class="other-info">' +
      '<div class="info-container"><i class="fa fa-calendar"></i>&nbsp; Date Posted: ' + esc(j.posting_date) + "</div>" +
      '<div class="info-container"><i class="fa fa-calendar"></i>&nbsp; Expiry Date: ' + esc(j.expiry_date) + "</div></div>" +
      "</div></div>" +
      '<div class="col-md-12"><div class="job-detail-content">' +
      '<h3 style="font-weight:bold; padding-bottom: 20px; font-size:20px;color: #333;">Job Description</h3>' +
      // The description is HTML written in the admin panel's WYSIWYG editor, printed as is (as the PHP did).
      j.description +
      "</div></div></div>";
    var pageName = document.querySelector("input[name=page_name]");
    if (pageName) pageName.value = j.title;
  }

  // ---- login: any username and password opens the demo admin panel ----
  function setupLogin() {
    var form = document.querySelector(".modal-login form");
    if (!form) return;
    if (param("logout") !== null) localStorage.removeItem(SESSION);
    var hint = document.createElement("p");
    hint.className = "text-center";
    hint.style.cssText = "margin:4px 0 0;color:#777;font-size:13px";
    hint.textContent = "Demo: type any username and password to open the admin panel.";
    form.appendChild(hint);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      // Same check as login.php's validate(): every field is required.
      var missing = false;
      [].forEach.call(form.querySelectorAll("input[name]"), function (input) {
        var msg = input.parentNode.querySelector(".demo-required");
        if (msg) msg.remove();
        if (!input.value.trim()) {
          missing = true;
          msg = document.createElement("span");
          msg.className = "demo-required";
          msg.style.cssText = "color:#c0392b;font-size:13px";
          msg.textContent = input.name + " is required";
          input.parentNode.appendChild(msg);
        }
      });
      if (missing) return;
      localStorage.setItem(SESSION, "1");
      location.href = "job_postings.html";
    });
  }

  // ---- job_postings: the admin panel ----
  function setupAdmin() {
    var tbody = document.querySelector("#page-content-wrapper table tbody");
    if (!tbody) return;
    var $ = window.jQuery;
    var fields = ["title", "job_location", "work_hours", "industry", "estimated_salary", "posting_date", "expiry_date"];

    function render() {
      var jobs = live();
      tbody.innerHTML = jobs.length ? jobs.map(function (j) {
        return '<tr class="data-parent">' +
          '<td class="data-title"><a href="job_details.html?id=' + j.id + '" target="_blank">' + esc(j.title) + "</a></td>" +
          fields.slice(1).map(function (f) { return '<td class="data-' + f + '">' + esc(j[f]) + "</td>"; }).join("") +
          '<td class="text-center text-nowrap">' +
          '<a href="#/" class="btn btn-primary mr-2 editrow" data-id="' + j.id + '"><i class="fa fa-pen"></i></a>' +
          '<a href="#/" class="btn btn-danger demo-delete" data-id="' + j.id + '"><i class="fa fa-trash"></i></a>' +
          "</td></tr>";
      }).join("") : '<tr><td colspan="8" class="text-center">No results</td></tr>';
    }
    render();

    var form = document.getElementById("FORM");
    var editor = document.querySelector(".Editor-editor");
    var textarea = document.getElementById("form-description");
    function sync() { if (editor && textarea) textarea.value = editor.innerHTML; }
    if (editor) {
      editor.addEventListener("input", sync);
      editor.addEventListener("keyup", sync);
    }
    // The description textarea is hidden behind the editor; copy the editor's HTML in before the browser checks required fields.
    // (The Save button sits in the modal footer, outside the <form> tag but still owned by the form.)
    [].forEach.call(form.elements, function (el) {
      if (el.type === "submit") el.addEventListener("click", sync, true);
    });

    // Edit: fill the modal from the posting (job_postings.php read these back out of the table cells).
    $(document).on("click", ".editrow", function (e) {
      e.preventDefault();
      var j = find($(this).attr("data-id"));
      if (!j) return;
      fields.forEach(function (f) { $("#FORM [name='" + f + "']").val(j[f]); });
      $("#FORM textarea[name='description']").val(j.description);
      $(".Editor-editor").html(j.description);
      $("#FORM").attr("action", "./connection/crud.php?update&id=" + j.id);
      $("#modal-label").text("Edit Job Post");
      $("#myModal").modal("show");
    });

    // Delete: crud.php?delete set deleted_at instead of removing the row.
    $(document).on("click", ".demo-delete", function (e) {
      e.preventDefault();
      var id = $(this).attr("data-id");
      store(all().map(function (j) {
        if (String(j.id) === String(id)) j.deleted_at = new Date().toISOString().slice(0, 19).replace("T", " ");
        return j;
      }));
      render();
    });

    // Save: crud.php?save inserted a row; crud.php?update&id=N updated one; both then went back to the list.
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      sync();
      var action = form.getAttribute("action") || "";
      var m = /update&id=(\d+)/.exec(action);
      var data = {};
      fields.concat("description").forEach(function (f) { data[f] = form.elements[f].value; });
      var list = all();
      if (m) {
        list = list.map(function (j) { return String(j.id) === m[1] ? Object.assign(j, data) : j; });
      } else {
        data.id = list.reduce(function (max, j) { return Math.max(max, j.id); }, 0) + 1;
        list.push(data);
      }
      store(list);
      $("#myModal").modal("hide");
      render();
    });
  }

  ready(function () {
    if (page === "job_postings") {
      // authentication.php: no session, back to the login page.
      if (!localStorage.getItem(SESSION)) { location.replace("login.html"); return; }
      [].forEach.call(document.querySelectorAll('a[href*="logout"]'), function (a) { a.href = "login.html?logout"; });
      setupAdmin();
    } else if (page === "login") {
      setupLogin();
    } else if (page === "active-job-openings") {
      renderListing();
    } else if (page === "job_details") {
      renderDetails();
    }
  });
})();
