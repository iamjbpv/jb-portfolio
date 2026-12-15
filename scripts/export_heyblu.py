"""Export the rendered HeyBlu public pages into a static, UI-only demo.

First render the Blade views:
  php scripts/heyblu_render.php <laravel 7 vendor dir> <heyblu source dir> <html dir>

Usage: python -I scripts/export_heyblu.py <heyblu source dir> <html dir> demos/heyblu public/projects/heyblu
"""
import base64
import io
import re
import shutil
import sys
from pathlib import Path

from PIL import Image

source, html_dir, demo_src, out_dir = map(Path, sys.argv[1:5])
public_dir = source / "public"

STYLES = ["frontend.css"]
# frontend.css is shared with the MindNation site; only these of its files are used by the HeyBlu pages.
SHARED_REFS = ("fonts/", "images/icons/", "images/heyblu/")
DROP_SCRIPTS = ("googletagmanager", "gtag(", "fbq(", "linkedin", "lintrk", "showWBQuizModal", "clamp", "js/app.js", "js/frontend.js")
HEAD = '<meta name="robots" content="noindex, nofollow">\n'
FOOT = '<script src="demo.js"></script>\n'

if out_dir.exists():
    shutil.rmtree(out_dir)
(out_dir / "css").mkdir(parents=True)
(out_dir / "js").mkdir()

assets: set[str] = set()
pages: dict[str, str] = {}

for page in sorted(html_dir.glob("*.html")):
    html = page.read_text(encoding="utf-8")
    html = re.sub(r"<!--.*?-->", "", html, flags=re.S)
    html = re.sub(r"<script\b[^>]*>.*?</script>", lambda m: "" if any(t in m.group(0) for t in DROP_SCRIPTS) else m.group(0), html, flags=re.S)
    html = re.sub(r"<noscript>.*?</noscript>", "", html, flags=re.S)
    html = re.sub(r'\s*<meta (?:name="csrf-token"|name="facebook-domain-verification"|property="og:[^"]+")[^>]*>', "", html)
    html = re.sub(r'\s*<link rel="canonical"[^>]*>', "", html)
    html = html.replace('<meta name="viewport" content="width=1200" id="viewport-desktop">', "")
    html = re.sub(r'<form class="hidden" id="localForm".*?</form>', "", html, flags=re.S)
    html = re.sub(r'<input[^>]+name="_token"[^>]*>', "", html)
    html = re.sub(r"<title>(.*?)</title>", lambda m: "<title>HeyBlu (UI demo)</title>", html, flags=re.S)
    html = re.sub(r'action="[^"]*"', 'action="#"', html)
    html = re.sub(r"<i:pgf\b.*?</i:pgf>", "", html, flags=re.S)  # Illustrator data inside the inlined icons
    # The support address comes from the server settings, so the copy has none to show.
    html = re.sub(r'<div class="col-address">.*?(?=<div class="col-footer-links">)', "", html, flags=re.S)
    html = re.sub(r'href="(?:#off|mailto:[^"]*)"', 'href="#" data-demo-off', html)
    html = re.sub(r'((?:css|js)/[\w.-]+)\?[^"]*"', r'\1"', html)
    html = re.sub(r'(src|href)="/(?=images/)', r'\1="', html)
    html = html.replace("</head>", HEAD + "</head>", 1).replace("</body>", FOOT + "</body>", 1)
    assets.update(re.findall(r'(?:src|href)="(images/[^"]+)"', html))
    pages[page.name] = html

styles: dict[str, str] = {}
for name in STYLES:
    rebuilt = html_dir / name
    css = (rebuilt if rebuilt.exists() else public_dir / "css" / name).read_text(encoding="utf-8")
    css = re.sub(r"/\*# sourceMappingURL=.*?\*/", "", css)

    def fix_url(m: re.Match) -> str:
        ref = re.split(r"[?#]", m.group(1))[0]
        if (public_dir / ref).exists() and (name != "frontend.css" or ref.startswith(SHARED_REFS)):
            assets.add(ref)
        return f'url("../{m.group(1)}")'

    styles[name] = re.sub(r"url\(['\"]?/(?!/)([^)'\"]+)['\"]*\)", fix_url, css)

def shrink_embedded(m: re.Match) -> str:
    """Re-encode a picture embedded in an SVG as webp."""
    im = Image.open(io.BytesIO(base64.b64decode(re.sub(r"\s", "", m.group(1)))))
    size = im.size
    im = im.convert("RGBA")
    im.thumbnail((1400, 1400))
    buf = io.BytesIO()
    im.save(buf, "WEBP", quality=82, method=6)
    print("embedded", size, "->", im.size)
    return "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode()



renames: dict[str, str] = {}
for ref in sorted(assets):
    src, dst = public_dir / ref, out_dir / ref
    if not src.exists():
        print("MISSING:", ref)
        continue
    dst.parent.mkdir(parents=True, exist_ok=True)
    if src.suffix.lower() == ".png" and src.stat().st_size > 60_000:
        im = Image.open(src)
        im = im.convert("RGBA" if "A" in im.getbands() or "transparency" in im.info else "RGB")
        im.thumbnail((2000, 4000))
        im.save(dst.with_suffix(".webp"), "WEBP", quality=84, method=6)
        renames[ref] = ref[:-4] + ".webp"
    elif src.suffix.lower() == ".svg" and src.stat().st_size > 250_000:
        svg = re.sub(r"data:image/(?:png|jpe?g);base64,([A-Za-z0-9+/=\s]+)", shrink_embedded, src.read_text(encoding="utf-8"))
        dst.write_text(svg, encoding="utf-8")
    else:
        shutil.copy(src, dst)


def apply_renames(text: str) -> str:
    for old in sorted(renames, key=len, reverse=True):
        text = text.replace(old, renames[old])
    return text


for name, html in pages.items():
    (out_dir / name).write_text(apply_renames(html), encoding="utf-8")
for name, css in styles.items():
    (out_dir / "css" / name).write_text(apply_renames(css), encoding="utf-8")
(out_dir / "webfonts").mkdir()  # FAQ arrows
shutil.copy(public_dir / "fonts/fa-solid-900.woff2", out_dir / "webfonts/fa-solid-900.woff2")
shutil.copy(public_dir / "js/bootstrap.min.js", out_dir / "js/bootstrap.min.js")
shutil.copy(demo_src / "demo.js", out_dir / "demo.js")

files = [f for f in out_dir.rglob("*") if f.is_file()]
print(f"{len(pages)} pages, {len(assets)} assets, {len(renames)} to webp, {sum(f.stat().st_size for f in files) / 1048576:.2f} MB")
