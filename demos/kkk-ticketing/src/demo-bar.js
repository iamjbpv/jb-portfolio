/* Demo-only additions: the "viewing as" bar, the forms that used to post to Laravel (login,
 * logout, report export), and a little simulated activity from other users. */
(function (KKK) {
  "use strict";

  var server = KKK.server, db = KKK.db;
  var PENDING = "kkk-demo-pending-v1";
  var SIM_COUNT = "kkk-demo-sim-v1";
  var SESSION = "kkk-demo-session-v1";
  var PERSONAS = [1, 2, 4, 10];
  var PORTFOLIO = KKK.BASE.replace(/\/projects\/kkk-ticketing$/, "") + "/#work";
  var rand = Math.random;
  var pick = function (a) { return a[Math.floor(rand() * a.length)]; };

  // Notification sounds can't autoplay before the visitor has clicked anything; stay quiet then.
  var play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    var p = play.apply(this, arguments);
    if (p && p.catch) p.catch(function () {});
    return p;
  };

  /* ---------------- simulated replies ---------------- */
  var FROM_ASSIGNEE = [
    "Noted, I'm on it. I'll post an update here once it's done.",
    "Checked this morning. Parts are on order, should be fixed within the week.",
    "Thanks for the details. Sending someone over this afternoon.",
    "Received. We'll schedule this on the next maintenance run.",
  ];
  var FROM_CREATOR = [
    "Thank you! Let us know if you need anything from the station.",
    "Okay, noted. We'll keep the area blocked off until then.",
    "Got it, thanks for the quick response.",
    "Appreciated. The night shift has been told as well.",
  ];
  var FROM_ADMIN = [
    "Following this one. Please keep the thread updated.",
    "Noted. Flag it here if it needs a higher priority.",
  ];

  function pending() { try { return JSON.parse(localStorage.getItem(PENDING)) || []; } catch (e) { return []; } }
  function setPending(list) { localStorage.setItem(PENDING, JSON.stringify(list)); }

  function flush(item, live) {
    var list = pending();
    if (!list.some(function (p) { return p.id === item.id; })) return;   // another tab already did it
    setPending(list.filter(function (p) { return p.id !== item.id; }));
    var payload = server.systemReply(item.ticket, item.user, item.msg, live ? null : KKK.stamp(new Date(item.at)));
    if (payload && live) KKK.echo.emit("feedback", "FeedbackSent", payload, true);
  }
  function schedule(item) { setTimeout(function () { flush(item, true); }, Math.max(0, item.at - Date.now())); }

  KKK.sim = {
    // Someone on the other side of the ticket answers a few seconds after you post.
    replyTo: function (ticketId, senderId) {
      var t = db.find("tickets", ticketId), list = pending();
      if (!t || list.some(function (p) { return p.ticket == ticketId; })) return;
      var responder = null, lines = FROM_ADMIN;
      if (senderId == t.user_id && t.assigned_to && t.assigned_to != senderId) { responder = t.assigned_to; lines = FROM_ASSIGNEE; }
      else if (senderId != t.user_id) { responder = t.user_id; lines = FROM_CREATOR; }
      if (!responder || responder == senderId) responder = senderId == 2 ? 1 : 2;
      var item = { id: Date.now() + "-" + ticketId, ticket: +ticketId, user: responder, msg: pick(lines), at: Date.now() + 4500 + rand() * 2500 };
      list.push(item);
      setPending(list);
      schedule(item);
    },
  };

  /* ---------------- simulated new tickets ---------------- */
  var NEW_TICKETS = [
    { subject: "Diesel hose cracked", description: "The diesel hose on pump 4 has a crack near the nozzle and drips after every fill.", priority: 2 },
    { subject: "POS terminal freezing", description: "The cashier POS freezes when printing receipts during peak hours. A restart fixes it for about an hour.", priority: 1 },
    { subject: "Canopy lights out", description: "Two canopy lights above lanes 1 and 2 are out. The forecourt is dark after 6 PM.", priority: 3 },
  ];

  function simulateTicket() {
    var me = server.authUser(), n = +localStorage.getItem(SIM_COUNT) || 0;
    if (!me || n >= NEW_TICKETS.length || (KKK.tour && KKK.tour.active())) return;
    var f = Object.assign({}, NEW_TICKETS[n]), creator;
    var users = db.table("users").filter(function (u) { return !u.deleted_at && u.id !== me.id; });
    var stations = users.filter(function (u) { return u.user_type_id === 4; });
    if (me.user_type_id === 4) {
      var admin = users.find(function (u) { return u.user_type_id === 2; }) || users.find(function (u) { return u.user_type_id === 1; });
      if (!admin) return;
      creator = admin.id; f.branch_id = me.branch_id; f.for = me.full_name;
    } else {
      var st = pick(stations);
      if (!st) return;
      creator = st.id; f.branch_id = st.branch_id;
      if (me.user_type_id === 3) { f.assigned_to = me.id; f.for = me.full_name; }
      else f.for = "Maintenance Team";
    }
    localStorage.setItem(SIM_COUNT, String(n + 1));
    KKK.echo.emit("ticket", "TicketCreated", server.systemTicket(creator, f), true);
  }

  /* ---------------- forms that used to post to Laravel ---------------- */
  var endsWith = function (s, tail) { return s.slice(-tail.length) === tail; };

  document.addEventListener("submit", function (e) {
    var form = e.target, action = form.getAttribute("action") || "";
    if (form.id === "frm_ticket_reports") { e.preventDefault(); exportReport(form); return; }
    if (endsWith(action, "/logout")) {
      e.preventDefault();
      server.logout();
      location.href = KKK.BASE + "/login";
    } else if (endsWith(action, "/login")) {
      e.preventDefault();
      var email = String(form.elements.email.value || "").trim().toLowerCase();
      var u = db.table("users").find(function (x) { return !x.deleted_at && x.email.toLowerCase() === email; });
      if (u && form.elements.password.value) { server.login(u.id); location.href = KKK.BASE + "/dashboard"; }
      else location.href = KKK.BASE + "/login?failed=1";
    }
  }, true);

  /* ---------------- report export (PDF via print, Excel as .xlsx) ---------------- */
  function exportReport(form) {
    var fd = new FormData(form), get = function (k) { return fd.get(k); };
    var conds = ["branch_id", "assigned_to", "status", "priority"].filter(function (k) { return fd.has(k) && get(k) !== "All"; });
    var from = new Date(2018, 10, 30), to = new Date();
    if (get("from_date") && get("to_date")) { from = KKK.parseDate(get("from_date")); to = KKK.parseDate(get("to_date")); }
    var rows = server.reportRows(function (t) {
      return conds.every(function (k) { return String(t[k]) === String(get(k)); });
    }, from, to);
    if (get("export_type") === "excel") downloadXlsx(rows);
    else printPdf(rows);
  }

  function printPdf(rows) {
    var html = KKK.H.view("reports.reports-export", { tickets: rows });
    var frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    document.body.appendChild(frame);
    var d = frame.contentWindow.document;
    d.open();
    d.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>KKK report</title>' +
      "<style>@page{size:A4 landscape;margin:12mm}</style></head><body>" + html + "</body></html>");
    d.close();
    setTimeout(function () {
      frame.contentWindow.focus();
      frame.contentWindow.print();
      setTimeout(function () { frame.remove(); }, 1000);
    }, 200);
  }

  var fmt = function (v) { return v ? KKK.phpDate("M j, Y, g:i A", KKK.parseDate(v)) : "N/A"; };
  var PRIORITY = { 1: "High", 2: "Medium", 3: "Low", 4: "Basic" };
  var STATUS = { 1: "Unassigned", 2: "Pending", 3: "Completed" };

  function downloadXlsx(rows) {
    var table = [["Created By", "Branch Name", "Ticket Name", "Description", "Date Posted", "Due Date", "Completed at", "Assigned To", "Priority", "Status"]];
    rows.forEach(function (t) {
      table.push([t.full_name || "N/A", t.branch_name || "N/A", t.subject, t.description, fmt(t.created_at), fmt(t.due_at),
        fmt(t.completed_at), t.assigned || "N/A", PRIORITY[t.priority] || "", STATUS[t.status] || ""]);
    });
    var blob = new Blob([xlsx(table)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "KKK-" + KKK.phpDate("Y-m-d_h-iA", new Date()) + "-report.xlsx";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  var xml = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
  function col(i) { var s = ""; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; }

  function xlsx(table) {
    var widths = [22, 22, 30, 60, 22, 22, 22, 22, 10, 12];
    var sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>' +
      widths.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join("") +
      "</cols><sheetData>" +
      table.map(function (row, r) {
        return '<row r="' + (r + 1) + '">' + row.map(function (v, c) {
          return '<c r="' + col(c) + (r + 1) + '" t="inlineStr"' + (r ? "" : ' s="1"') + "><is><t>" + xml(v) + "</t></is></c>";
        }).join("") + "</row>";
      }).join("") + "</sheetData></worksheet>";
    var files = {
      "[Content_Types].xml": '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
      "_rels/.rels": '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      "xl/workbook.xml": '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Report" sheetId="1" r:id="rId1"/></sheets></workbook>',
      "xl/_rels/workbook.xml.rels": '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
      "xl/styles.xml": '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
        '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
        '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
        '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>' +
        "</styleSheet>",
      "xl/worksheets/sheet1.xml": sheet,
    };
    return zip(files);
  }

  // Uncompressed ("stored") zip archive.
  var CRC = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(b) { var c = 0xffffffff; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function zip(files) {
    var enc = new TextEncoder(), parts = [], central = [], offset = 0;
    var u16 = function (v) { return [v & 255, (v >>> 8) & 255]; };
    var u32 = function (v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; };
    Object.keys(files).forEach(function (name) {
      var nm = enc.encode(name), data = enc.encode(files[name]), crc = crc32(data);
      var common = [].concat(u16(20), u16(0), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(nm.length), u16(0));
      var local = new Uint8Array([].concat(u32(0x04034b50), common));
      parts.push(local, nm, data);
      central.push(new Uint8Array([].concat(u32(0x02014b50), u16(20), common, u16(0), u16(0), u16(0), u32(0), u32(offset))), nm);
      offset += local.length + nm.length + data.length;
    });
    var size = central.reduce(function (s, p) { return s + p.length; }, 0);
    var end = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(Object.keys(files).length), u16(Object.keys(files).length), u32(size), u32(offset), u16(0)));
    return new Blob(parts.concat(central, [end]));
  }

  /* ---------------- the bar ---------------- */
  var CSS =
    "#kkk-demo-bar{position:fixed;left:12px;bottom:12px;z-index:1040;display:flex;align-items:center;gap:8px;flex-wrap:wrap;" +
    "max-width:calc(100vw - 24px);padding:6px 8px 6px 12px;border-radius:999px;background:rgba(20,24,31,.92);color:#e9edf2;" +
    "font:12px/1.2 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.25);backdrop-filter:blur(6px)}" +
    "#kkk-demo-bar b{color:#ffd166;font-weight:600;letter-spacing:.02em}" +
    "#kkk-demo-bar select{height:24px;padding:0 6px;border:1px solid #3a4250;border-radius:999px;background:#232a35;color:#e9edf2;font:inherit}" +
    "#kkk-demo-bar button,#kkk-demo-bar a{height:24px;padding:0 10px;border:1px solid #3a4250;border-radius:999px;background:transparent;" +
    "color:#e9edf2;font:inherit;display:inline-flex;align-items:center;text-decoration:none;cursor:pointer}" +
    "#kkk-demo-bar button:hover,#kkk-demo-bar a:hover{background:#2c3442;color:#fff}" +
    "#kkk-demo-bar .hint{opacity:.7}" +
    "@media (max-width:600px){#kkk-demo-bar .hint{display:none}}";

  function bar() {
    if (/[?&]capture\b/.test(location.search)) return;
    var me = server.authUser();
    var onLogin = /\/login\/?$/.test(location.pathname);
    var style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);

    var el = document.createElement("div");
    el.id = "kkk-demo-bar";
    var types = {};
    db.table("user_types").forEach(function (t) { types[t.id] = t.name; });
    var options = PERSONAS.map(function (id) { return db.find("users", id); })
      .filter(function (u) { return u && !u.deleted_at; })
      .map(function (u) {
        return '<option value="' + u.id + '"' + (me && me.id === u.id ? " selected" : "") + ">" +
          KKK.H.e(u.full_name) + " (" + KKK.H.e(types[u.user_type_id] || "") + ")</option>";
      }).join("");
    if (me && PERSONAS.indexOf(me.id) === -1) options = '<option value="' + me.id + '" selected>' + KKK.H.e(me.full_name) + "</option>" + options;
    if (!me) options = '<option value="" selected>Choose an account</option>' + options;
    el.innerHTML = "<b>Live demo</b>" +
      '<span class="hint">' + (onLogin ? "Any password works. Or sign in as" : "Viewing as") + "</span>" +
      '<select aria-label="Demo account">' + options + "</select>" +
      (onLogin ? "" : '<button type="button" data-act="tour" title="Follow one ticket through the whole process">Walkthrough</button>') +
      '<button type="button" data-act="reset" title="Restore the original demo data">Reset data</button>' +
      '<a href="' + PORTFOLIO + '" target="_top">Back to portfolio</a>';
    document.body.appendChild(el);

    el.querySelector("select").addEventListener("change", function () {
      if (!this.value) return;
      if (KKK.tour) KKK.tour.stop();
      server.login(this.value);
      location.href = onLogin ? KKK.BASE + "/dashboard" : location.pathname;
    });
    var tourBtn = el.querySelector('[data-act="tour"]');
    if (tourBtn) tourBtn.addEventListener("click", function () { KKK.tour.start(); });
    el.querySelector('[data-act="reset"]').addEventListener("click", function () {
      db.reset();
      if (KKK.tour) KKK.tour.reset();
      [PENDING, SIM_COUNT, SESSION].forEach(function (k) { localStorage.removeItem(k); });
      location.href = KKK.BASE + "/dashboard";
    });
  }

  // Switching account in another tab switches this one too, as a shared session cookie would.
  window.addEventListener("storage", function (e) { if (e.key === SESSION) location.reload(); });

  document.addEventListener("DOMContentLoaded", function () {
    if (!document.getElementById("kkk-demo-bar") && document.body) bar();
    var now = Date.now();
    pending().forEach(function (p) { if (p.at <= now) flush(p, false); else schedule(p); });
    if (server.authUser() && !/\/login\/?$/.test(location.pathname)) setTimeout(simulateTicket, 40000 + rand() * 10000);
  });
})((window.KKK = window.KKK || {}));
