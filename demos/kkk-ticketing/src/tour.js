/* Guided walkthrough: follows one ticket through the real process, switching accounts at each
 * hand-off (station files it, admin assigns it, HQ answers, station closes it, all on record).
 * Each step is completed by doing it in the app, or with "Do it for me". */
(function (KKK) {
  "use strict";

  var server = KKK.server, db = KKK.db;
  var STATE = "kkk-demo-tour-v1";
  var SEEN = "kkk-demo-tour-seen-v1";
  var H = KKK.H;
  var capture = /[?&]capture\b/.test(location.search);

  function load() { try { return JSON.parse(localStorage.getItem(STATE)); } catch (e) { return null; } }
  function save(s) { if (s) localStorage.setItem(STATE, JSON.stringify(s)); else localStorage.removeItem(STATE); }
  var name = function (id) { var u = db.find("users", id); return u ? u.full_name : "the assignee"; };
  var here = function (p) { return location.pathname.replace(/\/+$/, "") === KKK.BASE + "/" + p; };

  // The accounts the story uses, with fallbacks in case the visitor deleted them.
  function person(id, type) {
    var u = db.find("users", id);
    if (u && !u.deleted_at) return u.id;
    u = db.table("users").find(function (x) { return !x.deleted_at && x.user_type_id === type; });
    return u ? u.id : 1;
  }
  var STATION = function () { return person(10, 4); };
  var ADMIN = function () { return person(2, 2); };
  var HQ = function () { return person(4, 3); };

  var STEPS = [
    {
      title: "A station reports a problem",
      as: STATION, page: "tickets", target: "#createticket",
      body: function () { return "You're <b>" + H.e(name(STATION())) + "</b>, personnel at a gas station. Something is broken, so you file a ticket: click <b>NEW TICKET</b>, describe the issue and pick a priority."; },
      done: function (s) { return "Ticket <b>#" + s.ticket + "</b> is filed as <b>UNASSIGNED</b>. Admins at the office get a live notification, and the priority sets the due date (High is 1 day, Basic is 30)."; },
      match: function (n, req, me) { return n === "ticket_store" && me.id === STATION(); },
      auto: function () {
        $("#modal-create-ticket").modal("show");
        var f = $("#ticket-save");
        setTimeout(function () {
          f.find("[name=subject]").val("Pump 2 display blank");
          f.find("[name=for]").val("Maintenance Team");
          f.find("[name=priority]").val("2");
          f.find("[name=description]").val("The price display on pump 2 went blank this morning. The pump still dispenses but customers can't see the amount.");
          setTimeout(function () { f.submit(); }, 900);
        }, 500);
      },
    },
    {
      title: "An admin assigns it",
      as: ADMIN, page: "tickets", open: true, target: "#ticket-assigned_to",
      body: function (s) { return "Now you're <b>" + H.e(name(ADMIN())) + "</b>, an admin. Ticket <b>#" + s.ticket + "</b> is open on the right. Pick who in HQ should handle it under <b>ASSIGNED TO</b>. You can change the priority there too."; },
      done: function (s) { return "Assigned to <b>" + H.e(name(s.assignee)) + "</b>. The status is now <b>PENDING</b> and the due date restarts from the priority. The ticket shows up on the assignee's screen right away."; },
      match: function (n, req, me, s) { return n === "ticket_assign" && req.ticket_id == s.ticket; },
      auto: function () { $("#ticket-assigned_to").val(String(HQ())).trigger("change"); },
    },
    {
      title: "HQ works on it",
      as: function (s) { return s.assignee || HQ(); }, page: "tickets", open: true, target: "#feedback-content",
      body: function (s) { return "You're <b>" + H.e(name(s.assignee)) + "</b>, the assignee. Post an update in the <b>feedback</b> thread at the bottom of the ticket. Messages arrive live for everyone on the ticket, with a sound and a pop-up."; },
      done: function () { return "Sent. Watch the thread: the station answers in a few seconds."; },
      match: function (n, req, me, s) { return n === "ticket_feedback" && req.ticket_id == s.ticket; },
      auto: function () {
        $("#feedback-content").val("Checked it remotely, the display board needs replacing. A technician will swap it this afternoon.");
        setTimeout(function () { $("#feedback-send").click(); }, 600);
      },
    },
    {
      title: "The station confirms and closes it",
      as: STATION, page: "tickets", open: true, target: "#ticket-close-btn",
      body: function () { return "Back as <b>" + H.e(name(STATION())) + "</b>. The display works again, so close the ticket with the red <b>lock</b> button at the top. Only admins and the person who filed a ticket can close it."; },
      done: function (s) { return "Ticket <b>#" + s.ticket + "</b> is <b>COMPLETED</b>. If the problem comes back, the green button reopens it."; },
      match: function (n, req, me, s) { return n === "ticket_close" && req.ticket_id == s.ticket; },
      auto: function () {
        $("#ticket-close-btn").click();
        setTimeout(function () { $("#ticket-close-confirmation").click(); }, 700);
      },
    },
    {
      title: "Everything is on record",
      as: function () { return 1; }, page: "audit", target: ".pagination-section tr:has(td):lt(3)",
      body: function (s) { return "As the Boss, you can see every step in the <b>audit trail</b>: who created, assigned and closed ticket <b>#" + s.ticket + "</b>, and when. The dashboard and reports count it too, and reports export to PDF or Excel."; },
      final: true,
    },
  ];

  /* ---------------- UI ---------------- */
  var CSS =
    "#kkk-tour{position:fixed;left:12px;bottom:56px;z-index:1041;width:340px;max-width:calc(100vw - 24px);padding:14px 16px;border-radius:14px;" +
    "background:rgba(20,24,31,.96);color:#e9edf2;font:13px/1.45 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.3)}" +
    "#kkk-tour .k-top{display:flex;justify-content:space-between;align-items:center;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#ffd166;margin-bottom:6px}" +
    "#kkk-tour .k-x{background:none;border:0;color:#9aa4b2;font-size:18px;line-height:1;cursor:pointer;padding:0 2px}" +
    "#kkk-tour h4{margin:0 0 6px;font-size:15px;font-weight:600;color:#fff}" +
    "#kkk-tour p{margin:0 0 10px}#kkk-tour b{color:#fff}" +
    "#kkk-tour .k-ok{margin:0 0 10px;padding:8px 10px;border-radius:8px;background:rgba(0,166,90,.18);border:1px solid rgba(0,166,90,.5)}" +
    "#kkk-tour .k-dots{display:flex;gap:4px;margin-bottom:10px}#kkk-tour .k-dots i{flex:1;height:3px;border-radius:2px;background:#3a4250}" +
    "#kkk-tour .k-dots i.on{background:#ffd166}" +
    "#kkk-tour .k-btns{display:flex;gap:8px;justify-content:flex-end}" +
    "#kkk-tour button.k-b{height:30px;padding:0 12px;border-radius:999px;border:1px solid #3a4250;background:transparent;color:#e9edf2;font:inherit;cursor:pointer}" +
    "#kkk-tour button.k-b:hover{background:#2c3442}" +
    "#kkk-tour button.k-primary{background:#00a65a;border-color:#00a65a;color:#fff;font-weight:600}#kkk-tour button.k-primary:hover{background:#008d4c}" +
    "#kkk-tour button.k-b:disabled{opacity:.45;cursor:default}" +
    ".kkk-tour-target{outline:3px solid #ffd166 !important;outline-offset:3px;border-radius:4px;animation:kkkPulse 1.6s ease-in-out infinite}" +
    "tr.kkk-tour-target{outline:none !important;animation:none}tr.kkk-tour-target td{background:rgba(255,209,102,.3) !important}" +
    "@keyframes kkkPulse{0%,100%{outline-color:#ffd166}50%{outline-color:rgba(255,209,102,.25)}}";

  var box = null;
  function ensureBox() {
    if (box) return box;
    var st = document.createElement("style");
    st.textContent = CSS;
    document.head.appendChild(st);
    box = document.createElement("div");
    box.id = "kkk-tour";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Ticket walkthrough");
    document.body.appendChild(box);
    place();
    window.addEventListener("resize", place);
    return box;
  }
  // Sit just above the demo bar, which wraps to more lines on narrow screens.
  function place() {
    var bar = document.getElementById("kkk-demo-bar");
    if (box) box.style.bottom = (bar ? bar.offsetHeight + 20 : 12) + "px";
  }
  function closeBox() { if (box) { box.remove(); box = null; } clearTarget(); }
  function clearTarget() { $(".kkk-tour-target").removeClass("kkk-tour-target"); }
  function mark(sel) {
    clearTarget();
    var el = sel && $(sel);
    if (el && el.length) {
      el.addClass("kkk-tour-target");
      if (el[0].scrollIntoView) el[0].scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }

  function intro() {
    var b = ensureBox();
    b.innerHTML = '<div class="k-top"><span>Walkthrough</span><button class="k-x" aria-label="Close">&times;</button></div>' +
      "<h4>See how a ticket moves</h4>" +
      "<p>Follow one ticket from the gas station that reports a problem, to the admin who assigns it, to the HQ team that fixes it. Five short steps; the demo switches accounts for you.</p>" +
      '<div class="k-btns"><button class="k-b" data-k="skip">Explore on my own</button><button class="k-b k-primary" data-k="start">Start walkthrough</button></div>';
    b.querySelector(".k-x").onclick = b.querySelector('[data-k="skip"]').onclick = function () { localStorage.setItem(SEEN, "1"); closeBox(); };
    b.querySelector('[data-k="start"]').onclick = function () { localStorage.setItem(SEEN, "1"); start(); };
  }

  function render(s) {
    var step = STEPS[s.step], b = ensureBox();
    var dots = STEPS.map(function (_, i) { return "<i" + (i <= s.step ? ' class="on"' : "") + "></i>"; }).join("");
    b.innerHTML = '<div class="k-top"><span>Step ' + (s.step + 1) + " of " + STEPS.length + '</span><button class="k-x" aria-label="End walkthrough" title="End walkthrough">&times;</button></div>' +
      '<div class="k-dots">' + dots + "</div>" +
      "<h4>" + step.title + "</h4>" +
      "<p>" + step.body(s) + "</p>" +
      (s.done && step.done ? '<div class="k-ok">' + step.done(s) + "</div>" : "") +
      '<div class="k-btns">' +
      (step.final ? '<button class="k-b k-primary" data-k="finish">Finish</button>'
        : (!s.done && step.auto ? '<button class="k-b" data-k="auto">Do it for me</button>' : "") +
          '<button class="k-b k-primary" data-k="next"' + (s.done ? "" : " disabled") + ">Next step</button>") +
      "</div>";
    b.querySelector(".k-x").onclick = function () { save(null); closeBox(); };
    var auto = b.querySelector('[data-k="auto"]');
    if (auto) auto.onclick = function () { auto.disabled = true; step.auto(s); };
    var next = b.querySelector('[data-k="next"]');
    if (next) next.onclick = function () { go(s.step + 1, s); };
    var fin = b.querySelector('[data-k="finish"]');
    if (fin) fin.onclick = function () { save(null); closeBox(); };
    place();
    if (s.done) { clearTarget(); mark(step.final ? null : '#kkk-tour [data-k="next"]'); } else mark(step.target);
  }

  // Move to a step: sign in as that step's person and open its page (and ticket).
  function go(i, s) {
    s.step = i; s.done = false;
    save(s);
    var step = STEPS[i];
    var who = step.as(s), me = server.authUser();
    if (!me || me.id !== who) server.login(who);
    if (me && me.id === who && here(step.page)) { show(); return; }
    location.href = KKK.BASE + "/" + step.page;
  }

  function start() { go(0, { step: 0 }); }

  function show() {
    var s = load();
    if (!s || !STEPS[s.step]) return;
    var step = STEPS[s.step], me = server.authUser();
    if (!me || me.id !== step.as(s) || !here(step.page)) { go(s.step, s); return; }
    if (step.open && s.ticket && typeof window.readTicket === "function") {
      window.readTicket(s.ticket);
      setTimeout(function () { render(load() || s); }, 700);
    }
    render(s);
  }

  KKK.onAction = function (n, req, out, me) {
    var s = load();
    if (!s || s.done) return;
    var step = STEPS[s.step];
    if (!step.match || !step.match(n, req, me, s)) return;
    if (n === "ticket_store") {
      s.ticket = db.table("tickets").filter(function (t) { return t.user_id === me.id; })
        .reduce(function (m, t) { return Math.max(m, t.id); }, 0);
    }
    if (n === "ticket_assign") s.assignee = +req.assigned_to;
    s.done = true;
    save(s);
    setTimeout(function () { render(s); }, 400);
  };

  KKK.tour = {
    active: function () { return !!load(); },
    start: start,
    stop: function () { save(null); },
    reset: function () { save(null); localStorage.removeItem(SEEN); },
  };

  document.addEventListener("DOMContentLoaded", function () {
    if (capture && !/[?&]tour\b/.test(location.search)) return;
    if (!server.authUser() && !load()) return;
    if (load()) show();
    else if (!localStorage.getItem(SEEN) && !/\/login\/?$/.test(location.pathname)) intro();
  });
})((window.KKK = window.KKK || {}));
