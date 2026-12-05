"""Export the rendered Respawnify WordPress pages into a static, UI-only demo.

Usage: python build_static.py <raw_dir> <theme_dir> <cf7_css> <out_dir>
"""
import re
import shutil
import sys
from pathlib import Path

from PIL import Image

raw_dir, theme_dir, cf7_css, out_dir = map(Path, sys.argv[1:5])
SITE = "http://respawnify.test"
THEME = f"{SITE}/wp-content/themes/respawnify-theme/"

if out_dir.exists():
    shutil.rmtree(out_dir)
out_dir.mkdir(parents=True)

pages = {
    "index.html": (raw_dir / "home.raw.html").read_text(encoding="utf-8"),
    "careers.html": (raw_dir / "careers.raw.html").read_text(encoding="utf-8"),
}

DEMO_HEAD = """<meta name="robots" content="noindex, nofollow" />
<link rel="stylesheet" href="style.css" />
<link rel="stylesheet" href="assets/css/cf7.css" />
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.css" />
<style>body{padding-bottom:56px;background:#000}</style>
"""

DEMO_FOOT = """<script defer src="https://unpkg.com/alpinejs@3.x.x/dist/cdn.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.js"></script>
<script src="assets/js/main.js"></script>
<script>
/* Static UI demo: forms are shown but never submitted. */
document.querySelectorAll('form.wpcf7-form').forEach(function (form) {
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var out = form.querySelector('.wpcf7-response-output');
    if (out) {
      out.textContent = 'This is a static UI demo. Form submissions are disabled.';
      out.removeAttribute('aria-hidden');
      out.style.display = 'block';
    }
  });
});
</script>
<a id="demo-badge" href="/#work" style="position:fixed;left:16px;bottom:16px;z-index:9999;padding:8px 14px;border-radius:9999px;background:rgba(5,5,7,.85);border:1px solid rgba(236,227,211,.25);color:#ece3d3;font:500 13px/1.2 system-ui,sans-serif;text-decoration:none;backdrop-filter:blur(6px)">UI demo &middot; Back to portfolio</a>
<script>if (window.self !== window.top || new URLSearchParams(location.search).has('embed')) document.getElementById('demo-badge').remove();</script>
"""

home_form = re.search(
    r'<div class="wpcf7 no-js" id="wpcf7-f10-o2".*?</form>\s*</div>',
    pages["index.html"], re.S,
).group(0)
home_ids = set(re.findall(r'\bid="([^"]+)"', pages["index.html"]))


def transform(name: str, html: str) -> str:
    # --- head: keep charset/viewport/title, replace the WordPress head noise ---
    head_end = html.index("</head>")
    head, body = html[:head_end], html[head_end:]
    keep = re.search(r"^.*?<title>.*?</title>", head, re.S).group(0)
    title = "Respawnify &ndash; Careers" if name == "careers.html" else "Respawnify"
    keep = re.sub(r"<title>.*?</title>", f"<title>{title} (UI demo)</title>", keep)
    html = keep + "\n" + DEMO_HEAD + body

    # --- footer: drop every WordPress/plugin script, add our own ---
    html = re.sub(r"</footer>\s*<script.*</body>", "</footer>\n" + DEMO_FOOT + "</body>", html, flags=re.S)

    # The page templates print their own footer AND call get_footer(), so every page has the
    # footer twice. Keep only the last one (footer.php).
    footers = list(re.finditer(r'[ \t]*<footer id="contact".*?</footer>\s*', html, re.S))
    for m in reversed(footers[:-1]):
        html = html[: m.start()] + html[m.end():]

    # Careers page points at a Contact Form 7 form that doesn't exist; reuse the home form.
    html = re.sub(r'<p class="wpcf7-contact-form-not-found">.*?</p>', home_form, html, flags=re.S)

    # --- URLs ---
    html = html.replace(THEME, "")
    html = re.sub(r'href="(?:' + re.escape(SITE) + r')?/careers/?"', 'href="careers.html"', html)
    html = html.replace(f'href="{SITE}/"', 'href="index.html"')
    html = re.sub(r'action="[^"]*"', 'action="#"', html)
    html = re.sub(r'<fieldset class="hidden-fields-container">.*?</fieldset>', "", html, flags=re.S)

    if name != "index.html":
        own_ids = set(re.findall(r'\bid="([^"]+)"', html))

        def fix_anchor(m):
            anchor = m.group(1)
            return f'href="index.html#{anchor}"' if anchor in home_ids and anchor not in own_ids else m.group(0)

        html = re.sub(r'href="#([\w-]+)"', fix_anchor, html)

    leftover = sorted(set(re.findall(r"respawnify\.test[^\"' )]*", html)))
    if leftover:
        print(f"WARNING {name} still references:", leftover)
    return html


for name in pages:
    pages[name] = transform(name, pages[name])

# --- assets: CSS/JS/fonts copied as-is (with the font path bug fixed) ---
(out_dir / "assets/css").mkdir(parents=True)
(out_dir / "assets/js").mkdir(parents=True)
shutil.copy(theme_dir / "style.css", out_dir / "style.css")
main_css = (theme_dir / "assets/css/main.css").read_text(encoding="utf-8")
main_css = re.sub(r'url\((["\']?)(?:\./)?assets/fonts/', r"url(\1../fonts/", main_css)
(out_dir / "assets/css/main.css").write_text(main_css, encoding="utf-8")
shutil.copy(theme_dir / "assets/js/main.js", out_dir / "assets/js/main.js")
shutil.copytree(theme_dir / "assets/fonts", out_dir / "assets/fonts", ignore=shutil.ignore_patterns("*.txt"))
shutil.copy(cf7_css, out_dir / "assets/css/cf7.css")

# --- images: copy only what the pages/JS reference, compressing the heavy ones ---
text_blobs = list(pages.values()) + [(theme_dir / "assets/js/main.js").read_text(encoding="utf-8")]
refs = sorted({m for t in text_blobs for m in re.findall(r"assets/images/[\w./-]+\.(?:png|jpe?g|svg|webp|gif)", t)})
renames = {}
for ref in refs:
    src = theme_dir / ref
    if not src.exists():
        print("MISSING image:", ref)
        continue
    dst = out_dir / ref
    dst.parent.mkdir(parents=True, exist_ok=True)
    size = src.stat().st_size
    if src.suffix.lower() in (".jpg", ".jpeg") and size > 300_000:
        im = Image.open(src).convert("RGB")
        im.thumbnail((1920, 1920))
        im.save(dst, "JPEG", quality=80, optimize=True, progressive=True)
    elif src.suffix.lower() == ".png" and size > 300_000:
        webp_ref = ref[:-4] + ".webp"
        im = Image.open(src)
        im.thumbnail((2400, 2400))
        im.save(out_dir / webp_ref, "WEBP", quality=82, method=6)
        renames[ref] = webp_ref
        dst = out_dir / webp_ref
    else:
        shutil.copy(src, dst)
    print(f"{ref}: {size/1024:.0f} KB -> {dst.stat().st_size/1024:.0f} KB")

for name, html in pages.items():
    for old, new in renames.items():
        html = html.replace(old, new)
    (out_dir / name).write_text(html, encoding="utf-8")

total = sum(f.stat().st_size for f in out_dir.rglob("*") if f.is_file())
print(f"Total demo size: {total/1024/1024:.2f} MB")
