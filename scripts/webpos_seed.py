"""Generate fictional demo data for the webposinventory (restaurant POS) portfolio demo.

Every name, address, number and amount here is made up. The real SQL dumps in the project are never
read for data; only their table structure is loaded.

Usage: python -I scripts/webpos_seed.py <seed.sql> <model.json>
  seed.sql    rows for the local CodeIgniter copy (it renders the pages and lists)
  model.json  the same stock movements and recipes, so the demo can recompute stock in the browser
Demo login (local only, used by the exporter): user "demo", password "demo".
"""
import datetime as dt
import json
import random
import sys
from pathlib import Path

rng = random.Random(20170711)
# Dates are stored against this day; the demo shifts them so the latest sales are always recent.
SEED_DAY = dt.date(2026, 12, 15)
START = dt.datetime.combine(SEED_DAY, dt.time())


def day(offset, h=8, m=0):
    return START + dt.timedelta(days=offset, hours=h, minutes=m)


def q(v):
    if v is None:
        return "NULL"
    if isinstance(v, (int, float)):
        return str(v)
    if isinstance(v, dt.datetime):
        return "'" + v.strftime("%Y-%m-%d %H:%M:%S") + "'"
    return "'" + str(v).replace("\\", "\\\\").replace("'", "''") + "'"


out = ["SET SESSION sql_mode='';", "SET NAMES utf8;"]


def insert(table, rows):
    cols = list(rows[0])
    vals = ",\n".join("(" + ",".join(q(r[c]) for c in cols) + ")" for r in rows)
    out.append(f"INSERT INTO `{table}` (`" + "`,`".join(cols) + f"`) VALUES\n{vals};")


# ---------------------------------------------------------------- company, users, references
insert("company_info", [{
    "company_id": 1, "company_name": "Sample Street Grill", "company_address": "123 Rizal Ave., Sample City",
    "email_address": "hello@example.com", "mobile_no": "0900-000-0000", "landline": "(000) 000-0000",
    "tin_no": "000-000-000-000", "tax_type_id": 2, "registered_to": "Sample Street Grill", "logo_path": "",
}])
insert("tax_types", [
    {"tax_type_id": 1, "tax_type": "Non-vat", "tax_rate": 0, "description": ""},
    {"tax_type_id": 2, "tax_type": "Vatted", "tax_rate": 12, "description": ""},
])
insert("user_groups", [
    {"user_group_id": 1, "user_group": "Super User", "user_group_desc": "Can access all features."},
    {"user_group_id": 2, "user_group": "Cashier", "user_group_desc": "Point of sale and end of batch"},
    {"user_group_id": 3, "user_group": "Stockroom", "user_group_desc": "Receiving, issuance and stock adjustment"},
])
insert("user_rights", [{"user_rights_id": g, "user_group_id": g} for g in (1, 2, 3)])
USERS = [
    (1, "demo", "Demo", "", "Administrator", 1, "avatar5.png"),
    (2, "mreyes", "Mika", "L.", "Reyes", 2, "avatar2.png"),
    (3, "jcruz", "Joel", "S.", "Cruz", 2, "avatar.png"),
    (4, "rsantos", "Rina", "P.", "Santos", 3, "avatar3.png"),
]
insert("user_accounts", [{
    "user_id": i, "user_name": u, "user_pword": "x", "user_lname": ln, "user_fname": fn, "user_mname": mn,
    "user_address": "Sample City", "user_email": f"{u}@example.com", "user_mobile": f"0900-000-000{i}",
    "user_bdate": dt.datetime(1990 + i, i, 10 + i), "user_group_id": g, "photo_path": f"assets/dist/img/{p}",
    "date_created": dt.datetime(2017, 7, 11),
} for i, u, fn, mn, ln, g, p in USERS])
# Hashed by MySQL; the other accounts can't be signed in to.
out.append("UPDATE user_accounts SET user_pword = SHA1(IF(user_name = 'demo', 'demo', UUID()));")


def refs(table, prefix, names, has_code=True):
    insert(table, [{f"{prefix}_id": i, f"{prefix}_name": n, f"{prefix}_desc": d, "date_created": day(-160)}
                   for i, (n, d) in enumerate(names, 1)])


refs("locations", "location", [("Main Kitchen", "Hot line and fryers"), ("Prep Area", "Cold prep and salads"),
                               ("Drinks Bar", "Beverages and desserts"), ("Stockroom", "Dry goods and chiller")])
refs("categories", "category", [("Burgers", "Burgers and sandwiches"), ("Rice Meals", "Served with steamed rice"),
                                ("Sides", "Fries and add-ons"), ("Drinks", "Cold drinks"), ("Desserts", "Sweets"),
                                ("Meat", "Raw meat and poultry"), ("Produce", "Fresh vegetables and fruit"),
                                ("Pantry", "Dry goods and sauces"), ("Dairy", "Milk, cheese and eggs")])
refs("brands", "brand", [("House", "Prepared in our kitchen"), ("Farm Select", "Fresh produce and meat"),
                         ("Pantry Basics", "Dry goods")])
refs("units", "unit", [("kg", "Kilogram"), ("pc", "Piece"), ("L", "Liter"), ("pack", "Pack")])
refs("units2", "unit2", [("Order", "One serving"), ("Cup", "16 oz cup"), ("Box", "Takeout box")])
refs("vendors", "vendor", [("Placeholder Farms", "Meat and produce"), ("Example Trading", "Dry goods and sauces"),
                           ("Demo Dairy Co.", "Milk, cheese and eggs")])
SUPPLIERS = ["Placeholder Farms", "Example Trading", "Demo Dairy Co."]
insert("suppliers", [{
    "supplier_id": i, "supplier_code": f"SUP-{i:03d}", "supplier_name": n, "contact_person": c,
    "address": a, "email_address": f"orders{i}@example.com", "landline": "(000) 000-0000", "mobile_no": "",
    "tax_type_id": 2,
} for i, (n, c, a) in enumerate(zip(
    SUPPLIERS, ["Ana Lopez", "Ben Torres", "Carla Diaz"],
    ["Km. 5, Placeholder Road", "45 Mabini St., Demo Town", "7 Example Blvd."]), 1)])
insert("customers", [{
    "customer_id": i, "customer_code": f"C-{i:03d}", "customer_name": n, "address": "Sample City",
    "email_address": e, "landline": "", "mobile_no": f"0900-000-01{i:02d}", "photo_path": f"assets/dist/img/{p}",
} for i, (n, e, p) in enumerate([
    ("Walk-in Customer", "", "avatar04.png"), ("Liza Garcia", "liza@example.com", "avatar2.png"),
    ("Marco Villanueva", "marco@example.com", "avatar.png"), ("Grace Tan", "grace@example.com", "avatar3.png"),
    ("Placeholder Office Catering", "office@example.com", "avatar5.png")], 1)])

# ---------------------------------------------------------------- ingredients and menu
KG, PC, L, PACK = 1, 2, 3, 4
# name: (code, unit, category, vendor, purchase cost)
ING = {
    "Beef Patty": ("ING-001", PC, 6, 1, 28), "Burger Bun": ("ING-002", PC, 8, 2, 8),
    "Cheese Slice": ("ING-003", PC, 9, 3, 7), "Bacon Strip": ("ING-004", PC, 6, 1, 12),
    "Lettuce": ("ING-005", KG, 7, 1, 140), "Tomato": ("ING-006", KG, 7, 1, 90),
    "Chicken Cut": ("ING-007", PC, 6, 1, 38), "Chicken Fillet": ("ING-008", KG, 6, 1, 260),
    "Beef Tapa": ("ING-009", KG, 6, 1, 420), "Steamed Rice": ("ING-010", KG, 8, 2, 45),
    "Egg": ("ING-011", PC, 9, 3, 8), "Potato Fries": ("ING-012", KG, 8, 2, 130),
    "Canton Noodles": ("ING-013", KG, 8, 2, 95), "Cooking Oil": ("ING-014", L, 8, 2, 110),
    "House Sauce": ("ING-015", L, 8, 2, 160), "Iced Tea Mix": ("ING-016", L, 8, 2, 60),
    "Calamansi": ("ING-017", KG, 7, 1, 85), "Evaporated Milk": ("ING-018", L, 9, 3, 105),
    "Leche Flan Slice": ("ING-019", PC, 9, 3, 30), "Ube Halaya": ("ING-020", KG, 8, 2, 240),
}
IDS = {n: i for i, n in enumerate(ING, 1)}
insert("ingredients", [{
    "ingredient_id": IDS[n], "ingredient_code": c, "ingredient_desc": n, "sale_cost": round(cost * 1.2, 2),
    "purchase_cost": cost, "tax_rate": 12, "inventory_type": "Inventory", "category_id": cat, "brand_id": 2 if cat in (6, 7) else 3,
    "unit_id": u, "vendor_id": v, "supplier_id": v, "date_created": day(-160), "created_by": 1, "bulk_qty": 1, "unit2_id": 1,
} for n, (c, u, cat, v, cost) in ING.items()])

# name: (code, price, category, unit2, recipe)
MENU = {
    "Classic Burger": ("1001", 95, 1, 1, {"Beef Patty": 1, "Burger Bun": 1, "Lettuce": .03, "Tomato": .04, "House Sauce": .02}),
    "Cheeseburger": ("1002", 115, 1, 1, {"Beef Patty": 1, "Burger Bun": 1, "Cheese Slice": 2, "Lettuce": .03, "House Sauce": .02}),
    "Bacon Double Burger": ("1003", 175, 1, 1, {"Beef Patty": 2, "Burger Bun": 1, "Cheese Slice": 2, "Bacon Strip": 3, "House Sauce": .03}),
    "Crispy Chicken Sandwich": ("1004", 135, 1, 1, {"Chicken Fillet": .15, "Burger Bun": 1, "Lettuce": .03, "Cooking Oil": .05, "House Sauce": .02}),
    "Fried Chicken, 2 pc": ("2001", 159, 2, 1, {"Chicken Cut": 2, "Steamed Rice": .2, "Cooking Oil": .08}),
    "Tapa Rice Bowl": ("2002", 149, 2, 1, {"Beef Tapa": .12, "Steamed Rice": .25, "Egg": 1, "Cooking Oil": .02}),
    "Chicken Teriyaki Bowl": ("2003", 139, 2, 1, {"Chicken Fillet": .14, "Steamed Rice": .25, "House Sauce": .04}),
    "Pancit Canton": ("2004", 89, 2, 3, {"Canton Noodles": .15, "Chicken Fillet": .05, "Cooking Oil": .03}),
    "French Fries": ("3001", 65, 3, 1, {"Potato Fries": .18, "Cooking Oil": .06}),
    "Iced Tea": ("4001", 45, 4, 2, {"Iced Tea Mix": .35}),
    "Calamansi Juice": ("4002", 49, 4, 2, {"Calamansi": .1}),
    "Halo-Halo": ("5001", 99, 5, 2, {"Evaporated Milk": .15, "Leche Flan Slice": 1, "Ube Halaya": .05}),
    "Leche Flan": ("5002", 75, 5, 1, {"Leche Flan Slice": 2}),
}
PID = {n: i for i, n in enumerate(MENU, 1)}


def vat(total):
    net = round(total / 1.12, 2)
    return net, round(total - net, 2)


def lines(prefix, parent, pid, rows, unit=True):
    """rows: (ingredient name, qty); cost lines for product, delivery, issuance and adjustment documents."""
    res = []
    for n, qty in rows:
        cost = ING[n][4]
        total = round(cost * qty, 2)
        net, tax = vat(total)
        res.append({parent: pid, "ingredient_id": IDS[n], "unit_id": ING[n][1], f"{prefix}_qty": qty,
                    f"{prefix}_discount": 0, f"{prefix}_price": cost, f"{prefix}_line_total_discount": 0,
                    f"{prefix}_line_total_price": total, f"{prefix}_tax_rate": 12, f"{prefix}_tax_amount": tax,
                    f"{prefix}_non_tax_amount": net})
    return res


def totals(items, prefix):
    return {"total_discount": 0, "total_before_tax": round(sum(i[f"{prefix}_non_tax_amount"] for i in items), 2),
            "total_tax_amount": round(sum(i[f"{prefix}_tax_amount"] for i in items), 2),
            "total_after_tax": round(sum(i[f"{prefix}_line_total_price"] for i in items), 2)}


products, recipe_rows = [], []
for n, (code, price, cat, u2, recipe) in MENU.items():
    items = lines("pin", "product_id", PID[n], recipe.items())
    recipe_rows += items
    t = totals(items, "pin")
    products.append({"product_id": PID[n], "product_code": code, "product_desc": n, "sale_cost": price,
                     "purchase_cost": t["total_after_tax"], "tax_rate": 12, "category_id": cat, "brand_id": 1,
                     "unit2_id": u2, "vendor_id": 1, "date_created": day(-150), "created_by": 1, **t})
insert("products", products)
insert("product_ingredients", recipe_rows)

# ---------------------------------------------------------------- stock documents
moves = []  # (kind, reference, date, ingredient id, qty in, qty out)


def document(table, items_table, pk, prefix, kind, rows, number, when, extra, pid):
    items = lines(prefix, pk, pid, rows)
    insert(table, [{pk: pid, **number, "date_created": when, "posted_by_user": 4, **extra, **totals(items, prefix)}])
    insert(items_table, items)
    ref = next(iter(number.values()))
    sign_in = kind in ("delivery", "adjust_in")
    for n, qty in rows:
        moves.append([kind, ref, when.date().isoformat(), IDS[n], qty if sign_in else 0, 0 if sign_in else qty])


BULK = {"Beef Patty": 120, "Burger Bun": 150, "Cheese Slice": 160, "Bacon Strip": 90, "Lettuce": 4, "Tomato": 1.5,
        "Chicken Cut": 120, "Chicken Fillet": 14, "Beef Tapa": 8, "Steamed Rice": 30, "Egg": 60, "Potato Fries": 18,
        "Canton Noodles": 8, "Cooking Oil": 9, "House Sauce": 6, "Iced Tea Mix": 24, "Calamansi": 8,
        "Evaporated Milk": 2.6, "Leche Flan Slice": 30, "Ube Halaya": .6}
pid = 0
for wk, off in enumerate((-13, -6)):
    for s in (1, 2, 3):
        pid += 1
        # Whole pieces, one decimal for kilos and liters.
        rows = [(n, round(BULK[n] * (1 if wk == 0 else .6), None if ING[n][1] == PC else 1)) for n in ING if ING[n][3] == s]
        document("delivery_invoice", "delivery_invoice_items", "dr_invoice_id", "dr", "delivery", rows,
                 {"dr_invoice_no": f"DR-{1040 + pid}"}, day(off + s // 3, 7, 30),
                 {"supplier_id": s, "remarks": ["Weekly order", "Top-up order"][wk],
                  "date_received": day(off + s // 3), "date_delivered": day(off + s // 3)}, pid)
for pid, (off, loc, sup, rows, rem) in enumerate([
    (-11, 2, 1, [("Lettuce", .5), ("Tomato", .5)], "Salad prep trial"),
    (-7, 1, 2, [("Cooking Oil", 4), ("House Sauce", .5)], "Fryer oil change"),
    (-2, 3, 3, [("Evaporated Milk", 1), ("Leche Flan Slice", 4)], "Dessert tasting")], 1):
    document("issuance", "issuance_items", "issuance_id", "is", "issuance", rows, {"issuance_no": f"IS-{200 + pid}"},
             day(off, 14), {"supplier_id": sup, "location_id": loc, "remarks": rem, "date_issued": day(off)}, pid)
for pid, (off, typ, rows, rem) in enumerate([
    (-9, "Out", [("Tomato", .4), ("Lettuce", .3)], "Spoilage"),
    (-5, "In", [("Burger Bun", 6)], "Count correction"),
    (-1, "Out", [("Egg", 4)], "Breakage")], 1):
    document("adjustment", "adjustment_items", "adjustment_id", "adj", "adjust_in" if typ == "In" else "adjust_out",
             rows, {"adjustment_no": f"ADJ-{70 + pid}"}, day(off, 18),
             {"adjustment_type": typ, "remarks": rem, "date_adjusted": day(off)}, pid)

# ---------------------------------------------------------------- sales
invoices, inv_items, payments, details, sales = [], [], [], [], []
names = list(MENU)
weights = [9, 10, 5, 7, 10, 8, 7, 5, 12, 14, 6, 6, 3]
sid = 0
for off in range(-12, 1):
    for _ in range(rng.randint(3, 5) if off else 3):
        sid += 1
        when = day(off, rng.choice([8, 9, 10] if off == 0 else [11, 12, 12, 13, 17, 18, 18, 19]), rng.randint(0, 59))
        chosen = sorted(set(rng.choices(names, weights, k=rng.randint(1, 4))), key=PID.get)
        total = 0
        sale_items = []
        for n in chosen:
            qty = rng.choice([1, 1, 1, 2, 2, 3])
            line = MENU[n][1] * qty
            net, tax = vat(line)
            total += line
            sale_items.append([PID[n], qty])
            inv_items.append({"pos_invoice_id": sid, "product_id": PID[n], "pos_qty": qty, "pos_discount": 0,
                              "pos_price": MENU[n][1], "pos_line_total_discount": 0, "pos_line_total_price": line,
                              "pos_tax_rate": 12, "pos_tax_amount": tax, "pos_non_tax_amount": net})
        net, tax = vat(total)
        cashier = 2 if when.hour < 15 else 3
        done = off < 0
        invoices.append({"pos_invoice_id": sid, "totaldiscount": 0, "before_tax": net, "tax_amount": tax,
                         "total_after_tax": total, "transaction_date": when, "user_id": cashier,
                         "customer_id": rng.choice([1, 1, 1, 2, 3, 4, 5]), "end_batch": int(done),
                         "batch_ended": day(off, 21) if done else None})
        card = rng.random() < .2
        tendered = total if card else next(b for b in (100, 200, 500, 1000, 1500, 2000, 3000) if b >= total)
        payments.append({"pos_payment_id": sid, "receipt_no": f"T1-{sid:05d}", "amount_due": total, "tendered": tendered,
                         "change": tendered - total, "pos_invoice_id": sid, "transaction_date": when})
        details.append({"pos_payment_id": sid, "method_id": 3 if card else 1, "cash_amount": 0 if card else tendered,
                        "card_amount": tendered if card else 0, "check_amount": 0, "charge_amount": 0})
        sales.append({"id": sid, "receipt": f"T1-{sid:05d}", "at": when.strftime("%Y-%m-%d %H:%M:%S"),
                      "user": cashier, "total": total, "ended": done, "items": sale_items})
insert("pos_invoice", invoices)
insert("pos_invoice_items", inv_items)
insert("pos_payment", payments)
insert("pos_payment_details", details)
insert("payment_methods", [{"method_id": i, "method_name": n} for i, n in enumerate(("Cash", "Check", "Card", "Charge"), 1)])

insert("wall_post", [
    {"wall_post_id": 1, "post_content": "Weekly meat and produce delivery arrived. Counts are posted in Receiving Stock.", "user_id": 4, "date": day(-6, 8, 10)},
    {"wall_post_id": 2, "post_content": "Fryer oil changed before the dinner rush.", "user_id": 3, "date": day(-2, 16, 45)},
    {"wall_post_id": 3, "post_content": "Please end your batch before handing over the drawer.", "user_id": 1, "date": day(-1, 20, 30)},
    {"wall_post_id": 4, "post_content": "Opening count done, drawer is ready.", "user_id": 2, "date": day(0, 7, 50)},
])

model = {
    "seedDay": SEED_DAY.isoformat(),
    "recipes": {PID[n]: {IDS[i]: qty for i, qty in r[4].items()} for n, r in MENU.items()},
    "products": {PID[n]: n for n in MENU},
    "ingredients": {IDS[n]: n for n in ING},
    "cashiers": {u[0]: " ".join(x for x in (u[2], u[3], u[4]) if x) for u in USERS},
    "moves": moves,
    "sales": sales,
}
# A demo that goes into negative stock would look broken.
left = {i: 0.0 for i in IDS.values()}
for _, _, _, i, qin, qout in moves:
    left[i] += qin - qout
for s in sales:
    for p, qty in s["items"]:
        for i, per in model["recipes"][p].items():
            left[i] -= per * qty
short = {n: round(left[i], 2) for n, i in IDS.items() if left[i] <= 0}
if short:
    raise SystemExit(f"stock goes negative: {short}")

Path(sys.argv[1]).write_text("\n".join(out), "utf-8")
Path(sys.argv[2]).write_text(json.dumps(model, separators=(",", ":")), "utf-8")
print(f"{len(MENU)} products, {len(ING)} ingredients, {len(moves)} stock moves, {len(sales)} sales, "
      f"{sum(s['total'] for s in sales):,} total; lowest stock:",
      sorted(((round(v, 2), n) for n, v in ((n, left[i]) for n, i in IDS.items())))[:5])
