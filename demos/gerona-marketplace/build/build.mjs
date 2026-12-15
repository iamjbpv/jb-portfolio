// node build/build.mjs <path to the CodeIgniter app> <output folder>
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compile } from "./php.mjs";

const [app, out] = process.argv.slice(2);
if (!app || !out) throw new Error("usage: build.mjs <app> <out>");
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const viewsDir = path.join(app, "application", "views");

const VIEWS = [
  "index_view", "product_category_view", "product_details", "shopping_cart_view", "reserve_cart_view", "checkout_view", "thankyou_view",
  "my_orders_view", "profile_view", "my_account_view", "register_view", "forgot_password_view", "about_view", "contact_view",
  "orders_view", "reservations_view", "seller_products_view", "seller_category_view", "seller_carousel_view", "users_view", "users_shops_view",
  "template/assets/css_files", "template/assets/js_files", "template/assets/admin/css_files", "template/assets/admin/js_files",
  "template/elements/footer", "template/elements/top_navigation", "template/elements/modal_shopping_cart",
  "template/elements/admin/top_navigation", "template/elements/admin/side_bar_navigation", "template/elements/admin/right_bar_navigation",
];

const ABOUT = [
  "An online market was just a concept from scratch: a faster and more convenient market experience by adding a twist of technology. Now you don't have to go to the marketplace to buy your daily consumables. This site will do the job for you.",
  "We, like all of you, are consumers of meat and vegetables but there are times when we just can't find enough time to physically go to the market. Considering this, we are offering you this online market as not only to give convenience to our consumers but to also boost the market of our fellow 'tinderas' and 'tinderos'.",
  "We are fully dedicated into offering fast services and to provide fresh and good quality products to all of our buyers. Our main goal is to provide a better experience for our consumers. Our top priority is customer satisfaction.",
  "Rest assured that we will provide our services in a fast and orderly process. This is to ensure the freshness of our products when they arrive at your doorstep.",
];

// [view, from, to]. Every patch has to match, so a change in the app is noticed here.
const PATCHES = [
  // Filler text in the repo's About page.
  ...ABOUT.map((t) => ["about_view", /As am hastily invited settled[^<]*/, t]),
  // The shop's own phone number and mailbox.
  ["contact_view", /\b09\d{9}\b/, "0917 555 0100"],
  ["contact_view", /[\w.]+@gmail\.com/, "support@example.com"],
  ["template/elements/footer", /\b09\d{9}\b/, "0917 555 0100"],
  ["contact_view", 'href="index.html"', 'href="Index"'],
  // The cart's summary left out the weight discount that checkout takes off.
  ["shopping_cart_view", "$ordertotal += $row->price*$row->quantity;", "$ordertotal += $row->price*$row->quantity-$discount;"],
  // Removing an item left the old totals on the page.
  ["shopping_cart_view", /(selected_id = \$\(this\)\.attr\('id'\);\s*)DeletetoCart\(\);/, '$1DeletetoCart().always(function(){ window.location.href = "ShoppingCart"; });'],
  // Calls the demo's server instead of the network.
  ["template/assets/js_files", /(<script src="assets\/js\/jquery-3\.2\.1\.min\.js"><\/script>)/, "$1<script>GM.hook(jQuery)</script>"],
  ["template/assets/admin/js_files", /(<script src="adminassets\/plugins\/jQuery\/jquery-2\.2\.3\.min\.js"><\/script>)/, "$1<script>GM.hook(jQuery)</script>"],
  // Template scripts for AdminLTE's sample dashboard; nothing here uses them and they only log errors.
  ["template/assets/admin/js_files", /<script src="adminassets\/plugins\/daterangepicker\/daterangepicker\.js"><\/script>/, ""],
  ["template/assets/admin/js_files", /<script src="adminassets\/dist\/js\/pages\/dashboard\.js"><\/script>/, ""],
  // Newest orders first, so one just placed is easy to find.
  ["orders_view", '"ajax" : "Orders/transaction/list",', '"order": [[0, "desc"]],\n            "ajax" : "Orders/transaction/list",'],
  // Shipping is charged once per order, as on the receipt, not once per item.
  ["my_orders_view", /\$ordertotal=0;(\s*\$currentorderno=\$row->order_no;)/, "$ordertotal=$row->shipping_fee;$1"],
  ["my_orders_view", "-$discount+$row->shipping_fee;", "-$discount;"],
  // Editing a category dropped its photo, and adding one without a photo stopped with an error.
  ["seller_category_view", "img1=data.carousel_photo;", "img1=data.category_photo;"],
  ["seller_category_view", /(\$\('#btn_new'\)\.click)/, "var img1;\n    $1"],
  // Footer headings of the orders table were copied from the products table.
  ["orders_view", /(<tfoot>\s*<tr>\s*)<th >Products Name<\/th>(\s*)<th >Product Description<\/th>(\s*)<th >Category<\/th>/, "$1<th >Order #</th>$2<th >Product Name</th>$3<th >Quantity</th>"],
];

const read = (v) => {
  let src = fs.readFileSync(path.join(viewsDir, v + ".php"), "utf8").replace(/\r\n/g, "\n");
  for (const [name, from, to] of PATCHES) {
    if (name !== v) continue;
    if (typeof from === "string" ? !src.includes(from) : !from.test(src)) throw new Error(`${v}: patch did not match: ${from}`);
    src = typeof from === "string" ? src.split(from).join(to) : src.replace(from, to);
  }
  return src
    // $discount is formatted text in the app, which turns "1,200.00" into 1 when it is subtracted.
    .replace(/echo \$discount = number_format\(\s*(\(\(.*?\)\*\$row->disc_decimal\)),2\);/g, "$discount = round($1,2); echo number_format($discount,2);")
    // "void()" is a syntax error in the browser's console.
    .replace(/javascript:void\(\);/g, "javascript:void(0);")
    // Sample wording of the confirm box.
    .replace(/recover this file!/g, "undo this.").replace(/No, cancel plx!/g, "No, keep it")
    // Comments left by the page template and the IE 8 shims.
    .replace(/<!-- Mirrored from[\s\S]*?-->/g, "")
    .replace(/^.*oss\.maxcdn\.com.*$/gm, "");
};

/* ---------------- assets: only what the views and their stylesheets ask for ---------------- */
const copied = new Set(), missing = new Set();
function asset(rel) {
  rel = decodeURI(rel.split(/[?#]/)[0]);
  if (copied.has(rel)) return true;
  const from = path.join(app, rel);
  if (!fs.existsSync(from) || !fs.statSync(from).isFile()) { missing.add(rel); return false; }
  copied.add(rel);
  const to = path.join(out, rel);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (/^assets\/img\//.test(rel)) return true; // written by images.py
  fs.copyFileSync(from, to);
  if (/\.css$/.test(rel)) {
    for (const m of fs.readFileSync(from, "utf8").matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)|@import\s+['"]([^'"]+)['"]/g)) {
      const u = m[1] || m[2];
      if (!/^(data:|https?:|\/\/|#)/.test(u)) asset(path.posix.normalize(path.posix.join(path.posix.dirname(rel), u)));
    }
  }
  return true;
}

const compiled = VIEWS.map((v) => {
  let src = read(v);
  src = src.replace(/<(?:link|script)\b[^>]*?(?:href|src)="([^"<]+)"[^>]*>(?:\s*<\/script>)?/g, (tag, url) =>
    /^(https?:)?\/\//.test(url) || asset(url) ? tag : "");
  for (const m of src.matchAll(/(?:src=["']|url\()((?:admin)?assets\/[^"')<]+)/g)) asset(m[1]);
  return `${JSON.stringify(v)}:${compile(src, v)}`;
});

const part = (f) => `/* ---- src/${f} ---- */\n` + fs.readFileSync(path.join(root, "src", f), "utf8");
const bundle = [
  "/* Gerona Marketplace, static demo build. Generated by demos/gerona-marketplace/build/build.mjs; do not edit. */",
  part("seed.js"), part("db.js"), `window.GM.views = {\n${compiled.join(",\n")}\n};`, part("server.js"), part("boot.js"), part("demo-bar.js"),
].join("\n\n");
new Function(bundle); // syntax check
if (/@gmail\.com|\b09\d{9}\b/i.test(bundle)) throw new Error("a real phone number or mailbox is still in the bundle");

fs.mkdirSync(path.join(out, "demo"), { recursive: true });
fs.writeFileSync(path.join(out, "demo", "demo.js"), bundle);
fs.writeFileSync(path.join(out, "index.html"), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Gerona Marketplace</title>
<script src="/projects/gerona-marketplace/demo/demo.js"></script>
<script>GM.boot();</script>
</head>
<body></body>
</html>
`);
console.log(`Built ${compiled.length} views, ${Math.round(bundle.length / 1024)} KB bundle, ${copied.size} assets -> ${path.resolve(out)}`);
console.log("not in the app, tags dropped:", [...missing].join(", "));
