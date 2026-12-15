/* Static demo layer for the restaurant POS and inventory system.
 * Loaded right after jQuery. Every "<Controller>/transaction/<action>" and "Templates/layout/<doc>"
 * request is answered in the browser from made-up data (data.js). A finished sale is kept in
 * sessionStorage, so it shows up in the journal and takes its ingredients out of stock until the
 * tab is closed. Every other write gets a "not saved" reply. Nothing leaves the page. */
(function ($) {
  var DEMO_USER = 1;
  var STORE = "webpos-demo-sales";
  var COMPANY = { name: "Sample Street Grill", address: "123 Rizal Ave., Sample City", phone: "(000) 000-0000" };
  var DAY = 86400000;

  // ---------------------------------------------------------------- dates
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function ymd(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function mdy(s) { return s.slice(5, 7) + "/" + s.slice(8, 10) + "/" + s.slice(0, 4); }
  function now() {
    var d = new Date();
    return ymd(d) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  }

  // The sample data ends on seedDay. Move every date so it ends today instead.
  var RAW = window.POS_DEMO_DATA;
  var DATA = (function () {
    var seed = RAW.seedDay.split("-");
    var today = new Date();
    var shift = Math.round(
      (Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - Date.UTC(+seed[0], seed[1] - 1, +seed[2])) / DAY
    );
    function moved(y, m, d) {
      var t = new Date(Date.UTC(+y, m - 1, +d) + shift * DAY);
      return [t.getUTCFullYear(), pad(t.getUTCMonth() + 1), pad(t.getUTCDate())];
    }
    return JSON.parse(
      JSON.stringify(RAW)
        .replace(/\b(20\d\d)-(\d\d)-(\d\d)/g, function (_, y, m, d) { return moved(y, m, d).join("-"); })
        .replace(/\b(\d\d)\/(\d\d)\/(20\d\d)\b/g, function (_, m, d, y) {
          var t = moved(y, m, d);
          return t[1] + "/" + t[2] + "/" + t[0];
        })
    );
  })();

  // ---------------------------------------------------------------- sales
  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
  function num(v) { return parseFloat(String(v == null ? 0 : v).replace(/,/g, "")) || 0; }
  function money(n) { return num(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function esc(s) { return $("<i>").text(s == null ? "" : s).html(); }

  var prices = {};
  DATA.lists.products.forEach(function (p) { prices[p.product_id] = num(p.sale_cost); });

  // Sample sales store [product id, qty]; give them the same shape as a sale made in the demo.
  var seeded = DATA.sales.map(function (s) {
    var net = round2(s.total / 1.12);
    return {
      id: s.id, receipt: s.receipt, at: s.at, user: s.user, ended: s.ended, discount: 0, net: net,
      tax: round2(s.total - net), total: s.total,
      items: s.items.map(function (i) { return { pid: i[0], qty: i[1], price: prices[i[0]], total: prices[i[0]] * i[1] }; })
    };
  });
  function mine() {
    try { return JSON.parse(sessionStorage.getItem(STORE)) || []; } catch (e) { return []; }
  }
  function keep(list) {
    try { sessionStorage.setItem(STORE, JSON.stringify(list)); } catch (e) { /* storage blocked: the sale lasts for this page */ }
  }
  var own = mine();
  function sales() { return seeded.concat(own); }

  function createSale(p) {
    var id = seeded.length + own.length + 1;
    var ids = p["product_id[]"] || [];
    var sale = {
      id: id, receipt: "T1-" + ("0000" + id).slice(-5), at: now(), user: DEMO_USER, ended: false,
      discount: num(p.summary_discount), net: num(p.summary_before_tax), tax: num(p.summary_tax_amount),
      total: num(p.summary_after_tax), tendered: num(p.tendered), change: num(p.change),
      items: ids.map(function (pid, i) {
        return { pid: num(pid), qty: num(p["pos_qty[]"][i]), price: num(p["pos_price[]"][i]), total: num(p["pos_line_total_price[]"][i]) };
      })
    };
    own.push(sale);
    keep(own);
    return { pos_payment_id: id, title: "Success!", stat: "success", msg: "Invoice successfully created." };
  }

  // ---------------------------------------------------------------- stock, worked out from movements
  function movements() {
    var list = DATA.moves.map(function (m) {
      return { kind: m[0], ref: m[1], at: m[2], ing: m[3], qin: m[4], qout: m[5] };
    });
    sales().forEach(function (s) {
      var used = {};
      s.items.forEach(function (i) {
        var recipe = DATA.recipes[i.pid] || {};
        Object.keys(recipe).forEach(function (ing) { used[ing] = (used[ing] || 0) + recipe[ing] * i.qty; });
      });
      Object.keys(used).forEach(function (ing) {
        list.push({ kind: "sale", ref: s.receipt, at: s.at, ing: +ing, qin: 0, qout: used[ing] });
      });
    });
    return list.sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; });
  }
  function sum(list, kind, side) {
    return list.reduce(function (t, m) { return t + (!kind || m.kind === kind ? m[side] : 0); }, 0);
  }
  function fixed(n) { return round2(n).toFixed(2); }
  function forIngredient(list, id) { return list.filter(function (m) { return m.ing === +id; }); }

  function onHand() {
    var all = movements();
    return DATA.lists.onhand.map(function (row) {
      var list = forIngredient(all, row.ingredient_id);
      var tin = sum(list, null, "qin"), tout = sum(list, null, "qout");
      return $.extend({}, row, { total_in: fixed(tin), total_out: fixed(tout), stock_onhand: fixed(tin - tout) });
    });
  }
  function stockCard(id) {
    var balance = 0;
    return forIngredient(movements(), id).map(function (m) {
      balance += m.qin - m.qout;
      return {
        refnumber: m.ref, date_transact: mdy(m.at), ingredient_desc: DATA.ingredients[id],
        instock: fixed(m.qin), outstock: fixed(m.qout), balance: fixed(balance)
      };
    });
  }
  function rawMaterial(date) {
    var all = movements();
    return DATA.lists.onhand.map(function (row) {
      var list = forIngredient(all, row.ingredient_id);
      var before = list.filter(function (m) { return m.at.slice(0, 10) < date; });
      var after = list.filter(function (m) { return m.at.slice(0, 10) >= date; });
      return {
        ingredient_desc: row.ingredient_desc, ingredient_code: row.ingredient_code,
        prev_stock_onhand: fixed(sum(before, null, "qin") - sum(before, null, "qout")),
        delivery: fixed(sum(after, "delivery", "qin")), issued: fixed(sum(after, "issuance", "qout")),
        possales: fixed(sum(after, "sale", "qout")), add_adjust: fixed(sum(after, "adjust_in", "qin")),
        deducted_adjust: fixed(sum(after, "adjust_out", "qout")),
        stock_onhand: fixed(sum(list, null, "qin") - sum(list, null, "qout"))
      };
    });
  }

  // ---------------------------------------------------------------- printable documents
  function cell(tag, v, align, extra) {
    return "<" + tag + ' style="border-bottom:' + (tag === "th" ? 2 : 1) + "px solid gray;padding:6px;text-align:" + (align || "left") + '"' +
      (extra || "") + ">" + v + "</" + tag + ">";
  }
  function table(cols, rows, footer) {
    var body = rows.map(function (r) {
      return "<tr>" + r.map(function (v, i) { return cell("td", esc(v), cols[i][1]); }).join("") + "</tr>" + (r.after || "");
    }).join("");
    return '<table width="95%" align="center" style="border-collapse:collapse;font-size:11px"><thead><tr>' +
      cols.map(function (c) { return cell("th", c[0], c[1]); }).join("") + "</tr></thead><tbody>" +
      (body || '<tr><td colspan="' + cols.length + '" style="text-align:center;padding:20px">No Data</td></tr>') +
      "</tbody>" + (footer ? "<tfoot>" + footer + "</tfoot>" : "") + "</table>";
  }
  /** Summary rows: `blank` empty columns, a label over `wide` columns, then the amount. */
  function totals(s, blank, wide) {
    var rows = [["Discount :", s.discount], ["Total before Tax :", s.net], ["Tax Amount :", s.tax], ["<b>Total after Tax :</b>", s.total]];
    if (s.tendered != null) rows.push(["Tendered :", s.tendered], ["Change :", s.change]);
    return rows.map(function (t) {
      return '<tr><td colspan="' + blank + '"></td>' + cell("td", t[0], "left", ' colspan="' + wide + '"') + cell("td", money(t[1]), "right") + "</tr>";
    }).join("");
  }
  function head(left, right) {
    return '<table width="95%" align="center" cellpadding="5" style="font-size:11px"><tr><td width="50%" valign="top">' + left +
      '</td><td width="50%" align="right" valign="top">' + right + "</td></tr></table>";
  }
  var company = "Company :<br><b>" + COMPANY.name + "</b><br><b>" + COMPANY.address + "</b><br>P: " + COMPANY.phone;
  function cashier(id) { return DATA.cashiers[id] || ""; }

  function receipt(s) {
    return head(
      '<h4 style="margin:0">Purchase Invoice No.</h4><h4 style="margin:0 0 6px">' + s.receipt + "</h4><b>Cashier Name : " + esc(cashier(s.user)) + "</b>",
      company + "<br><b>Transaction Date : </b>" + mdy(s.at) + s.at.slice(10, 16)
    ) + table([["Item"], ["Qty", "right"], ["Price", "right"], ["Total", "right"]], s.items.map(function (i) {
      return [DATA.products[i.pid], money(i.qty), money(i.price), money(i.total)];
    }), totals(s, 1, 2));
  }
  function reading(title, list, left) {
    var rows = [], grand = 0;
    list.forEach(function (s) {
      grand += s.total;
      s.items.forEach(function (i, n) {
        var r = [n ? "" : s.receipt, n ? "" : cashier(s.user), n ? "" : s.at.slice(0, 10), DATA.products[i.pid], money(i.qty), money(i.price), money(i.total)];
        if (n === s.items.length - 1) r.after = totals({ discount: s.discount, net: s.net, tax: s.tax, total: s.total }, 4, 2);
        rows.push(r);
      });
    });
    return head('<b style="font-size:15pt">' + title + "</b><br>" + (left ? left + "<br>" : "") + list.length + (list.length === 1 ? " sale, <b>" : " sales, <b>") + money(grand) + "</b> total",
      company + "<br><b>Date : " + mdy(now()) + now().slice(10) + "</b>") +
      table([["Transaction #"], ["Cashier Name"], ["Date"], ["Item"], ["Qty", "right"], ["Price", "right"], ["Total", "right"]], rows);
  }

  var DOCS = {
    pospr: function (id) {
      var s = sales().filter(function (x) { return x.id === +id; })[0];
      return s && { title: "Receipt " + s.receipt, html: receipt(s) };
    },
    endbatch: function () {
      var open = own.filter(function (s) { return !s.ended; });
      var html = reading("END OF BATCH", open, esc(cashier(DEMO_USER)));
      own.forEach(function (s) { s.ended = true; });
      keep(own);
      return { title: "End of batch", html: html };
    },
    xreading: function (user) {
      var list = sales().filter(function (s) { return s.ended && s.user === +user; });
      return { title: "X-Reading", html: reading("XREADING", list, esc(cashier(user))) };
    },
    zreading: function () {
      return { title: "Z-Reading", html: reading("ZREADING", sales().filter(function (s) { return s.ended; })) };
    },
    stockcard: function (id) {
      var rows = stockCard(id).map(function (r) { return [r.refnumber, r.date_transact, r.instock, r.outstock, r.balance]; });
      return {
        title: "Stock card",
        html: head("<h4>Ingredient Name</h4><h4>" + esc(DATA.ingredients[id] || "No Data") + "</h4>", "<b>Date : </b>" + mdy(now())) +
          table([["Ref #"], ["Date"], ["IN", "center"], ["OUT", "center"], ["Total", "center"]], rows)
      };
    },
    rawmaterial: function (date) {
      var cols = ["Previous Balance", "Received", "Issued", "POS Sales", "Adjustment In", "Adjustment Out", "Balance"];
      var rows = rawMaterial(date).map(function (r) {
        return [r.ingredient_code, r.ingredient_desc, r.prev_stock_onhand, r.delivery, r.issued, r.possales, r.add_adjust, r.deducted_adjust, r.stock_onhand];
      });
      return {
        title: "Raw material inventory",
        html: head("<h4>Raw Material Inventory</h4><h4>From " + esc(date) + "</h4>", "<b>Date : </b>" + mdy(now())) +
          table([["Code"], ["Ingredient"]].concat(cols.map(function (c) { return [c, "center"]; })), rows)
      };
    }
  };
  // Delivery, issuance and adjustment documents were recorded from the app.
  $.each({ dr: "Delivery receipt", issuance: "Issuance slip", adjustment: "Stock adjustment" }, function (kind, title) {
    DOCS[kind] = function (id) {
      var html = DATA.docs[kind + "/" + id];
      return html && { title: title, html: html };
    };
  });
  function documentFor(url) {
    var m = /Templates\/layout\/([a-z]+)\/?([^\/?#]*)/.exec(url || "");
    return m && DOCS[m[1]] ? DOCS[m[1]](decodeURIComponent(m[2])) : null;
  }

  // The app opens documents in a new window and prints them. Show them over the page instead.
  function showDocument(doc) {
    $(".pos-doc").remove();
    var frame = $("<iframe>", { title: doc.title }).attr("srcdoc",
      '<!doctype html><body style="font-family:Arial,sans-serif;margin:18px 4px;color:#111">' + doc.html + "</body>");
    var box = $('<div class="pos-doc" role="dialog" aria-modal="true">').attr("aria-label", doc.title);
    function shut() { box.remove(); $(document).off("keydown.posdoc"); }
    var close = $('<button type="button" class="pos-doc-close">Close</button>').on("click", shut);
    var print = $('<button type="button" class="pos-doc-print">Print</button>').on("click", function () {
      frame[0].contentWindow.focus();
      frame[0].contentWindow.print();
    });
    box.on("click", function (e) { if (e.target === this) shut(); });
    $(document).on("keydown.posdoc", function (e) { if (e.keyCode === 27) shut(); });
    box.append($('<div class="pos-doc-sheet">').append(
      $('<div class="pos-doc-bar">').append($("<strong>").text(doc.title), print, close), frame
    ));
    $("body").append(box);
    close.trigger("focus");
  }
  var nativeOpen = window.open;
  window.open = function (url) {
    if (!/Templates\/layout\//.test(url || "")) return nativeOpen.apply(window, arguments);
    var doc = documentFor(url);
    if (doc) showDocument(doc);
    return null;
  };
  $(document).on("click", 'a[href*="Templates/layout/"]', function (e) {
    e.preventDefault();
    window.open(this.getAttribute("href"));
  });

  // ---------------------------------------------------------------- requests
  function parseParams(data) {
    var out = {};
    if (!data) return out;
    if (typeof data !== "string") data = $.param(data);
    data.split("&").forEach(function (pair) {
      var i = pair.indexOf("=");
      if (i < 0) return;
      var k = decodeURIComponent(pair.slice(0, i).replace(/\+/g, " "));
      var v = decodeURIComponent(pair.slice(i + 1).replace(/\+/g, " "));
      if (/\[\]$/.test(k)) (out[k] = out[k] || []).push(v);
      else out[k] = v;
    });
    return out;
  }

  function transactions() {
    return sales().map(function (s) {
      return {
        pos_payment_id: s.id, pos_invoice_id: s.id, receipt_no: s.receipt, cashiername: cashier(s.user),
        transaction_date: s.at, total_after_tax: fixed(s.total)
      };
    }).reverse(); // newest first
  }

  /** The JSON the server would send, or null for a write the demo doesn't keep. */
  function answer(url, params) {
    var m = /([A-Za-z_0-9]+)\/transaction\/([a-z_]+)\/?(\d*)/.exec(url);
    var ctrl = m[1].toLowerCase(), action = m[2];
    if (ctrl === "login") return { title: "Welcome", stat: "success", msg: "Signed in to the demo." };
    if (ctrl === "purchases" && action === "create") return createSale(params);
    if (ctrl === "purchases" && action === "list") return { data: transactions() };
    if (action === "listonhand") return { data: onHand() };
    if (action === "stockcard") return { data: params.ingredient_id ? stockCard(params.ingredient_id) : [] };
    if (action === "rawmaterial") return { data: params.date ? rawMaterial(params.date) : [] };
    if (action === "list") return { data: DATA.lists[ctrl] || [] };
    if (action === "items") return { data: DATA.items[ctrl + "/" + m[3]] || [] };
    if (action === "count") return (DATA.lists[ctrl] || []).length;
    return null;
  }

  $.ajaxTransport("+*", function (opts) {
    var isDoc = /Templates\/layout\//.test(opts.url || "");
    if (!isDoc && !/\/transaction\//.test(opts.url || "")) return; // real files load normally
    return {
      send: function (_headers, done) {
        setTimeout(function () {
          if (isDoc) {
            var doc = documentFor(opts.url);
            var html = doc ? doc.html : "";
            done(200, "OK", { html: html, text: html }, "Content-Type: text/html");
            return;
          }
          var body = answer(opts.url, parseParams(opts.data));
          if (body !== null) {
            done(200, "OK", { json: body, text: JSON.stringify(body) }, "Content-Type: application/json");
            return;
          }
          if (window.PNotify) {
            window.PNotify.removeAll();
            new window.PNotify({
              title: "Demo mode", type: "info",
              text: "Sales you finish in Point of Sale stay while this tab is open. Other changes are not saved."
            });
          }
          // An error status keeps the page from adding or removing the row.
          done(403, "Demo", { text: "" }, "");
          if ($.unblockUI) $.unblockUI();
        }, 120);
      },
      abort: function () {}
    };
  });
  // Photo uploads go through FormData; answer them like any other write.
  $.ajaxPrefilter(function (opts) {
    if (/\/transaction\//.test(opts.url || "") && window.FormData && opts.data instanceof window.FormData) opts.data = "";
  });

  // ---------------------------------------------------------------- pages
  window.wallpost = 0; // the dashboard chat compares new posts against this counter
  window.POS_DEMO = {
    salesByDay: function () {
      var byDay = {};
      sales().forEach(function (s) { var d = s.at.slice(0, 10); byDay[d] = (byDay[d] || 0) + s.total; });
      return Object.keys(byDay).sort().map(function (d) { return { y: d.slice(5).replace("-", "/"), item1: round2(byDay[d]) }; });
    }
  };

  $(function () {
    $("body").append($('<div class="pos-demo-badge">').html(
      "Demo · sample data" + (window.self !== window.top ? "" : ' · <a href="/">Back to portfolio</a>')
    ));

    var page = location.pathname.split("/").pop() || "index.html";
    var link = $('.sidebar-menu a[href="' + page + '"]').first();
    if (link.length) {
      $(".sidebar-menu li.active").removeClass("active");
      link.parents(".sidebar-menu li").addClass("active");
    }

    // Dashboard: the cards had placeholder numbers; show the sample sales.
    var tiles = $(".small-box");
    if (tiles.length >= 4) {
      var today = ymd(new Date());
      var all = sales();
      var total = function (list) { return "₱" + money(list.reduce(function (t, s) { return t + s.total; }, 0)).slice(0, -3); };
      var low = onHand().filter(function (r) { return +r.stock_onhand < +r.total_in * 0.35; }).length;
      [
        [total(all.filter(function (s) { return s.at.slice(0, 10) === today; })), "Sales today"],
        [total(all), "Sales, last two weeks"],
        [low, "Ingredients running low"],
        [all.length, "Receipts issued"]
      ].forEach(function (t, i) {
        tiles.eq(i).find("h3").text(t[0]);
        tiles.eq(i).find(".inner p").text(t[1]);
      });
      $("#map").closest(".box").remove();
      if ($.fn.datepicker) $("#calendar").datepicker();
    }
  });

  // After the page's own scripts: open the reports on something instead of an empty table.
  $(window).on("load", function () {
    if ($("#cbo_ingredient").length) $("#cbo_ingredient").val("1").trigger("change");
    if ($("#dateperiod").length) $("#dateperiod").datepicker("setDate", ymd(new Date()).slice(0, 8) + "01");
  });
})(window.jQuery);
