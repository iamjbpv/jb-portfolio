/* Made-up market: shops, customers and two months of orders. Built in the browser on first load,
 * with dates counted back from today and a fixed random seed, so everyone starts from the same data. */
(function (GM) {
  "use strict";

  var USER = 'assets/img/user.png';
  var img = function (f) { return "assets/img/" + f; };

  var BRGY = [["Poblacion 1", 15], ["Poblacion 2", 15], ["Abagon", 25], ["Magaspac", 30], ["Matayumtayum", 35], ["Parsolingan", 30],
    ["Plastado", 25], ["Salapungan", 20], ["Santa Lucia", 30], ["Singat", 40], ["Tagumbao", 25]];

  // email, first, last, shop, barangay, mobile, approved. Ids start at 2; 1 is the admin.
  var SELLERS = [
    ["nena@example.com", "Nenita", "Salonga", "Nena's Meat Stall", 1, "0917 555 0111", 1],
    ["rodel@example.com", "Rodel", "Macaraeg", "Rodel's Fresh Fish", 2, "0917 555 0112", 1],
    ["marites@example.com", "Marites", "Dumlao", "Luntian Gulayan", 8, "0917 555 0113", 1],
    ["ben@example.com", "Benjie", "Tolentino", "Benjie's Poultry and Meat", 6, "0917 555 0114", 1],
    ["grace@example.com", "Grace", "Apolonio", "Grace Garden Produce", 9, "0917 555 0115", 0],
  ];
  var CUSTOMERS = [
    ["liza@example.com", "Liza", "Marquez", "12 Rizal St", 1, 1], ["paolo@example.com", "Paolo", "Enriquez", "45 Mabini St", 2, 1],
    ["jenny@example.com", "Jenny", "Lacson", "Purok 3", 3, 1], ["arnel@example.com", "Arnel", "Bugayong", "Purok 1", 5, 1],
    ["tess@example.com", "Teresita", "Padua", "8 Luna St", 8, 1], ["mark@example.com", "Mark", "Sevilla", "Purok 5", 10, 1],
    ["joy@example.com", "Joy", "Cabrera", "27 Bonifacio St", 7, 1], ["dennis@example.com", "Dennis", "Quiambao", "Purok 2", 11, 0],
  ];
  // product type, name, photo
  var CATEGORIES = [
    [1, "Pork", "category/59e1ee367b19d.JPG"], [1, "Beef", "category/59e200315bb5d.JPG"], [1, "Chicken", "products/5a0b090a37ccb.jpg"],
    [2, "Leafy Vegetables", "category/59e200ad2ec32.JPG"], [2, "Fruit Vegetables", "category/59e200d3810b7.JPG"], [2, "Spices", "products/5a0b277a83d2d.jpg"],
    [3, "Fresh Fish", "category/59e20452ebfba.JPG"], [3, "Tuna and Mackerel", "category/59e2005576ed5.JPG"], [3, "Shellfish", "products/5a0b20db93b1e.jpg"],
  ];
  // category, seller, name, description, price per kilo, stock, photos, new arrival
  var PRODUCTS = [
    [1, 2, "Pork Kasim", "Pork shoulder with a little fat. Good for adobo, menudo and giniling.", 220, 48, "products/59e200e65e220.jpg", "products/59e200e9c3ab7.jpg", 1],
    [1, 2, "Pork Ribs", "Meaty ribs, cut to size. Good for sinigang, nilaga or the grill.", 240, 36, "products/59e201c883925.jpg", "products/59e201cb9635b.jpg", 0],
    [1, 2, "Pork Pata", "Front leg, cleaned and sliced. Good for paksiw and crispy pata.", 200, 22, "products/59e2021c96903.jpg", "products/59e2022698490.png", 0],
    [1, 5, "Pork Chop", "Bone-in slices, cut fresh every morning.", 235, 31, "products/5a0b0c138fb0a.jpg", "products/5a0b0c1a1dd39.jpg", 1],
    [1, 5, "Smoked Ham", "Whole smoked ham, sold by the kilo.", 380, 7, "products/59e20182d9963.jpg", "products/59e20186e92c8.jpg", 0],
    [2, 2, "Beef Strips", "Lean beef, trimmed. Good for tapa and bistek.", 340, 18, "products/5a0b0ba863ffb.jpg", "products/5a0b0bad6aa6a.jpg", 0],
    [3, 5, "Chicken Cuts", "Thighs, legs and breast from birds dressed the same day.", 150, 55, "products/5a0b090a37ccb.jpg", "products/5a0b0912ce16e.jpg", 1],
    [4, 4, "Pechay", "Crisp native pechay, tied in bundles.", 60, 34, "products/5a0b224d728c8.jpg", "products/5a0b22530e07c.jpg", 1],
    [4, 4, "Repolyo", "Cabbage heads, about a kilo each.", 70, 42, "products/5a0b250750edd.jpg", "products/5a0b250a59e3b.jpg", 0],
    [4, 4, "Bok Choy", "Small, tender heads. Good for stir-fries and soup.", 80, 16, "products/59e20316dfdb0.jpg", "products/59e2031a6da22.jpg", 0],
    [5, 4, "Ampalaya", "Bitter gourd picked young, less bitter.", 85, 27, "products/5a0b214e93952.jpg", "products/5a0b2152d93c7.jpg", 1],
    [5, 4, "Talong", "Long purple eggplant for tortang talong.", 65, 39, "products/5a0b219a9a4e8.jpg", "products/5a0b21a33d417.jpg", 1],
    [5, 4, "Sitaw", "String beans, long and firm.", 75, 25, "products/5a0b2217e45dd.jpg", "products/5a0b221cc0e02.jpg", 0],
    [5, 4, "Kamatis", "Tomatoes, half ripe so they keep for the week.", 50, 60, "products/5a0b22d8bee18.jpg", "products/5a0b22dbee24b.jpg", 0],
    [5, 4, "Sayote", "Light green chayote for tinola.", 45, 33, "products/5a0b26048e3c3.jpg", "products/5a0b26048e3c3.jpg", 0],
    [5, 4, "Upo", "Bottle gourd, young and soft inside.", 40, 4, "products/5a0b26825a914.jpg", "products/5a0b26825a914.jpg", 0],
    [6, 4, "Sibuyas", "Red onions, dry and firm.", 120, 46, "products/5a0b277a83d2d.jpg", "products/5a0b277a83d2d.jpg", 1],
    [6, 4, "Bawang", "Garlic, well dried.", 140, 38, "products/5a0b242d48860.jpg", "products/5a0b24331eb11.jpg", 0],
    [6, 4, "Luya", "Fresh ginger for tinola and salabat.", 110, 20, "products/5a0b2459d2ba3.jpg", "products/5a0b245db133f.jpg", 0],
    [7, 3, "Bangus", "Milkfish delivered early every morning. Cleaning is free.", 180, 40, "products/5a0b0f171a35a.jpg", "products/5a0b0f1ad2b5d.jpg", 1],
    [7, 3, "Tilapia", "Pond-raised tilapia, still fresh from the basin.", 130, 52, "products/5a0b0f7a23674.jpg", "products/5a0b0f7e46c1f.jpg", 1],
    [7, 3, "Talakitok", "Jack fish, good for sinigang or the grill.", 320, 9, "products/59e2045a1449e.jpg", "products/59e2045a1449e.jpg", 0],
    [8, 3, "Galunggong", "Round scad, the everyday fish for frying.", 160, 44, "products/5a0b102e9a201.jpg", "products/5a0b1041bba58.jpg", 0],
    [8, 3, "Tuna Loin", "Boneless tuna, cut to order.", 420, 12, "products/59e203a2739c4.jpeg", "products/59e203a2739c4.jpeg", 0],
    [9, 3, "Tahong", "Green mussels, scrubbed and ready to steam.", 90, 30, "products/5a0b20db93b1e.jpg", "products/5a0b20e041fc6.jpg", 0],
  ];

  GM.seed = function () {
    var n = 20171113;
    var rnd = function () { n = (n * 1103515245 + 12345) % 2147483648; return n / 2147483648; };
    var int = function (a, b) { return a + Math.floor(rnd() * (b - a + 1)); };
    var pick = function (l) { return l[int(0, l.length - 1)]; };
    var day = function (back, minute) { var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - back); d.setMinutes(minute || 480); return GM.stamp(d); };

    var t = {};
    t.brgy = BRGY.map(function (b, i) { return { brgy_id: i + 1, brgy_name: b[0], eta_delivery: b[1] }; });
    t.product_type = ["Meat", "Vegetables", "Fish"].map(function (x, i) { return { product_type_id: i + 1, product_type: x }; });
    t.discount = [["No discount", 0], ["5% off", 0.05], ["10% off", 0.1]].map(function (d, i) { return { discount_id: i + 1, discount_desc: d[0], disc_decimal: d[1] }; });
    t.unit = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (k) { return { unit_id: k, unit_name: k + " KG", discount_id: k < 5 ? 1 : k < 8 ? 2 : 3 }; });
    t.order_status = ["Shipped", "Processing", "Cancelled"].map(function (s, i) { return { order_status_id: i + 1, order_status_name: s }; });

    var user = function (id, group, u) {
      return { user_id: id, user_name: u[0], user_fname: u[1], user_lname: u[2], shop_name: u.shop || null, user_address: u.address, brgy_id: u.brgy,
        user_mobile: u.mobile, user_group_id: group, is_active: u.active, photo_path: USER, date_created: day(90 - id * 2), is_deleted: 0 };
    };
    var who = function (a, o) { return Object.assign([a[0], a[1], a[2]], o); };
    t.user_accounts = [user(1, 1, who(["admin", "Marketplace", "Admin"], { address: "Public Market", brgy: 1, mobile: "0917 555 0100", active: 1 }))]
      .concat(SELLERS.map(function (s, i) { return user(i + 2, 3, who(s, { shop: s[3], address: "Public Market", brgy: s[4], mobile: s[5], active: s[6] })); }))
      .concat(CUSTOMERS.map(function (c, i) { return user(i + 7, 2, who(c, { address: c[3], brgy: c[4], mobile: "0917 555 01" + (20 + i), active: c[5] })); }));

    t.category = CATEGORIES.map(function (c, i) { return { category_id: i + 1, category: c[1], category_photo: img(c[2]), product_type_id: c[0], is_active: 1, is_deleted: 0, date_created: day(88) }; });
    t.carousel = [["Fresh Meat", "carousel/59d849f399c16.jpg"], ["Fresh Vegetables", "carousel/59d84a6e64641.jpg"], ["Fresh Fish", "carousel/59d84ad61e584.jpg"]]
      .map(function (c, i) { return { carousel_id: i + 1, carousel: c[0], carousel_photo: img(c[1]), is_active: 1, is_deleted: 0, date_created: day(88) }; });
    t.products = PRODUCTS.map(function (p, i) {
      return { product_id: i + 1, category_id: p[0], created_by: p[1], product_name: p[2], product_desc: p[3], price: p[4].toFixed(2), qty: p[5], image1: img(p[6]), image2: img(p[7]),
        is_newarrival: p[8], is_newproduct: p[8], is_deleted: 0, date_created: day(80 - i) };
    });

    t.orders = []; t.order_items = []; t.cart = [];
    var popular = [1, 20, 21, 7, 14, 17, 1, 20, 12, 7, 21, 4, 23, 8];
    for (var back = 58; back >= 1; back--) {
      for (var k = back < 3 || int(0, 2) ? 1 : 0, at = 450; k > 0; k--) {
        var c = t.user_accounts[back === 1 || back === 12 || back === 33 ? 6 : int(6, 12)], id = t.orders.length + 1;
        at += int(10, 300);
        t.orders.push({ order_id: id, user_id: c.user_id, order_no: "MVF-" + ("00000" + id).slice(-6), order_address: c.user_address, order_city: c.brgy_id, order_date: day(back, at), order_phonenum: c.user_mobile, shipping_fee: 50 });
        for (var j = int(1, 3), had = {}; j > 0; j--) {
          var pid = back < 3 && !had[back] ? back : rnd() < 0.6 ? pick(popular) : int(1, t.products.length), kg = pick([1, 1, 2, 2, 3, 5, 8]);
          if (had[pid]) continue;
          had[pid] = 1;
          t.order_items.push({ order_items_id: t.order_items.length + 1, order_id: id, product_id: pid, order_qty: kg, unit_id: kg, order_price: (kg * t.products[pid - 1].price).toFixed(2),
            order_status_id: back < 3 ? 2 : rnd() < 0.07 ? 3 : 1 });
        }
      }
    }
    [[7, 3, 2, 0], [7, 21, 3, 0], [7, 24, 1, 1], [8, 5, 2, 1], [9, 20, 4, 1], [11, 1, 3, 1], [12, 22, 2, 1], [13, 14, 5, 1]].forEach(function (r, i) {
      t.cart.push({ cart_id: i + 1, user_id: r[0], product_id: r[1], unit_id: r[2], quantity: r[2], is_reserve: r[3] });
    });
    return t;
  };
})((window.GM = window.GM || {}));
