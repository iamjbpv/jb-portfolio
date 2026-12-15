// Generates the demo's fictional seed data (src/seed.json), avatars and delivery photos.
//
//   node seed/build-seed.mjs <out_dir>      e.g. ../../public/projects/kkk-inventory
//
// Every person, station, supplier, price and document here is made up. The script plays five
// months of business forward one day at a time (orders, approvals, deliveries, transfers to
// stations, issuances), so stock counts, reports, printed forms and the audit trail all agree.
// Times are minutes from today's midnight (negative = past); src/db.js turns them into dates.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = process.argv[2];
if (!outDir) throw new Error("usage: node seed/build-seed.mjs <out_dir>");

// Deterministic PRNG so the seed only changes when this file does.
let s = 20200316;
const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = (a) => a[Math.floor(rnd() * a.length)];
const sample = (a, n) => { const c = a.slice(), o = []; while (o.length < n && c.length) o.push(c.splice(Math.floor(rnd() * c.length), 1)[0]); return o; };

const DAYS = 150;
const RUN_DOWN = [4, 12, 18, 24, 29, 33];   // never reordered after the opening order, so they end up low
const at = (daysAgo, hour, min = int(0, 59)) => -daysAgo * 1440 + hour * 60 + min;

/* ---------------- reference tables ---------------- */
const user_types = [
  { id: 1, name: "Boss", label: "label-default" },
  { id: 2, name: "Admin", label: "label-danger" },
  { id: 3, name: "Station / Company", label: "label-info" },
  { id: 4, name: "Issuer", label: "label-warning" },
];
const po_types = [
  ["FOR APPROVAL", "label-warning"], ["APPROVED", "label-default"], ["FOR CHECKING", "label-info"],
  ["COMPLETED", "label-success"], ["CANCELLED", "label-danger"],
].map(([name, label], i) => ({ id: i + 1, status: i + 1, name, label }));

let mobile = 5550201, tin = 101;
const person = (id, name, type) => ({
  id, parent_id: null, name, user_type_id: type, tin: null, address: "KKK Turbo Head Office, San Fernando, Pampanga",
  email: name.toLowerCase().replace(/[^a-z]+/g, ".") + "@kkk-demo.test", mobile: "0917" + mobile++, image: `storage/users/${id}.svg`,
});
const company = (id, name, parent_id, address) => ({
  id, parent_id, name, user_type_id: 3, tin: `000-000-${tin++}-000`, address,
  email: name.toLowerCase().replace(/[^a-z]+/g, ".") + "@kkk-demo.test", mobile: "0917" + mobile++, image: "image/kkk-logo.png",
});
const users = [
  person(1, "Ricardo Manalo", 1),
  person(2, "Angela Cruz", 2),
  company(3, "Pampanga Stations", null, "Jose Abad Santos Ave, San Fernando, Pampanga"),
  company(4, "Tarlac Stations", null, "McArthur Hwy, San Roque, Tarlac City"),
  company(5, "Head Office", null, "Jose Abad Santos Ave, San Fernando, Pampanga"),
  company(6, "Dau Station", 3, "MacArthur Hwy, Dau, Mabalacat City, Pampanga"),
  company(7, "Balibago Station", 3, "Fil-Am Friendship Hwy, Balibago, Angeles City"),
  company(8, "Mexico Station", 3, "Jose Abad Santos Ave, Lagundi, Mexico, Pampanga"),
  company(9, "Capas Station", 4, "McArthur Hwy, Sto. Domingo, Capas, Tarlac"),
  company(10, "Bamban Station", 4, "McArthur Hwy, Anupul, Bamban, Tarlac"),
  company(11, "Concepcion Station", 4, "Concepcion-Magalang Rd, Concepcion, Tarlac"),
  person(12, "Ramon Bautista", 4),
  person(13, "Kristine Lim", 4),
];
const stationsOf = { 3: [6, 7, 8], 4: [9, 10, 11], 5: [] };

const categories = ["Car Care", "Cleaning Supplies", "Filters", "Lubricants", "Office Supplies", "Pump Parts", "Safety Gear"]
  .map((category_name, i) => ({ id: i + 1, category_name }));
const cat = (n) => categories.find((c) => c.category_name === n).id;
const units = ["bottle", "box", "can", "gallon", "pack", "pail", "pc", "ream", "roll", "set"].map((unit_name, i) => ({ id: i + 1, unit_name }));
const unit = (n) => units.find((u) => u.unit_name === n).id;

const suppliers = [
  ["Northline Lubricants Trading", "Lubao, Pampanga", ["Lubricants", "Filters"]],
  ["Bright Road Auto Supply", "Angeles City, Pampanga", ["Car Care", "Filters"]],
  ["Central Pump and Parts", "Tarlac City, Tarlac", ["Pump Parts"]],
  ["Everyday Office Depot", "San Fernando, Pampanga", ["Office Supplies"]],
  ["Clean Choice Supplies", "Mabalacat City, Pampanga", ["Cleaning Supplies"]],
  ["Sure Guard Safety Equipment", "Clark Freeport, Pampanga", ["Safety Gear"]],
].map(([supplier_name, address, cats], i) => ({ id: i + 1, supplier_name, address, phone_number: `0455550${110 + i}`, cats: cats.map(cat) }));

const employees = ["Noel Aquino", "Grace Mendoza", "Dennis Reyes", "Carla Tolentino"]
  .map((employee_name, i) => ({ id: i + 1, employee_name, address: "San Fernando, Pampanga", phone_number: `091755503${10 + i}` }));

// name, description, category, unit, unit cost, usual order per company, usual issue per request
const products = [
  ["Engine Oil 10W-30 1L", "Gasoline engine oil, 1 liter", "Lubricants", "bottle", 265, 72, 8],
  ["Engine Oil 15W-40 1L", "Diesel engine oil, 1 liter", "Lubricants", "bottle", 238, 84, 9],
  ["Engine Oil 15W-40 4L", "Diesel engine oil, 4 liters", "Lubricants", "gallon", 890, 30, 3],
  ["ATF Dexron III 1L", "Automatic transmission fluid", "Lubricants", "bottle", 255, 48, 5],
  ["Gear Oil SAE 90 1L", "Differential and gearbox oil", "Lubricants", "bottle", 228, 36, 4],
  ["Brake Fluid DOT 3 900ml", "Brake and clutch fluid", "Lubricants", "bottle", 195, 36, 4],
  ["2T Motorcycle Oil 200ml", "Two-stroke oil, small pack", "Lubricants", "bottle", 58, 120, 14],
  ["Multi-Purpose Grease 500g", "Lithium grease", "Lubricants", "can", 172, 24, 2],
  ["Coolant Ready Mix 1L", "Pre-mixed radiator coolant", "Car Care", "bottle", 148, 48, 6],
  ["Car Shampoo 1L", "pH-balanced car shampoo", "Car Care", "bottle", 118, 36, 4],
  ["Tire Black 500ml", "Tire shine, water based", "Car Care", "bottle", 96, 36, 4],
  ["Wiper Blade 20in", "Universal hook type", "Car Care", "pc", 165, 24, 3],
  ["Microfiber Cloth", "40 x 40 cm, assorted color", "Car Care", "pc", 32, 80, 10],
  ["Oil Filter Type A", "Spin-on, small sedan", "Filters", "pc", 185, 40, 5],
  ["Oil Filter Type B", "Spin-on, pickup and van", "Filters", "pc", 248, 36, 4],
  ["Fuel Filter Diesel", "Cartridge type", "Filters", "pc", 365, 24, 3],
  ["Air Filter Universal", "Panel type", "Filters", "pc", 320, 18, 2],
  ["Pump Filter 10 Micron", "Dispenser fuel filter", "Pump Parts", "pc", 780, 16, 2],
  ["Fuel Nozzle 3/4in", "Automatic shut-off nozzle", "Pump Parts", "pc", 3450, 6, 1],
  ["Dispenser Hose 4m", "Anti-static fuel hose", "Pump Parts", "pc", 2680, 6, 1],
  ["Breakaway Coupling", "Hose breakaway, 3/4 in", "Pump Parts", "pc", 1950, 6, 1],
  ["Nozzle Boot Set", "Rubber guard and spout ring", "Pump Parts", "set", 420, 10, 1],
  ["Bond Paper A4", "70 gsm, 500 sheets", "Office Supplies", "ream", 235, 30, 3],
  ["Thermal Paper 57mm", "POS receipt roll", "Office Supplies", "roll", 24, 200, 24],
  ["Ballpen Black", "Box of 12", "Office Supplies", "box", 96, 15, 2],
  ["Columnar Notebook", "8 columns, 50 leaves", "Office Supplies", "pc", 78, 20, 2],
  ["Printer Ink Black", "70 ml refill bottle", "Office Supplies", "bottle", 310, 12, 1],
  ["Dishwashing Liquid", "For restroom and pantry", "Cleaning Supplies", "gallon", 285, 12, 1],
  ["Bleach 1 Gallon", "Disinfectant", "Cleaning Supplies", "gallon", 198, 18, 2],
  ["Trash Bag XL", "Pack of 10", "Cleaning Supplies", "pack", 88, 50, 6],
  ["Tissue Jumbo Roll", "Restroom dispenser size", "Cleaning Supplies", "roll", 92, 60, 7],
  ["Absorbent Pads", "Oil spill pads, pack of 25", "Safety Gear", "pack", 540, 12, 1],
  ["Safety Vest", "High visibility, free size", "Safety Gear", "pc", 185, 16, 2],
  ["Nitrile Gloves", "Box of 100", "Safety Gear", "box", 345, 14, 2],
  ["Safety Cone 28in", "With reflective band", "Safety Gear", "pc", 410, 10, 1],
  ["Fire Extinguisher 10lbs", "ABC dry chemical", "Safety Gear", "pc", 1680, 6, 1],
].map(([name, description, c, u, cost, order, use], i) => ({
  id: i + 1, category_id: cat(c), unit_id: unit(u), name, description, is_alert: 1, intensity: 0, max_po_quantity: order * 4, cost, order, use,
}));

/* ---------------- the simulation ---------------- */
const purchase_orders = [], items = [], purchase_order_images = [], issuances = [], stocks = [], audits = [];
let batch = 1;
const add = (table, row) => { row.id = table.length + 1; table.push(row); return row; };
const audit = (t, user_id, model, event, auditable_id, url, oldV, newV) => audits.push({
  user_id, event, auditable_type: "App\\" + model, auditable_id, url,
  old_values: oldV ? JSON.stringify(oldV) : "[]", new_values: newV ? JSON.stringify(newV) : "[]", created_at: t,
});
const stockOf = (user_id, product_id) => stocks.filter((x) => x.type === 1 && x.user_id === user_id && x.product_id === product_id);
const count = (user_id, product_id) => stockOf(user_id, product_id).reduce((n, x) => n + x.qty, 0);

const PO_NAMES = {
  "Lubricants": "Lubricants restock", "Filters": "Filters restock", "Car Care": "Car care items", "Pump Parts": "Pump parts",
  "Office Supplies": "Office supplies", "Cleaning Supplies": "Cleaning supplies", "Safety Gear": "Safety gear",
};
// Numbers follow time: the next document is never dated before the last one.
const after = (table, t) => (table.length ? Math.max(t, table[table.length - 1].created_at + 4) : t);
const queue = [];       // things that happen on a later day
const later = (day, fn) => queue.push({ day, fn });

// day = days ago. stop: how far the order gets (1 for approval ... 4 completed, 5 cancelled, "forced").
function order(day, userId, supplier, { stop = 4, lines, name } = {}) {
  const t = after(purchase_orders, at(day, int(8, 11)));
  const pool = products.filter((p) => supplier.cats.includes(p.category_id));
  const chosen = lines || sample(pool, int(Math.min(3, pool.length), Math.min(6, pool.length)));
  const topCat = categories.find((c) => c.id === chosen[0].category_id).category_name;
  const creator = rnd() < 0.3 ? userId : 2;
  const po = add(purchase_orders, {
    name: name || PO_NAMES[topCat], user_id: userId, supplier_id: supplier.id,
    remarks: pick(["Please check the expiry dates on delivery.", "Deliver on a weekday, 8 AM to 4 PM.", "Same items as the last order.", null, null]),
    status: 1, force_closed: 0, created_at: t, updated_at: t,
  });
  audit(t, creator, "PurchaseOrder", "created", po.id, "/purchase-orders/store", null, { name: po.name, user_id: po.user_id, supplier_id: po.supplier_id, remarks: po.remarks, id: po.id });
  const poItems = chosen.map((p) => add(items, {
    purchase_order_id: po.id, issuance_id: null, product_id: p.id,
    quantity: Math.max(2, Math.round(p.order * (userId > 5 ? 0.35 : 1) * (name?.startsWith("Opening") ? (RUN_DOWN.includes(p.id) ? 0.5 : 0.75) : 0.8 + rnd() * 0.5))),
    unit_reference_id: null, unit_reference_quantity: null, estimated_unit_price: p.cost, type: 1, added: 0, created_at: t,
  }));
  const move = (when, who, status, url, extra = {}) => {
    const old = { status: po.status };
    Object.assign(po, { status, updated_at: when }, extra);
    audit(when, who, "PurchaseOrder", "updated", po.id, url, old, { status, ...extra });
  };
  if (stop === 1) return po;
  if (stop === 5) { later(day - 1, () => move(at(day - 1, 14), 2, 5, "/purchase-orders/cancel")); return po; }

  const approveDay = Math.max(day - int(0, 1), 0);
  later(approveDay, () => move(at(approveDay, int(13, 16)), 1, 2, "/purchase-orders/approve"));
  if (stop === 2) return po;

  const arrive = Math.max(approveDay - int(2, 5), stop === 3 ? 1 : 0);
  later(arrive, () => {
    const a = at(arrive, int(9, 13));
    for (const n of sample([1, 2, 3, 4], 2)) add(purchase_order_images, { purchase_order_id: po.id, image: `storage/deliveries/${n}.svg` });
    move(a, pick([2, 12]), 3, "/purchase-orders/upload");
    // Open orders got part of the goods; a force-closed order never got the rest.
    const partial = stop === 3 || stop === "forced";
    poItems.forEach((it, i) => {
      const p = products[it.product_id - 1];
      const got = partial && i === 0 ? Math.floor(it.quantity / 2) : partial && i === poItems.length - 1 ? 0 : it.quantity;
      if (!got) return;
      const when = a + 25 + i;
      stocks.push({
        id: stocks.length + 1, batch_id: "b" + batch++, user_id: userId, product_id: p.id, purchase_order_id: po.id, issuance_id: null, item_id: it.id,
        price: Math.round(p.cost * (1 + (DAYS - day) / DAYS * 0.06) * (0.97 + rnd() * 0.06) * 4) / 4,
        unit_reference_id: null, unit_reference_quantity: null, type: 1, qty: got, created_at: when, updated_at: when,
      });
      if (got >= it.quantity) it.added = 1;
      audit(when, pick([2, 12, 13]), "Stock", "addstock", po.id, "/purchase-orders/goods-received", null, { qty: String(got), product_id: String(p.id), product_name: p.name });
    });
    if (stop === 4) { move(a + 40, 2, 4, "/purchase-orders/goods-received"); }
    if (stop === "forced") later(arrive - 4, () => move(at(arrive - 4, 15), 1, 4, "/purchase-orders/close", { force_closed: 1 }));
  });
  return po;
}

function issue(t, userId, lines, { to = null, name, remarks = null } = {}) {
  lines = lines.map(([p, q]) => [p, Math.min(q, count(userId, p.id))]).filter(([, q]) => q > 0);
  if (!lines.length) return;
  t = after(issuances, t);
  const who = pick([12, 12, 13, 2]);
  const is = add(issuances, { name, user_id: userId, transaction_type: to ? 2 : 1, transferred_to: to, remarks, status: 1, created_at: t, updated_at: t });
  audit(t, who, "Issuance", "created", is.id, "/issuance/store", null, { name, user_id: userId, transaction_type: is.transaction_type, transferred_to: to, remarks, id: is.id });
  for (const [p, q] of lines) {
    add(items, { purchase_order_id: null, issuance_id: is.id, product_id: p.id, quantity: q, unit_reference_id: null, unit_reference_quantity: null, estimated_unit_price: null, type: 2, added: 1, created_at: t });
    let left = q;
    for (const lot of stockOf(userId, p.id).sort((a, b) => a.id - b.id)) {
      if (!left) break;
      let part = lot;
      if (lot.qty > left) {                       // split: the issued units leave, the rest stay
        part = { ...lot, id: stocks.length + 1, qty: left };
        lot.qty -= left;
        stocks.push(part);
      }
      left -= part.qty;
      Object.assign(part, { issuance_id: is.id, updated_at: t }, to ? { user_id: to } : { type: 2 });
    }
    audit(t, who, "Stock", to ? "transfer" : "decreasestock", is.id, "/issuance/store", null, { qty: String(q), product_id: String(p.id), product_name: p.name });
  }
}

const OPENING = DAYS;
suppliers.forEach((sup, i) => { for (const c of [3, 4, 5]) {
  // Opening stock: one full order per supplier. Head Office only keeps office, cleaning and safety items.
  if (c === 5 && i < 3) continue;
  order(OPENING - Math.floor(i / 2), c, sup, { lines: products.filter((p) => sup.cats.includes(p.category_id)), name: "Opening stock, " + sup.supplier_name.split(" ").slice(0, 2).join(" ") });
} });

const ISSUE_NAMES = ["Weekly station use", "Forecourt supplies", "Change oil bay", "Lube bay restock", "Maintenance request", "Daily operations"];
let nextPo = { 3: 120, 4: 116, 5: 110 };
for (let day = OPENING; day >= 0; day--) {
  if (day <= 138) for (const parent of [3, 4]) {
    // Transfers from the mother company to its stations, about every two weeks each.
    stationsOf[parent].forEach((st, i) => {
      if ((day + i * 2 + parent) % 14 !== 0) return;
      const need = products.filter((p) => count(parent, p.id) > 0).sort((a, b) => count(st, a.id) / a.use - count(st, b.id) / b.use).slice(0, 16);
      issue(at(day, int(8, 10)), parent, sample(need, int(6, 9)).map((p) => [p, Math.max(1, Math.round(p.use * (2.4 + rnd() * 1.6)))]),
        { to: st, name: `Transfer to ${users[st - 1].name}`, remarks: pick([null, "For this week's operations.", "Please count the items on arrival."]) });
    });
    // Stations use what they have.
    stationsOf[parent].forEach((st, i) => {
      if ((day + i * 3 + parent) % 9 !== 0 || day > 134) return;
      const have = products.filter((p) => count(st, p.id) > 0);
      issue(at(day, int(13, 17)), st, sample(have, int(4, 6)).map((p) => [p, Math.max(1, Math.round(p.use * (1.1 + rnd() * 1.3)))]), { name: pick(ISSUE_NAMES) });
    });
  }
  // Head Office uses its own supplies.
  if (day <= 138 && day % 11 === 1) {
    const have = products.filter((p) => count(5, p.id) > 0);
    issue(at(day, int(9, 16)), 5, sample(have, int(3, 5)).map((p) => [p, Math.max(1, Math.round(p.use * (0.9 + rnd() * 1.2)))]), { name: pick(["Office use", "Department request", "Pantry and restroom"]) });
  }
  // Restock when running low.
  for (const c of [3, 4, 5]) if (day === nextPo[c] && day > 12) {
    const low = products.filter((p) => !RUN_DOWN.includes(p.id) && (c !== 5 || [2, 5, 7].includes(p.category_id))).sort((a, b) => count(c, a.id) / a.order - count(c, b.id) / b.order);
    const sup = suppliers.find((x) => x.cats.includes(low[0].category_id));
    order(day, c, sup, { lines: low.filter((p) => sup.cats.includes(p.category_id)).slice(0, int(4, 6)) });
    nextPo[c] -= c === 5 ? int(22, 28) : int(11, 16);
  }
  if (day === 96) order(day, 3, suppliers[2], { stop: "forced", name: "Nozzles and hoses" });
  if (day === 71) order(day, 4, suppliers[1], { stop: 5 });
  if (day === 33) order(day, 7, suppliers[4], { stop: 5 });
  if (day === 54) order(day, 6, suppliers[1], { name: "Car care for Dau" });
  // The open orders a visitor can act on.
  if (day === 9) order(day, 3, suppliers[0], { stop: 3 });
  if (day === 8) order(day, 4, suppliers[2], { stop: 3, name: "Pump parts for Tarlac" });
  if (day === 5) order(day, 3, suppliers[4], { stop: 2 });
  if (day === 3) order(day, 5, suppliers[3], { stop: 2 });
  if (day === 2) order(day, 9, suppliers[1], { stop: 1, name: "Car care for Capas" });
  if (day === 1) { order(day, 4, suppliers[0], { stop: 1 }); order(day, 7, suppliers[5], { stop: 1, name: "Safety gear for Balibago" }); }

  // Approvals, deliveries and cancellations due today (a delivery can queue more work).
  for (let i = 0; i < queue.length; i++) if (queue[i].day === day) queue[i].fn();
}

// Reorder points: a handful of products sit at or below theirs, the rest are comfortably above.
const totals = products.map((p) => stocks.filter((x) => x.type === 1 && x.product_id === p.id).reduce((n, x) => n + x.qty, 0));
const lowest = products.map((p, i) => [p, totals[i] / p.order]).sort((a, b) => a[1] - b[1]).slice(0, 6).map(([p]) => p.id);
products.forEach((p, i) => { p.intensity = lowest.includes(p.id) ? totals[i] + int(2, 6) : Math.max(1, Math.floor(totals[i] * 0.35)); });

// A few everyday entries so the audit trail shows more than stock movements.
for (const [d, u] of [[0, 1], [1, 2], [2, 12], [3, 1], [4, 13], [6, 2], [8, 6], [11, 1], [15, 12], [20, 2]])
  audit(at(d, 7, int(5, 55)), u, "User", "updated", u, "/login", { remember_token: "" }, { remember_token: "" });
audit(at(12, 10), 2, "Product", "updated", 24, "/products/store", { max_po_quantity: 600 }, { max_po_quantity: 800 });
audit(at(26, 11), 2, "Supplier", "created", 6, "/suppliers/store", null, { supplier_name: suppliers[5].supplier_name, address: suppliers[5].address, id: 6 });
audit(at(26, 11), 2, "Category", "created", 7, "/categories/store", null, { category_name: "Safety Gear", id: 7 });
audits.sort((a, b) => a.created_at - b.created_at).forEach((a, i) => (a.id = i + 1));

// Purchase orders and issuances get ids in date order, as the app would number them.
const inOrder = (t) => t.every((r, i) => !i || r.created_at >= t[i - 1].created_at);
if (!inOrder(purchase_orders) || !inOrder(issuances)) throw new Error("documents are out of date order");
if (stocks.some((x) => x.qty <= 0)) throw new Error("empty stock lot");

const strip = ({ cost, order: _o, use, cats, ...row }) => row;
const seed = {
  setup_at: at(DAYS + 14, 9, 0), user_types, po_types, users, suppliers: suppliers.map(strip), employees, categories, units, products: products.map(strip),
  purchase_orders, items, purchase_order_images, issuances, stocks, audits,
};
fs.writeFileSync(path.join(here, "../src/seed.json"), JSON.stringify(seed));

/* ---------------- images ---------------- */
const dir = (d) => { const p = path.join(outDir, d); fs.mkdirSync(p, { recursive: true }); return p; };
const palette = ["#00a65a", "#3c8dbc", "#f39c12", "#dd4b39", "#605ca8", "#39cccc", "#d81b60", "#001f3f", "#ff851b"];
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`;
for (const u of users.filter((x) => x.user_type_id !== 3)) {
  const initials = u.name.split(" ").map((p) => p[0]).slice(0, 2).join("");
  fs.writeFileSync(path.join(dir("storage/users"), `${u.id}.svg`), svg(128, 128, `<rect width="128" height="128" fill="${palette[u.id % palette.length]}"/>` +
    `<text x="64" y="64" dy=".35em" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-size="52" font-weight="600" fill="#fff">${initials}</text>`));
}
fs.writeFileSync(path.join(dir("storage"), "avatar.svg"), svg(128, 128, `<rect width="128" height="128" fill="#d2d6de"/>` +
  `<circle cx="64" cy="50" r="24" fill="#fff"/><path d="M20 118c4-26 22-38 44-38s40 12 44 38z" fill="#fff"/>`));
// Stand-ins for the delivery photos: stacked boxes and a signed receipt.
const box = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" stroke="#8a6236" stroke-width="3"/><rect x="${x + w / 2 - 12}" y="${y}" width="24" height="${h}" fill="#e8d3ad" opacity=".75"/>`;
const floor = `<rect width="480" height="360" fill="#dfe5ea"/><rect y="270" width="480" height="90" fill="#b9c2c9"/>`;
const receipt = `<rect width="480" height="360" fill="#7d8790"/><g transform="rotate(-4 240 180)"><rect x="110" y="25" width="260" height="310" fill="#fff"/>` +
  `<text x="240" y="62" text-anchor="middle" font-family="Arial" font-size="18" font-weight="700" fill="#333">DELIVERY RECEIPT</text>` +
  [90, 115, 140, 165, 190, 215].map((y) => `<rect x="135" y="${y}" width="130" height="8" fill="#cfd5da"/><rect x="300" y="${y}" width="45" height="8" fill="#cfd5da"/>`).join("") +
  `<path d="M225 290c20-30 25 15 45-8s20-6 45-10" fill="none" stroke="#1d4ed8" stroke-width="3"/><rect x="215" y="300" width="130" height="2" fill="#555"/></g>`;
const photos = [
  floor + box(70, 160, 150, 110, "#c89b63") + box(225, 175, 130, 95, "#d4a972") + box(120, 70, 140, 90, "#bd8d54"),
  receipt,
  floor + box(40, 190, 110, 80, "#d4a972") + box(155, 190, 110, 80, "#c89b63") + box(270, 190, 110, 80, "#bd8d54") + box(95, 110, 110, 80, "#c89b63") + box(210, 110, 110, 80, "#d4a972"),
  floor + [90, 170, 250, 330].map((x) => `<rect x="${x}" y="150" width="62" height="120" rx="8" fill="#f1c40f" stroke="#b7950b" stroke-width="3"/><rect x="${x + 18}" y="132" width="26" height="20" fill="#34495e"/><rect x="${x + 8}" y="185" width="46" height="45" fill="#fff"/>`).join(""),
];
photos.forEach((p, i) => fs.writeFileSync(path.join(dir("storage/deliveries"), `${i + 1}.svg`), svg(480, 360, p)));

const issued = stocks.filter((x) => x.type === 2).reduce((n, x) => n + x.qty * x.price, 0);
const onHand = stocks.filter((x) => x.type === 1).reduce((n, x) => n + x.qty * x.price, 0);
console.log(`seed: ${products.length} products, ${purchase_orders.length} POs, ${issuances.length} issuances, ${stocks.length} stock lots, ${audits.length} audits`);
console.log(`issued ${Math.round(issued).toLocaleString()} PHP, on hand ${Math.round(onHand).toLocaleString()} PHP, low: ${lowest.map((i) => `${products[i - 1].name}=${totals[i - 1]}`).join(", ")}`);
console.log("PO status:", [1, 2, 3, 4, 5].map((k) => purchase_orders.filter((p) => p.status === k).length).join("/"), "size", (fs.statSync(path.join(here, "../src/seed.json")).size / 1024).toFixed(0) + " KB");
