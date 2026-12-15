"""Export the webposinventory (CodeIgniter) restaurant POS as a static, working demo.

Needs a local copy running on the demo database (see webpos_seed.py and the "webpos-php" entry in
.claude/launch.json).

Usage:
  python -I scripts/export_webpos.py <app root> <model.json> <demo src dir> <out dir>
  e.g. python -I scripts/export_webpos.py <scratch>/www <scratch>/model.json demos/webpos public/projects/webpos
"""
import http.cookiejar
import json
import re
import shutil
import sys
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from export_hospitalv3 import ASSET_STR, REF, copy_assets, local  # noqa: E402

BASE = "http://localhost:8098/"

# CodeIgniter page -> static file
PAGES = {
    "Login": "index.html", "Homepage": "dashboard.html", "Pos": "pos.html", "Deliveries": "receiving.html",
    "Issuance": "issuance.html", "Adjustment": "adjustment.html", "Purchases": "transactions.html",
    "Ingredients": "ingredients.html", "StockCard": "stock-card.html", "RawMaterial": "raw-material.html",
    "Products": "products.html", "Customers": "customers.html", "Location": "locations.html",
    "Categories": "categories.html", "Brands": "brands.html", "Unit": "units.html", "Unit2": "serving-units.html",
    "Vendors": "vendors.html", "Users": "users.html", "UserGroups": "user-groups.html",
}
LISTS = ["Deliveries", "Issuance", "Adjustment", "Products", "Customers", "Location", "Categories", "Brands", "Unit",
         "Unit2", "Vendors", "Users", "UserGroups", "Wall_post"]
# list -> (id column, document layout or None)
DETAILS = {"Deliveries": ("dr_invoice_id", "dr"), "Issuance": ("issuance_id", "issuance"),
           "Adjustment": ("adjustment_id", "adjustment"), "Products": ("product_id", None)}

# Nothing real may end up in the demo: company and people from the old dumps, keys, hashes.
BLOCKED = re.compile(
    r"(?i)jdev|jcore|rueda|paul christian|iamjbpv|villamayor|AIza|maps\.googleapis|maliwalo|pampanga|balibago|"
    r"puregold|henry sy|0995309|0935-746|0916-603|user_pword\"\s*:|\b[0-9a-f]{40}\b"
)


def check(text, where):
    m = BLOCKED.search(text)
    if m:
        raise SystemExit(f"blocked text {m.group(0)!r} still present in {where}")


def swap(html, old, new, where):
    if old not in html:
        raise SystemExit(f"expected text not found in {where}: {old[:70]!r}")
    return html.replace(old, new)


def rewrite(name, html):
    html = html.replace("\r\n", "\n").replace(BASE, "")
    html = re.sub(r"(['\"])Login/transaction/logout\1", r"\1index.html\1", html)
    names = "|".join(map(re.escape, PAGES))
    html = re.sub(rf"((?:href\s*=\s*|location\.replace\()['\"])({names})(['\"])",
                  lambda m: m[1] + PAGES[m[2]] + m[3], html)
    html = html.replace("JCORE", "WebPOS").replace("<b>Admin</b>LTE", "<b>Web</b>POS").replace("<b>A</b>LT", "<b>W</b>P")
    if name == "Login":
        html = swap(html, "</body>", '<script>$("input[type=email], input[type=password]").attr("type", function (_, t) '
                    '{ return t === "email" ? "text" : t; }).val("demo");</script>\n</body>', name)
        return html
    # Menu: "Unit2" pointed at the Unit page, and two report links never had a page.
    html = re.sub(r'(right_unit2_view"><a href=")[^"]*("><i class="fa fa-file"></i> )Unit2', r"\1serving-units.html\2Serving Units", html)
    html = re.sub(r'\s*<li class=""><a href=""><i class="fa fa-pie-chart"></i> (?:Sales|Inventory) Reports</a></li>', "", html)
    html = html.replace("Member since Nov. ", "Member since ")
    html = html.replace("Sucessfully", "Successfully").replace("Batch Successfully ended?", "Batch successfully ended")
    # AdminLTE's sample dashboard script expects charts this app doesn't have.
    html = re.sub(r'\s*<script src="assets/dist/js/pages/dashboard\.js"></script>', "", html)
    if name == "Homepage":
        html = re.sub(r"<!-- google maps api -->.*?<script async defer.*?</script>", "", html, flags=re.S)
        html = swap(html, '<!-- <script src="assets/plugins/morris/morris.min.js"></script> -->',
                    '<script src="assets/plugins/morris/morris.min.js"></script>', name)
        html, n = re.subn(r"data: \[\s*\{y: '2015 Q1'.*?\],", "data: POS_DEMO.salesByDay(),\n      parseTime: false,", html, flags=re.S)
        if n != 1:
            raise SystemExit("sales graph data not found")
        html = swap(html, "labels: ['Item 1']", "labels: ['Sales']", name)
    html = html.replace("assets/img/loader/ajax-loader-sm.gif", "assets/loader.svg")  # never committed
    if name == "Products":
        # Opening a product's recipe read the unit from a variable that only exists in the search box code.
        head, sep, tail = html.rpartition("unit_id : suggestion.unit_id")
        if not sep or "value.ingredient_desc" not in head[-200:]:
            raise SystemExit("recipe editor code not found")
        html = head + "unit_id : value.unit_id" + swap(tail, "unit_name : suggestion.unit_name", "unit_name : value.unit_name", name)
    if name == "StockCard":
        # Sorting by reference number mixed up the running balance; keep the movements in date order.
        html = swap(html, "dt=$('#tbl_stockcard').DataTable({", "dt=$('#tbl_stockcard').DataTable({\n            \"order\": [],", name)
    if name == "RawMaterial":
        # The code and name columns were the wrong way round under their headings.
        html = swap(html, 'targets:[0],data: "ingredient_desc"', 'targets:[0],data: "ingredient_code"', name)
        html = swap(html, 'targets:[1],data: "ingredient_code"', 'targets:[1],data: "ingredient_desc"', name)
    if name == "Pos":
        # "3*" then an item: the VAT split was worked out for one piece only.
        head, sep, tail = html.partition("pos_qty : tempvalue")
        if not sep:
            raise SystemExit("quantity shortcut not found")
        tail = tail.replace("pos_non_tax_amount: net_vat", "pos_non_tax_amount: net_vat*tempvalue", 1)
        tail = tail.replace("pos_tax_amount:vat_input", "pos_tax_amount:vat_input*tempvalue", 1)
        html = head + sep + tail
        html = swap(html, "Added to Card", "added to cart", name)
        # endbatch() returns nothing, so waiting on it threw an error after the report opened.
        html, n = re.subn(r"endbatch\(\)\.done\(function\(response\)\{\s*\}\);", "endbatch();", html)
        if n != 1:
            raise SystemExit("end batch handler not found")
        html = swap(html, 'placeholder="Enter PLU or Search Item"', 'placeholder="Type a code or name, like 1001 or burger"', name)
    return html


def inject(html):
    m = re.search(r"<script[^>]+src=\"[^\"]*jquery-2[^\"]*\.js\"[^>]*>\s*</script>", html, re.I)
    if not m:
        raise SystemExit("jQuery script tag not found")
    html = html[:m.end()] + '\n<script src="demo/data.js"></script>\n<script src="demo/mock-api.js"></script>' + html[m.end():]
    return html.replace("</head>", '<link rel="stylesheet" href="demo/demo.css">\n</head>', 1)


def main(root, model, demo_src, out):
    root, demo_src, out = Path(root), Path(demo_src), Path(out)
    op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def get(path):
        with op.open(BASE + path) as r:
            return r.read().decode("utf-8", "replace")

    def post(path, data=None):
        with op.open(BASE + path, urllib.parse.urlencode(data or {}).encode()) as r:
            return r.read().decode("utf-8", "replace")

    pages = {"Login": get("Login")}
    if json.loads(post("Login/transaction/validate", {"uname": "demo", "pword": "demo"})).get("stat") != "success":
        raise SystemExit("login failed")
    pages.update({n: get(n) for n in PAGES if n != "Login"})

    data = json.loads(Path(model).read_text("utf-8"))
    data.update(lists={}, items={}, docs={})
    for c in LISTS:
        rows = json.loads(post(f"{c}/transaction/list"))["data"]
        for r in rows:
            r.pop("user_pword", None)
        data["lists"][c.lower()] = rows
        if c not in DETAILS:
            continue
        key, layout = DETAILS[c]
        for r in rows:
            data["items"][f"{c.lower()}/{r[key]}"] = json.loads(get(f"{c}/transaction/items/{r[key]}"))["data"]
            if layout:
                html = get(f"Templates/layout/{layout}/{r[key]}/print")
                body = html[html.index("<body"):]
                body = re.sub(r"</?(?:body|html)[^>]*>", "", body)
                data["docs"][f"{layout}/{r[key]}"] = re.sub(r"\s*\n\s*", "\n", body).strip()
    data["lists"]["onhand"] = json.loads(post("Ingredients/transaction/listonhand"))["data"]
    for p in data["lists"]["wall_post"]:
        p["readable"] = " " + p["date"][:16]

    if out.exists():
        shutil.rmtree(out)
    (out / "demo").mkdir(parents=True)
    text = json.dumps(data, separators=(",", ":"), ensure_ascii=False)
    check(text, "data.js")
    (out / "demo/data.js").write_text("window.POS_DEMO_DATA=" + text + ";\n", "utf-8")
    for f in ("mock-api.js", "demo.css"):
        shutil.copy2(demo_src / f, out / "demo" / f)

    refs = set(ASSET_STR.findall(text))
    for name, html in pages.items():
        html = inject(rewrite(name, html))
        check(html, PAGES[name])
        (out / PAGES[name]).write_text(html, "utf-8")
        refs.update(r for r in REF.findall(html) if local(r))
        refs.update(ASSET_STR.findall(html))
    copied = copy_assets(root, out, refs)
    size = sum(f.stat().st_size for f in out.rglob("*") if f.is_file())
    print(f"{len(pages)} pages, {len(data['lists'])} lists, {len(data['docs'])} documents, "
          f"{len(copied)} asset refs, {size / 1e6:.1f} MB -> {out}")


if __name__ == "__main__":
    main(*sys.argv[1:5])
