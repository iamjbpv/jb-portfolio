// Generates the demo's fictional seed data (src/seed.json) and the user avatars.
//
//   node seed/build-seed.mjs <out_dir>      e.g. ../../public/projects/kkk-ticketing
//
// Every person, ticket, reply and audit entry here is made up. Times are stored relative
// to each ticket (see src/db.js): the runtime places the tickets inside the current year,
// so the dashboard's annual chart always has data no matter when the demo is opened.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = process.argv[2];
if (!outDir) throw new Error("usage: node seed/build-seed.mjs <out_dir>");

// Deterministic PRNG so the seed only changes when this file does.
let s = 20240611;
const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const weighted = (pairs) => {
  let r = rnd() * pairs.reduce((t, [, w]) => t + w, 0);
  for (const [v, w] of pairs) if ((r -= w) < 0) return v;
  return pairs[0][0];
};
const HOUR = 60, DAY = 24 * HOUR;

const user_types = [
  { id: 1, name: "Boss", label: "label-default" },
  { id: 2, name: "Admin", label: "label-danger" },
  { id: 3, name: "HQ", label: "label-info" },
  { id: 4, name: "Station Personnel", label: "label-success" },
];
const priorities = [
  { id: 1, priority_name: "high", max_days: 1, label: "danger", color: "#dd4b39" },
  { id: 2, priority_name: "medium", max_days: 3, label: "warning", color: "#f39c12" },
  { id: 3, priority_name: "low", max_days: 7, label: "primary", color: "#3c8dbc" },
  { id: 4, priority_name: "basic", max_days: 30, label: "default", color: "#d2d6de" },
];

const branches = [
  ["Dau", "MacArthur Hwy, Dau, Mabalacat City, Pampanga", "#e74c3c"],
  ["San Fernando", "Jose Abad Santos Ave, San Fernando, Pampanga", "#3498db"],
  ["Balibago", "Fil-Am Friendship Hwy, Balibago, Angeles City", "#2ecc71"],
  ["Mexico", "Jose Abad Santos Ave, Lagundi, Mexico, Pampanga", "#9b59b6"],
  ["Capas", "McArthur Hwy, Sto. Domingo, Capas, Tarlac", "#f1c40f"],
  ["Matatalaib", "McArthur Hwy, Matatalaib, Tarlac City", "#e67e22"],
  ["Concepcion", "Concepcion-Magalang Rd, Concepcion, Tarlac", "#1abc9c"],
  ["Bamban", "McArthur Hwy, Anupul, Bamban, Tarlac", "#34495e"],
].map(([name, address, color], i) => ({ id: i + 1, branch_name: `${name} Station`, branch_address: address, branch_color: color }));

let mobile = 5550101;
const user = (id, full_name, type, extra = {}) => ({
  id, full_name, user_type_id: type, branch_id: null, department_name: null,
  email: full_name.toLowerCase().replace(/[^a-z]+/g, ".") + "@kkk-demo.test",
  mobile: "0917" + String(mobile++),
  image: `storage/images/user/${id}.svg`,
  ...extra,
});
const users = [
  user(1, "Ricardo Manalo", 1),
  user(2, "Angela Cruz", 2),
  user(3, "Paolo Dizon", 2),
  user(4, "Ramon Bautista", 3, { department_name: "Maintenance" }),
  user(5, "Jerome Santos", 3, { department_name: "Maintenance" }),
  user(6, "Kristine Lim", 3, { department_name: "IT" }),
  user(7, "Liza Navarro", 3, { department_name: "Accounting" }),
  user(8, "Mark Villanueva", 3, { department_name: "Operations" }),
  user(9, "Joy Garcia", 3, { department_name: "HR" }),
  ...["Noel Aquino", "Grace Mendoza", "Dennis Reyes", "Carla Tolentino", "Arnel Pascual", "Rhea Castillo", "Jun Ocampo", "Mae Fernandez"]
    .map((n, i) => user(10 + i, n, 4, { branch_id: i + 1 })),
];
const byDept = (d) => users.filter((u) => u.department_name === d);
const stationStaff = users.filter((u) => u.user_type_id === 4);

// Ticket templates per department. Subjects respect the app's 6-30 character rule.
const T = {
  Maintenance: [
    ["Pump #3 nozzle leaking", "Nozzle on pump #3 drips after every fill-up. We placed a drip tray for now but customers are complaining about the smell."],
    ["Dispenser display blank", "The price display on dispenser 2 went blank this morning. Pump still dispenses but customers cannot see the reading."],
    ["Air compressor not working", "Tire air compressor trips the breaker as soon as it starts. Motorists are being turned away."],
    ["Canopy light busted", "Two canopy lights above lanes 1 and 2 are out. The forecourt is too dark at night."],
    ["Restroom plumbing repair", "Customer restroom sink is clogged and the flush valve keeps running."],
    ["Generator monthly check", "Monthly generator run test is due. Please schedule the technician visit."],
    ["Tank #2 calibration", "Dipstick reading and ATG reading for tank #2 are off by about 150 liters. Requesting calibration."],
    ["Repaint lane markings", "Lane markings and arrows are fading. Requesting repaint before the inspection."],
    ["Fire extinguisher refill", "Three extinguishers are past their refill date. Requesting pickup and replacement units."],
    ["Aircon in office leaking", "Office aircon is leaking water onto the cashier counter."],
  ],
  IT: [
    ["POS not printing receipts", "Receipt printer on POS 1 feeds paper but prints blank. Already replaced the paper roll."],
    ["Internet connection down", "No internet since 6AM. Card payments are offline, cash only for now."],
    ["CCTV camera 4 offline", "Camera 4 covering the cash office shows no signal on the DVR."],
    ["Card terminal error 51", "Card terminal shows error 51 on every transaction since the update last night."],
    ["Need new email account", "New cashier starts on Monday and needs an email account and POS login."],
    ["Office PC very slow", "Station office PC takes 10 minutes to boot and freezes when opening the sales report."],
  ],
  Accounting: [
    ["Cash count discrepancy", "End-of-day cash count is short by 1,250.00 compared to the POS Z-reading. Requesting review of the shift report."],
    ["Petty cash replenishment", "Petty cash fund is down to 600.00. Attached the receipts for liquidation."],
    ["Supplier invoice mismatch", "Lubricant supplier invoice does not match the delivery receipt quantities."],
    ["Fleet card billing query", "Fleet customer is disputing two transactions on their statement."],
  ],
  Operations: [
    ["Diesel delivery schedule", "We are running low on diesel. Requesting an earlier delivery than the Thursday schedule."],
    ["Request extra cashier", "Weekend volume is high. Requesting one extra cashier for Saturday and Sunday shifts."],
    ["Price board update", "New pump prices take effect tomorrow 6AM. Please confirm the updated price list."],
    ["Lubricant stock request", "Low on 1L motor oil and ATF. Requesting stock transfer."],
  ],
  HR: [
    ["Uniform request", "Requesting 4 sets of uniforms for the new pump attendants."],
    ["Payslip correction", "Overtime for the last cut-off was not reflected in two attendants' payslips."],
    ["Leave filing for July", "Submitting the leave schedule of station staff for next month for approval."],
  ],
};
const REPLIES = {
  Maintenance: [
    ["Noted. Technician will be there tomorrow morning.", "Thanks, we'll keep the area cordoned off."],
    ["Technician on site now, replacing the part.", "Okay, noted."],
    ["Done and tested. Please check and confirm.", "Confirmed working. Thank you!"],
  ],
  IT: [
    ["Can you restart the device and send a photo of the error?", "Restarted already, same error."],
    ["Remoting in now, please keep the PC on.", "Okay, it's on."],
    ["Fixed. It was a driver issue. Please test.", "Working now. Thanks!"],
  ],
  Accounting: [
    ["Please send the shift report and Z-reading.", "Sent to your email this afternoon."],
    ["Reviewed. Adjustment posted on our side.", "Received, thank you."],
  ],
  Operations: [
    ["Checking with the hauler for an earlier slot.", "Thank you, we have around 2 days of stock left."],
    ["Confirmed for tomorrow 7AM.", "Noted, we'll prepare the tank area."],
  ],
  HR: [
    ["Received. Will process this week.", "Thank you!"],
    ["Sizes please?", "Two medium, two large."],
  ],
};

const tickets = [];
const replies = [];
const audits = [];
const N = 84;
for (let i = 0; i < N; i++) {
  const dept = weighted([["Maintenance", 45], ["IT", 22], ["Accounting", 11], ["Operations", 13], ["HR", 9]]);
  const [subject, description] = pick(T[dept]);
  const f = Math.pow(rnd(), 0.8);               // 0 = start of the window, 1 = now (more recent tickets)
  const fromStation = rnd() < 0.8;
  const creator = fromStation ? pick(stationStaff) : pick(users.filter((u) => [2, 3].includes(u.user_type_id)));
  const branch_id = fromStation ? creator.branch_id : rnd() < 0.5 ? pick(branches).id : null;
  const priority = weighted([[1, 18], [2, 35], [3, 32], [4, 15]]);
  const assignee = pick(byDept(dept));
  // Older tickets are mostly done; the newest ones are still open.
  const status = f > 0.93 ? weighted([[1, 4], [2, 6]]) : f > 0.75 ? weighted([[1, 1], [2, 6], [3, 3]]) : weighted([[2, 1], [3, 12]]);
  const assignedAt = status === 1 ? null : rnd() < 0.6 ? 0 : Math.round(rnd() * 6 * HOUR);
  const maxDays = priorities.find((p) => p.id === priority).max_days;
  const t = {
    f, user_id: creator.id, assigned_to: status === 1 ? null : assignee.id, branch_id,
    for: rnd() < 0.5 ? assignee.full_name : `${dept} Team`, subject, description,
    image: null, priority, status,
    due_offset: (assignedAt ?? 0) + maxDays * DAY,
    completed_offset: status === 3 ? Math.round((0.2 + rnd() * 0.9) * maxDays * DAY) + HOUR : null,
    dept, assignedAt,
  };
  tickets.push(t);
}
tickets.sort((a, b) => a.f - b.f).forEach((t, i) => (t.id = i + 1));

for (const t of tickets) {
  const assignee = users.find((u) => u.id === t.assigned_to);
  const info = `Ticket # : ${t.id}` + (t.assignedAt === 0 && assignee ? ` and assigned to ${assignee.full_name}` : "");
  audits.push({ ticket_id: t.id, offset: 0, user_id: t.user_id, tx_type: "Created Ticket", transaction_info: info });
  if (assignee && t.assignedAt > 0) {
    audits.push({ ticket_id: t.id, offset: t.assignedAt, user_id: pick([2, 3]), tx_type: "Assigned Ticket", transaction_info: `Ticket # ${t.id} Assigned To ${assignee.full_name}` });
  }
  if (assignee) {
    const convo = REPLIES[t.dept];
    const end = t.completed_offset ?? Math.min(t.due_offset, 2 * DAY);
    const lines = t.status === 3 ? convo.flat() : convo.slice(0, Math.max(1, Math.floor(rnd() * convo.length))).flat();
    const count = t.status === 3 ? lines.length : Math.floor(rnd() * (lines.length + 1));
    for (let k = 0; k < count; k++) {
      replies.push({
        ticket_id: t.id, user_id: k % 2 === 0 ? assignee.id : t.user_id, message: lines[k], image: null,
        offset: Math.round(((t.assignedAt ?? 0) + (end - (t.assignedAt ?? 0)) * ((k + 1) / (count + 1)))),
      });
    }
  }
  if (t.status === 3) {
    audits.push({ ticket_id: t.id, offset: t.completed_offset, user_id: t.user_id, tx_type: "Closed Ticket", transaction_info: `Ticket # : ${t.id}` });
  }
  delete t.dept; delete t.assignedAt;
}
// One-time setup entries before the first ticket.
const setup = [
  ...branches.map((b) => ({ tx_type: "Created Branch", transaction_info: b.branch_name, user_id: 2 })),
  ...users.slice(1).map((u) => ({ tx_type: "Created Account", transaction_info: u.full_name, user_id: u.user_type_id === 2 ? 1 : 2 })),
].map((a, i) => ({ ...a, ticket_id: null, offset: -((40 - i * 0.3) * DAY) }));

const seed = { user_types, priorities, branches, users, tickets, replies, audits: [...setup, ...audits] };
fs.writeFileSync(path.join(here, "../src/seed.json"), JSON.stringify(seed, null, 1));

// Initials avatars (SVG) plus the generic avatar for new accounts.
const avatarDir = path.join(outDir, "storage/images/user");
fs.mkdirSync(avatarDir, { recursive: true });
const palette = ["#00a65a", "#3c8dbc", "#f39c12", "#dd4b39", "#605ca8", "#39cccc", "#d81b60", "#001f3f", "#ff851b"];
for (const u of users) {
  const initials = u.full_name.split(" ").map((p) => p[0]).slice(0, 2).join("");
  fs.writeFileSync(path.join(avatarDir, `${u.id}.svg`),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" fill="${palette[u.id % palette.length]}"/>` +
    `<text x="64" y="64" dy=".35em" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-size="52" font-weight="600" fill="#fff">${initials}</text></svg>`);
}
fs.writeFileSync(path.join(outDir, "storage/images/avatar.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" fill="#d2d6de"/>` +
  `<circle cx="64" cy="50" r="24" fill="#fff"/><path d="M20 118c4-26 22-38 44-38s40 12 44 38z" fill="#fff"/></svg>`);

console.log(`seed: ${branches.length} branches, ${users.length} users, ${tickets.length} tickets, ${replies.length} replies, ${seed.audits.length} audits`);
