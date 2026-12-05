"""Export the hospitalv3 (CodeIgniter) app as a static UI demo.

Needs the local copy running on the demo database (see hospitalv3_seed.py and
the "hospitalv3-php" entry in .claude/launch.json).

Usage:
  python -I scripts/export_hospitalv3.py <app root> <demo src dir> <out dir>
  e.g. python -I scripts/export_hospitalv3.py <scratch>/www/hospitalv3 demos/hospitalv3 public/projects/hospitalv3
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
from hospitalv3_scrub import check, scrub  # noqa: E402

BASE = "http://localhost:8095/"

# CodeIgniter page -> static file
PAGES = {
    "Login": "index.html",
    "Homepage": "homepage.html",
    "Ref_patient": "patients.html",
    "Ref_services": "services.html",
    "Ref_service_desc": "service-categories.html",
    "Users": "users.html",
    "UserGroups": "user-groups.html",
}

PLAIN_LISTS = [
    "Ref_patient", "Ref_services", "Ref_service_desc", "Users", "UserGroups",
    "Todo_list", "Ref_company_org",
]
PATIENT_LISTS = [
    "Patient_billing", "Patient_clinical", "Patient_Info", "Patient_laboratory",
    "Patient_lab_diagnostics", "Patient_medical_abstract", "Patient_medical_record",
    "Patient_nephro_order", "Patient_prescription", "Patient_visiting",
]
GETITEMS = {"Patient_billing": "patient_billing_id", "Patient_prescription": "patient_prescription_id"}

# Never publish these (real uploads / staff photos).
EXCLUDE = ("assets/laboratory/", "assets/img/user/")
# Plugins that load their own files at runtime: copy the whole folder.
WHOLE_PLUGINS = ("ckeditor",)


def opener():
    jar = http.cookiejar.CookieJar()
    return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))


def post(op, path, data=None):
    body = urllib.parse.urlencode(data or {}).encode()
    with op.open(BASE + path, body) as r:
        return r.read().decode("utf-8", "replace")


def get(op, path):
    with op.open(BASE + path) as r:
        return r.read().decode("utf-8", "replace")


def record(op):
    fx = {}

    def put(key, raw):
        fx[key.lower()] = json.loads(scrub(raw))

    for c in PLAIN_LISTS:
        try:
            put(f"{c}/list", post(op, f"{c}/transaction/list"))
        except (urllib.error.HTTPError, json.JSONDecodeError) as err:
            print(f"  skipped {c}/list: {err}")
    put("Wall_post/list", post(op, "Wall_post/transaction/list", {"limit": 100}))
    put("Wall_post/count", post(op, "Wall_post/transaction/count"))

    patients = [p["ref_patient_id"] for p in fx["ref_patient/list"]["data"]]
    for pid in patients:
        for c in PATIENT_LISTS:
            raw = post(op, f"{c}/transaction/list", {"ref_patient_id": pid})
            put(f"{c}/list?ref_patient_id={pid}", raw)
            if c in GETITEMS:
                idk = GETITEMS[c]
                for row in json.loads(raw).get("data", []):
                    rid = row[idk]
                    put(f"{c}/getitems?{idk}={rid}",
                        post(op, f"{c}/transaction/getitems", {idk: rid}))
    return fx, len(patients)


PAGE_NAMES = "|".join(map(re.escape, PAGES))


def rewrite(html):
    html = scrub(html)
    html = html.replace(BASE, "")
    # Logout and page links ("Homepage", 'Ref_patient', href="Users") -> static files.
    html = re.sub(r"(['\"])Login/transaction/logout\1", r"\1index.html\1", html)
    html = re.sub(rf"(['\"])(?:\./)?({PAGE_NAMES})(['\"#?])",
                  lambda m: m.group(1) + PAGES[m.group(2)] + m.group(3), html)
    # External scripts that only error without the original keys.
    html = re.sub(r"<script[^>]+maps\.googleapis\.com[^>]*>\s*</script>", "", html)
    return html


def inject(html):
    m = re.search(r"<script[^>]+src=\"[^\"]*jQuery-?[\d.]*(?:\.min)?\.js\"[^>]*>\s*</script>", html, re.I) \
        or re.search(r"<script[^>]+src=\"[^\"]*jquery[^\"]*\.js\"[^>]*>\s*</script>", html, re.I)
    if not m:
        raise SystemExit("jQuery script tag not found")
    tags = ('\n<script src="demo/fixtures.js"></script>'
            '\n<script src="demo/mock-api.js"></script>')
    html = html[:m.end()] + tags + html[m.end():]
    return html.replace("</head>", '<link rel="stylesheet" href="demo/demo.css">\n</head>', 1)


REF = re.compile(r"""(?:src|href)\s*=\s*["']([^"'#?]+)""", re.I)
CSS_URL = re.compile(r"""url\(\s*['"]?([^'")#?]+)""", re.I)
ASSET_STR = re.compile(r"""assets/[A-Za-z0-9_./ -]+\.(?:png|jpe?g|gif|svg|webp)""", re.I)


def local(ref):
    return not re.match(r"(?i)^(?:[a-z]+:|//|data:|javascript:)", ref) and ref.startswith("assets/")


def copy_assets(root, out, refs):
    seen, queue = set(), list(refs)
    while queue:
        rel = queue.pop().lstrip("/")
        rel = urllib.parse.unquote(rel)
        if rel in seen or rel.startswith(EXCLUDE):
            continue
        seen.add(rel)
        src = root / rel
        parts = rel.split("/")
        if len(parts) > 3 and parts[1] == "plugins" and parts[2] in WHOLE_PLUGINS:
            d = root / "assets/plugins" / parts[2]
            dst = out / "assets/plugins" / parts[2]
            if not dst.exists():
                shutil.copytree(d, dst, ignore=shutil.ignore_patterns("samples", "*.md"))
            continue
        if not src.is_file():
            print("  missing", rel)
            continue
        dst = out / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)
        if src.suffix.lower() == ".css":
            text = src.read_text("utf-8", "replace")
            for u in CSS_URL.findall(text):
                if re.match(r"(?i)^(?:[a-z]+:|//)", u):
                    continue
                if u.lower().endswith((".eot", ".svg")) and "font" in u.lower():
                    continue
                target = (Path(rel).parent / u).as_posix()
                target = str(Path(target)).replace("\\", "/")
                # normalise ../
                norm = []
                for p in target.split("/"):
                    if p == "..":
                        norm and norm.pop()
                    elif p not in ("", "."):
                        norm.append(p)
                queue.append("/".join(norm))
    return seen


def main(root, demo_src, out):
    root, demo_src, out = Path(root), Path(demo_src), Path(out)
    if out.exists():
        shutil.rmtree(out)
    (out / "demo").mkdir(parents=True)

    op = opener()
    pages = {"Login": get(op, "Login")}
    resp = json.loads(post(op, "Login/transaction/validate", {"uname": "demo", "pword": "demo"}))
    if resp.get("stat") != "success":
        raise SystemExit(f"login failed: {resp}")
    for name in PAGES:
        if name != "Login":
            pages[name] = get(op, name)

    fx, n = record(op)
    fx_text = json.dumps(fx, separators=(",", ":"), ensure_ascii=False)
    check(fx_text, "fixtures")
    (out / "demo/fixtures.js").write_text("window.HMS_FIXTURES=" + fx_text + ";\n", "utf-8")
    for f in ("mock-api.js", "demo.css"):
        shutil.copy2(demo_src / f, out / "demo" / f)

    refs = set(ASSET_STR.findall(fx_text))
    for name, html in pages.items():
        html = inject(rewrite(html))
        check(html, PAGES[name])
        (out / PAGES[name]).write_text(html, "utf-8")
        refs.update(r for r in REF.findall(html) if local(r))
        refs.update(r for r in ASSET_STR.findall(html))

    copied = copy_assets(root, out, refs)
    size = sum(f.stat().st_size for f in out.rglob("*") if f.is_file())
    print(f"{len(pages)} pages, {len(fx)} fixtures ({n} patients), "
          f"{len(copied)} asset refs, {size / 1e6:.1f} MB -> {out}")


if __name__ == "__main__":
    main(*sys.argv[1:4])
