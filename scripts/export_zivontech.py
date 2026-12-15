"""Export the Zivon Tech WordPress site (January 2023 backup) as a static demo.

Needs a local copy running at BASE on the restored backup, with outgoing requests and mail switched off.

Usage: python -I scripts/export_zivontech.py <wordpress root> demos/zivontech public/projects/zivontech
"""
import html as htmllib
import re
import shutil
import subprocess
import sys
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

root, demo, out = map(Path, sys.argv[1:4])
BASE = "http://localhost:8121"
PAGES = {"/": "index.html", "/about-us/": "about-us.html", "/referral-program/": "referral-program.html",
         "/contact-us/": "contact-us.html", "/project-name-1/": "project.html"}
# Files the scripts load on their own.
EXTRA: list[str] = [l for l in (demo / "extra-files.txt").read_text(encoding="utf-8").split() if l]
BLOCKED = re.compile(r"(?i)zivontech\.test|localhost:8121|admin@|@zivontech|anson road|079903|vecuro|themeforest|_wpnonce|\"nonce\"|maps\.google")

if out.exists():
    shutil.rmtree(out)
out.mkdir(parents=True)
assets: set[str] = set(EXTRA)


# Saved styles still carry the address of the original computer and of the theme's own preview site.
OLD_HOSTS = re.compile(r"https?://(?:zivontech\.(?:test|com)|(?:wordpress\.vecurosoft|themeforest\.vecuro)\.com(?:/wordpress)?/techbiz)(?=/wp-)")


def asset(url: str) -> str | None:
    """Local path of a site URL, or None when it is not a file of the site."""
    path = urllib.parse.unquote(re.split(r"[?#]", url)[0].replace(BASE, "")).lstrip("/")
    return path if path.startswith(("wp-content/", "wp-includes/")) and (root / path).is_file() else None


def page_link(url: str) -> str:
    url = url.replace(BASE, "")
    path, _, frag = url.partition("#")
    path = "/" + path.strip("/") + ("/" if path.strip("/") else "")
    if path.startswith("/project-name-"):
        path = "/project-name-1/"
    if path in PAGES:
        return PAGES[path] + (f"#{frag}" if frag else "")
    return "#off"


def clean(html: str) -> str:
    html = re.sub(r"<!--(?!\[if).*?-->", "", html, flags=re.S)
    # feeds, API links, emoji script, translation widget and tracking are not part of the pages
    html = re.sub(r"<link[^>]+(?:rel=['\"](?:alternate|EditURI|https://api\.w\.org/|shortlink|canonical|pingback|profile|dns-prefetch)['\"])[^>]*>", "", html)
    html = re.sub(r"<meta name=['\"](?:generator|msapplication-TileImage|robots)['\"][^>]*>", "", html)
    html = re.sub(r"<script\b[^>]*>(?:(?!</script>).)*(?:_wpemojiSettings|googletagmanager|gtranslate)(?:(?!</script>).)*</script>", "", html, flags=re.S)
    html = re.sub(r"<script type=\"speculationrules\">.*?</script>", "", html, flags=re.S)
    html = re.sub(r"\"nonce\":\"[^\"]*\"", '"nonce_off":""', html)
    html = re.sub(r"<input[^>]+type=\"hidden\"[^>]*>", "", html)
    html = re.sub(r"<iframe[^>]+maps\.google[^>]*>\s*</iframe>", '<div style="height:150px;display:flex;align-items:center;justify-content:center;border:1px solid rgba(128,145,175,.45);border-radius:6px;color:#8a9bb8;font-size:14px">Map left out of this demo</div>', html)
    # Real contact details stay out.
    html = re.sub(r"[\w.]+@zivontech\.com", "hello@example.com", html)
    html = re.sub(r"International Plaza[^<\"]*?(?:079903)", "100 Sample Road, Singapore", html)
    html = re.sub(r"Intrinsicly evisculate[^<]*|Intrinsically evisculate[^<]*", "Web, enterprise and mobile solutions that help businesses grow their brand.", html)
    html = html.replace(" &#8211; Just another WordPress site", "").replace("Immagination", "Imagination")
    html = re.sub(r"<title>.*?</title>", "<title>Zivon Tech (demo)</title>", html, flags=re.S)
    html = re.sub(r'(<form\b[^>]*?)\saction="[^"]*"', r'\1 action="#"', html)
    # The contact form script would post to WordPress; the demo answers instead.
    html = re.sub(r"<script[^>]+(?:contact-form-7|/swv/)[^>]*></script>", "", html)
    html = re.sub(r"<script[^>]*id=\"(?:contact-form-7|swv)-js-[^\"]*\"[^>]*>.*?</script>", "", html, flags=re.S)
    return html


def links(m: re.Match) -> str:
    q, url = m.group(1), htmllib.unescape(m.group(2))
    if url.startswith("#") or asset(url):
        return m.group(0)
    if url.startswith(("mailto:", "tel:")):
        return f'href={q}#{q} data-demo-off'
    if re.match(r"https?:/+(?:www\.)?zivontech\.com", url):
        return f"href={q}index.html{q}"
    if url.startswith(BASE) or url.startswith("/"):
        new = page_link(url)
        return f"href={q}#{q} data-demo-off" if new == "#off" else f"href={q}{new}{q}"
    return f"href={q}#{q} data-demo-off" if "vecuro" in url or "themeforest" in url else m.group(0)


pages = {}
for path, name in PAGES.items():
    html = clean(urllib.request.urlopen(BASE + path, timeout=120).read().decode("utf-8"))
    html = re.sub(r"<a\b[^>]*>", lambda t: re.sub(r"href=(['\"])([^'\"]*)\1", links, t.group(0)), html)
    html = re.sub(r"(?<=[\"'(])/(?=wp-content/)", BASE + "/", OLD_HOSTS.sub(BASE, html))

    def local(m: re.Match) -> str:
        a = asset(m.group(0).replace("\\/", "/"))
        if a:
            assets.add(a)
        return m.group(0)

    re.sub(re.escape(BASE) + r"/wp-(?:content|includes)/[^\s\"'()<>,&]+", local, html)
    re.sub(r"http:\\/\\/localhost:8121\\/wp-(?:content|includes)\\/[^\s\"'()<>,&]+", local, html)
    html = html.replace(BASE + "/wp-", "wp-").replace("http:\\/\\/localhost:8121\\/wp-", "wp-")
    html = html.replace("http:\\/\\/localhost:8121", "").replace(BASE, "")
    html = html.replace("http://fonts.googleapis.com", "https://fonts.googleapis.com")
    html = html.replace("</head>", '<meta name="robots" content="noindex, nofollow">\n</head>', 1)
    html = html.replace("</body>", '<script src="demo.js"></script>\n</body>', 1)
    pages[name] = html

queue, styles = [a for a in assets if a.endswith(".css")], {}
while queue:
    ref = queue.pop()
    if ref in styles:
        continue
    css = (root / ref).read_text(encoding="utf-8", errors="replace")
    css = OLD_HOSTS.sub(BASE, re.sub(r"/\*# sourceMappingURL=.*?\*/", "", css))

    def css_url(m: re.Match) -> str:
        url = m.group(1).strip("'\" ")
        if url.startswith(("data:", "#")):
            return m.group(0)
        target = asset(url) if url.startswith(("http", "/")) else asset("/" + urllib.parse.urljoin(ref, url))
        if not target:
            return m.group(0)
        if target.endswith((".eot", ".svg")) and "font" in target.lower():
            return m.group(0)
        assets.add(target)
        if target.endswith(".css"):
            queue.append(target)
        if url.startswith(("http", "/")):
            return f'url("{"../" * ref.count("/")}{target}")'
        return m.group(0)

    styles[ref] = re.sub(r"url\(([^)]+)\)", css_url, css)

renames = {}
for ref in sorted(assets):
    dst = out / ref
    dst.parent.mkdir(parents=True, exist_ok=True)
    if ref in styles:
        continue
    if not (root / ref).is_file():
        print("MISSING", ref)
        continue
    if ref.lower().endswith((".png", ".jpg", ".jpeg")) and (root / ref).stat().st_size > 60_000:
        im = Image.open(root / ref)
        im = im.convert("RGBA" if "A" in im.getbands() or "transparency" in im.info else "RGB")
        im.thumbnail((1920, 1920))
        im.save(dst.with_suffix(".webp"), "WEBP", quality=82, method=6)
        renames[ref] = str(Path(ref).with_suffix(".webp")).replace("\\", "/")
    else:
        shutil.copy(root / ref, dst)


def rename(text: str, escaped: bool = False) -> str:
    for a in sorted(renames, key=len, reverse=True):
        text = text.replace(a, renames[a]).replace(a.replace("/", "\\/"), renames[a].replace("/", "\\/"))
        text = text.replace(urllib.parse.quote(a), renames[a])
    return text


for ref, css in styles.items():
    for a, b in renames.items():
        css = re.sub(r"(?<![\w-])" + re.escape(Path(a).name), Path(b).name, css)
    (out / ref).write_text(css, encoding="utf-8")
for name, html in pages.items():
    html = rename(html)
    if m := BLOCKED.search(html):
        print("BLOCKED", name, html[max(0, m.start() - 80):m.end() + 60].replace("\n", " "))
    (out / name).write_text(html, encoding="utf-8")
shutil.copy(demo / "demo.js", out / "demo.js")
subprocess.run([sys.executable, str(Path(__file__).with_name("shorten_names.py")), str(out)], check=True)
print(len(pages), "pages,", len(assets), "files,", round(sum(f.stat().st_size for f in out.rglob("*") if f.is_file()) / 1048576, 2), "MB")
