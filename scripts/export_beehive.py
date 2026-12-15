"""Export the MyBeeHive homepage as a static demo.

Usage: python -I scripts/export_beehive.py <extracted beehive dir> demos/beehive public/projects/beehive
"""
import re
import shutil
import sys
from pathlib import Path

from PIL import Image

src, demo, out = map(Path, sys.argv[1:4])
if out.exists():
    shutil.rmtree(out)
(out / "css").mkdir(parents=True)

html = (src / "index.html").read_text(encoding="utf-8")
html = "<!DOCTYPE html>\n" + html.replace("<html>", '<html lang="en">', 1)
html = html.replace("<title>Bootstrap Example</title>", '<title>MyBeeHive (demo)</title>\n    <meta name="robots" content="noindex, nofollow" />')
html = html.replace("Behives & Components", "Beehives & Components")  # typo in the menu
html = html.replace("</head>", '    <link rel="stylesheet" href="css/demo.css" />\n  </head>', 1)
html = html.replace('<img src="images/beehive.svg" />', '<img src="images/beehive.svg" alt="MyBeeHive" />')
html = re.sub(r'(<img)(?![^>]*\balt=)([^>]*?)(/?>)', r'\1 alt=""\2\3', html)

badge = """<script>document.addEventListener('click', function (e) { var a = e.target.closest('a[href="#"]'); if (a) e.preventDefault(); });</script>
<a id="demo-badge" href="/#work" style="position:fixed;left:16px;bottom:16px;z-index:9999;padding:8px 14px;border-radius:9999px;background:rgba(17,17,17,.9);color:#fff;font:500 13px/1.2 system-ui,sans-serif;text-decoration:none">Site demo &middot; Back to portfolio</a>
<script>if (window.self !== window.top || new URLSearchParams(location.search).has('embed')) document.getElementById('demo-badge').remove();</script>
"""
html = html.replace("</body>", badge + "</body>", 1)

for ref in sorted(set(re.findall(r'src="(images/[^"]+)"', html))):
    f = src / ref
    dst = out / ref
    dst.parent.mkdir(parents=True, exist_ok=True)
    if f.suffix == ".png":
        im = Image.open(f)
        im.thumbnail((1400, 1400))
        im.save(dst.with_suffix(".webp"), "WEBP", quality=84, method=6)
        html = html.replace(f'"{ref}"', f'"{ref[:-4]}.webp"')
    else:
        shutil.copy(f, dst)

css = (src / "css/main.min.css").read_text(encoding="utf-8")
css = re.sub(r"@font-face\s*\{[^}]*\}", "", css)  # bundled fonts the page never uses
(out / "css/main.min.css").write_text(css, encoding="utf-8")
shutil.copy(demo / "demo.css", out / "css/demo.css")
(out / "index.html").write_text(html, encoding="utf-8")
print(sum(f.stat().st_size for f in out.rglob("*") if f.is_file()) // 1024, "KB")
