"""Export the BlkOwnedShops site (Laravel and React) as a static demo with made-up businesses.

The public pages are rendered with the real Blade templates, and the site's own compiled React bundle runs on top.
demos/blackownedshop/demo.js answers its requests in the browser.

Usage:
  python -I scripts/export_blackownedshop.py <repo clone> <laravel 7 vendor dir> <php.exe> <work dir> public/projects/blackownedshop
"""
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))
from blackownedshop_seed import build  # noqa: E402

ROOT = "/projects/blackownedshop"
DEMO = HERE.parent / "demos/blackownedshop"
LEAFLET = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min"
CHUNKS = ("2", "3")  # login and register screens; the signed-in portal is not part of the demo

# Keys and tokens hard-coded in the repo, the old domain, and outside forms must not reach the demo.
BLOCKED = re.compile(r"aOJ2uw|ROx7K5|aymU6q|eyJhbGci|here\.com|hereapi|blkownedshops\.com|typeform|facebook\.com|instagram\.com|Lorem|Ultricies")

# Template fixes: (file, old, new)
TEMPLATE_FIXES = [
    # A 4 star review showed 5 stars.
    ("business/rate-review.blade.php", "@if($review->quality >= $i)", "@if($review->quality > $i)"),
    # Every amenity had the car icon; the design had one for each.
    ("business/amenities.blade.php", '<i class="fas fa-car mr-1"></i>\n                <span>{{$amenities->name}}</span>',
     '<i class="{{$amenities->icon}} mr-1"></i>\n                <span>{{$amenities->name}}</span>'),
    # The categories under this banner are there.
    ("resource.blade.php", '$extra_title = "Coming Soon";', ""),
    ("resource.blade.php", "help Black an Businesses grow and suceeed", "help Black businesses grow and succeed"),
]
# Text fixes on the finished pages and bundle
TEXT_FIXES = [
    ("Upload Your Reciept", "Upload Your Receipt"), ("Upload Recipe File", "Upload Receipt File"), ("your  reciept", "your receipt"),
    ("move forwards", "move forward"),
    ("contact@blkownedshops.com", "contact@example.com"), ("support@blkownedshops.com", "support@example.com"),
]
FILLER = re.compile(r"Ultricies integer quis auctor.*?vestibulum mattis\.", re.S)


def swap(text, old, new, where, count=None):
    n = text.count(old)
    if not n or (count and n != count):
        raise SystemExit(f"{where}: expected {count or 'some'} of {old[:60]!r}, found {n}")
    return text.replace(old, new)


def page_url(url):
    """/business/x -> /projects/blackownedshop/business/x.html"""
    path, hash_, frag = url.partition("#")
    path, q, query = path.partition("?")
    path = path.strip("/")
    return f"{ROOT}/{path or 'index'}.html{q}{query}{hash_}{frag}"


def rewrite_html(html, where):
    html = re.sub(r"<!--.*?-->", "", html, flags=re.S)
    html = html.replace("\\/", "/")  # paths inside the embedded JSON
    html = re.sub(r"<script>\s*\(function\(\) \{ var qs,js.*?</script>", "", html, flags=re.S)  # typeform popup
    html = re.sub(r'href="https://form\.typeform\.com/[^"]*"(?: data-mode="popup")?', 'href="/portal#/register"', html)
    html = html.replace("typeform-share ", "")
    html = re.sub(r'href="https://www\.(?:facebook|instagram)\.com/[^"]*" target="_blank"', 'href="#"', html)
    html = html.replace('href="#" target="_blank"', 'href="#"')
    # One small keyless map script instead of the HERE scripts.
    had_map = "js.api.here.com" in html
    html = re.sub(r'\s*<script[^>]+js\.api\.here\.com[^>]*></script>|\s*<link[^>]+js\.api\.here\.com[^>]*>', "", html)
    html = FILLER.sub("Plain guides from people who run shops of their own.", html)
    # Page links. The footer's are relative, so they broke on inner pages.
    pages = r"search|learn|about|resource|contact-us|portal|business"
    html = re.sub(rf'(href|action)="(/|/?(?:{pages})(?:[/?#][^"]*)?|/#[^"]*)"', lambda m: f'{m[1]}="{page_url(m[2])}"', html)
    html = re.sub(r"""(["'(])/(images|css|js|fonts)/""", rf"\1{ROOT}/\2/", html)
    for old, new in TEXT_FIXES:
        html = html.replace(old, new)
    head = f'<link rel="stylesheet" href="{ROOT}/demo/demo.css">\n'
    if had_map:
        head += f'<link rel="stylesheet" href="{LEAFLET}.css">\n<script src="{LEAFLET}.js" defer></script>\n'
    head += f'<script src="{ROOT}/demo/data.js" defer></script>\n<script src="{ROOT}/demo/demo.js" defer></script>\n'
    tag = f'<script src="{ROOT}/js/app.js" defer></script>'
    return swap(html, tag, head + tag, where, 1)


def rewrite_js(js, name):
    js = re.sub(r"""apikey: "[^"]+\"""", 'apikey: ""', js)
    js = re.sub(r"Bearer aym\w+", "", js)
    # The repo holds a development build; keep React's developer warnings out of the visitor's console.
    js = js.replace("Function.prototype.apply.call(console[level], console, argsWithFormat);", "")
    js = re.sub(r"""(["'`])/images/""", rf"\1{ROOT}/images/", js)
    js = re.sub(r"""(["'`])images/(icons|resource)/""", rf"\1{ROOT}/images/\2/", js)
    for old, new in TEXT_FIXES:
        js = js.replace(old, new)
    home = re.sub(r"""window\.location\.href = ["']/["']""", f'window.location.href = "{ROOT}/index.html"', js)
    if name != "app.js":
        return home
    js = home
    js = swap(js, '__webpack_require__.p = "/"', f'__webpack_require__.p = "{ROOT}/js/"', name, 1)
    js = swap(js, "href: '/business/' + item.slug", f"href: '{ROOT}/business/' + item.slug + '.html'", name, 2)
    js = swap(js, """<a href="/business/' + item.slug + '">""", f"""<a href="{ROOT}/business/' + item.slug + '.html">""", name, 1)
    js = swap(js, "href: '/search/?cat='", f"href: '{ROOT}/search.html?cat='", name, 1)
    js = swap(js, 'href: "/portal"', f'href: "{ROOT}/portal.html"', name, 2)
    # Subscribe sat inside a link to the search page, so it left before the thank-you showed.
    js = swap(js, 'href: "/search"', "href: undefined", name, 1)
    js = js.replace("https://blkownedshops.com/portal/", f"{ROOT}/portal.html")
    return js


def minify(src, dst, work):
    script = work / "minify.js"
    script.write_text(
        "const {minify}=require(process.argv[2]);const fs=require('fs');"
        "minify(fs.readFileSync(process.argv[3],'utf8'),{compress:{drop_console:true},format:{comments:false}})"
        ".then(r=>fs.writeFileSync(process.argv[4],r.code)).catch(e=>{console.error(e);process.exit(1)})", "utf-8")
    subprocess.run(["node", str(script), str(HERE.parent / "node_modules/next/dist/compiled/terser"), str(src), str(dst)], check=True)


def logo(initials, color):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="60" fill="#fff"/>'
            f'<circle cx="60" cy="60" r="52" fill="{color}"/><text x="60" y="77" font-family="Georgia,serif" font-size="46" '
            f'font-weight="700" fill="#fff" text-anchor="middle">{initials}</text></svg>')


def main(repo, vendor, php, work, out):
    repo, work, out = Path(repo), Path(work), Path(out)
    public = repo / "public"
    for d in (work / "views", work / "cache", work / "html"):
        shutil.rmtree(d, ignore_errors=True)
    shutil.copytree(repo / "resources/views", work / "views")
    (work / "cache").mkdir()
    for file, old, new in TEMPLATE_FIXES:
        p = work / "views" / file
        text = re.sub(r"<!--.*?-->", "", p.read_text("utf-8").replace("\r\n", "\n"), flags=re.S)
        if file.startswith("business/amenities"):
            old, new = (re.sub(r"\s+", " ", s) for s in (old, new))
            text = re.sub(r"\s+", " ", text)
        p.write_text(swap(text, old, new, file, 1), "utf-8")

    data = build(ROOT)
    (work / "data.json").write_text(json.dumps(data), "utf-8")
    subprocess.run([php, str(HERE / "blackownedshop_render.php"), vendor, str(work / "views"), str(work / "cache"),
                    str(work / "data.json"), str(work / "html")], check=True)

    texts = {}
    for f in (work / "html").rglob("*.html"):
        name = f.relative_to(work / "html").as_posix()
        texts[name] = rewrite_html(f.read_text("utf-8"), name)
    texts["js/app.js"] = rewrite_js((public / "js/app.js").read_text("utf-8"), "app.js")
    for c in CHUNKS:
        texts[f"js/{c}.js"] = rewrite_js((public / f"{c}.js").read_text("utf-8"), c)
    css = (public / "css/app.css").read_text("utf-8")
    # Files the stylesheet names but the repo never had.
    css = re.sub(r"@font-face\s*\{[^}]*CaslonCP[^}]*\}", "", css)
    css = re.sub(r"""url\(["']?/images/resource/resource-banner\.png["']?\)""", "none", css)
    texts["css/app.css"] = re.sub(r"""(url\(["']?)/(images|fonts)/""", rf"\1{ROOT}/\2/", css)
    slim = {"categories": data["categories"], "businesses": [
        {k: b[k] for k in ("id", "category_id", "name", "slug", "logo", "address", "telephone_number", "latitude", "longitude",
                           "reviews_count", "reviews_total_rating")} | {"gallery": b["gallery"][:1]} for b in data["businesses"]]}
    texts["demo/data.js"] = "window.BOS_DEMO_DATA=" + json.dumps(slim, separators=(",", ":"), ensure_ascii=False) + ";\n"

    # Copy what the pages use. Photos become WebP, at most 1920 wide.
    if out.exists():
        shutil.rmtree(out)
    everything = "\n".join(texts.values())
    renamed, missing = {}, []
    for ref in sorted(set(re.findall(rf"{ROOT}/((?:images|fonts)/[^\"'`)?#&;]+\.\w+)", everything))):
        src = public / ref
        if ref.startswith("images/logos/"):
            continue
        if not src.exists():
            missing.append(ref)
            continue
        dst = out / ref
        dst.parent.mkdir(parents=True, exist_ok=True)
        if src.suffix.lower() in (".png", ".jpg") and src.stat().st_size > 40_000:
            im = Image.open(src)
            im = im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") else "RGB")
            im.thumbnail((1920, 1600))
            # One name per source file, so a.png and a.jpg cannot collide.
            new = re.sub(r"@2x|\.(png|jpg)$", "", ref) + ("-2x" if "@2x" in ref else "") + ".webp"
            im.save(out / new, quality=80, method=6)
            renamed[ref] = new
        else:
            shutil.copy2(src, dst)
    for slug, (initials, color) in data["logos"].items():
        p = out / f"images/logos/{slug}.svg"
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(logo(initials, color), "utf-8")

    for name, text in texts.items():
        for old, new in renamed.items():
            text = text.replace(f"{ROOT}/{old}", f"{ROOT}/{new}")
        if m := BLOCKED.search(text):
            raise SystemExit(f"blocked text {m[0]!r} in {name}: {text[max(0, m.start() - 80):m.end() + 40]!r}")
        p = out / name
        p.parent.mkdir(parents=True, exist_ok=True)
        if name.startswith("js/"):
            raw = work / Path(name).name
            raw.write_text(text, "utf-8")
            minify(raw, p, work)
        else:
            p.write_text(text, "utf-8")
    for f in ("demo.js", "demo.css"):
        shutil.copy2(DEMO / f, out / "demo" / f)
    if missing:
        print("missing:", *missing, sep="\n  ")
    size = sum(f.stat().st_size for f in out.rglob("*") if f.is_file())
    print(f"{sum(n.endswith('.html') for n in texts)} pages, {size / 1e6:.1f} MB -> {out}")


if __name__ == "__main__":
    main(*sys.argv[1:6])
