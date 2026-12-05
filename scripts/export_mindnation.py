"""Export the rendered MindNation homepage into a static, UI-only demo with the member tools on top.

The homepage is fetched from the local Laravel site (Laragon serves it at http://mindnation.test).
Tracking, cookie banner and the quiz popup are removed, assets are copied/downloaded next to the
page, and demos/mindnation/member-tools.{css,js} are layered over it.

Usage: python -I scripts/export_mindnation.py <laravel_public_dir> <demo_src_dir> <out_dir>
"""
import re
import shutil
import sys
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

public_dir, demo_src, out_dir = map(Path, sys.argv[1:4])
SITE = "http://mindnation.test"
S3_RE = re.compile(r"https://themindnation\.s3\.ap-southeast-1\.amazonaws\.com/([^\"'\s)]+)")

if out_dir.exists():
    shutil.rmtree(out_dir)
out_dir.mkdir(parents=True)

html = urllib.request.urlopen(SITE + "/").read().decode("utf-8")

# The web-revamp copy and image URLs live in database translations (joedixon/laravel-translation). A local
# database without that migration renders the raw keys (src="home_carousel_1"), so resolve the English
# values from the migration itself.
migration = next((public_dir.parent / "database/migrations").glob("*insert_translation_tech_1798_web_revamp.php"))
en_values = {
    m.group(1): m.group(2).replace("\\'", "'")
    for m in re.finditer(
        r"'language_id' => \$en->id,\s*'group' => 'single',\s*'key' => '([^']+)',\s*'value' => '((?:[^'\\]|\\.)*)'",
        migration.read_text(encoding="utf-8"),
    )
}
html = re.sub(r'\b(src|href)="([a-z0-9_]+)"', lambda m: f'{m.group(1)}="{en_values.get(m.group(2), m.group(2))}"', html)
raw_keys = sorted(k for k in en_values if re.search(r">\s*" + re.escape(k) + r"\s*<", html))
for k in raw_keys:
    html = re.sub(r">(\s*)" + re.escape(k) + r"(\s*)<", lambda m: f">{m.group(1)}{en_values[k]}{m.group(2)}<", html)
print(f"Resolved translation keys from {migration.name}: {len(en_values)} known, {len(raw_keys)} raw text keys fixed")
member_js = (demo_src / "member-tools.js").read_text(encoding="utf-8")

DEMO_HEAD = """<meta name="robots" content="noindex, nofollow" />
<link rel="stylesheet" href="member-tools.css" />
"""
DEMO_FOOT = """<script src="member-tools.js"></script>
"""

# --- head: drop SEO/verification/tracking meta, retitle ---
html = re.sub(r"<!--.*?-->", "", html, flags=re.S)
html = re.sub(r'\s*<meta (?:name="csrf-token"|name="facebook-domain-verification"|property="og:[^"]+")[^>]*>', "", html)
html = re.sub(r'\s*<link rel="canonical"[^>]*>', "", html)
html = re.sub(r"<title>.*?</title>", "<title>MindNation (UI demo)</title>", html, flags=re.S)
html = html.replace("</head>", DEMO_HEAD + "</head>", 1)

# --- scripts: remove analytics, cookie banner, quiz popup and the heavy bundles the homepage doesn't need ---
TRACKING = ("googletagmanager", "fbq(", "_linkedin", "lintrk", "gtag(", "cookieConsent", "showWBQuizModal")
def drop_script(m):
    tag = m.group(0)
    if any(t in tag for t in TRACKING):
        return ""
    if re.search(r'src="[^"]*/js/(?:app|frontend)\.js', tag):
        return ""
    return tag
html = re.sub(r"<script\b[^>]*>.*?</script>", drop_script, html, flags=re.S)
html = re.sub(r"<noscript>.*?</noscript>", "", html, flags=re.S)
html = re.sub(r'<img[^>]+(?:px\.ads\.linkedin\.com|facebook\.com/tr)[^>]*>', "", html)
html = html.replace("</body>", DEMO_FOOT + "</body>", 1)

# --- links and forms ---
html = re.sub(r'action="[^"]*"', 'action="#"', html)
html = re.sub(r'<input[^>]+name="_token"[^>]*>', "", html)
html = re.sub(r'href="' + re.escape(SITE) + r'/login"', 'href="#" data-demo-login', html)
html = re.sub(r'href="' + re.escape(SITE) + r'/?"', 'href="index.html"', html)

local_assets = set()
def localize(m):
    path = m.group(1).split("?")[0]
    if re.match(r"(css|js|images|fonts)/", path):
        local_assets.add(path)
        return path
    return None

def fix_attr(m):
    attr, url = m.group(1), m.group(2)
    if url.startswith(SITE + "/"):
        rel = localize(re.match(re.escape(SITE) + r"/(.*)", url))
        if rel:
            return f'{attr}="{rel}"'
        return f'href="#" data-demo-off' if attr == "href" else m.group(0)
    if attr == "href" and re.match(r"^/[a-z]", url):
        return 'href="#" data-demo-off'
    if attr == "href" and re.match(r"^https?://(?:blog\.)?mindnation\.com", url):
        return 'href="#" data-demo-off'
    return m.group(0)
html = re.sub(r'\b(href|src)="([^"]*)"', fix_attr, html)
local_assets.add("images/chat-bubble/chat-brain-icon.png")

leftover = sorted(set(re.findall(r"mindnation\.test[^\"' )]*", html)))
if leftover:
    print("WARNING still references:", leftover)

# --- CSS: make root-relative urls relative to css/, copy what exists ---
css = (public_dir / "css/frontend.css").read_text(encoding="utf-8")
css_refs = set()
def fix_css_url(m):
    q, path = m.group(1), m.group(2)
    clean = re.split(r"[?#]", path)[0]
    css_refs.add(clean)
    suffix = path[len(clean):]
    return f"url({q}../{clean}{suffix}"
css = re.sub(r"url\((['\"]?)/(?!/)([^)'\"]+)", fix_css_url, css)
(out_dir / "css").mkdir(parents=True)
(out_dir / "css/frontend.css").write_text(css, encoding="utf-8")
for ref in sorted(css_refs):
    src = public_dir / ref
    if not src.exists():
        continue
    # Legacy font formats (.eot/.svg) are never picked by current browsers; woff2/woff/ttf cover them.
    if ref.startswith("fonts/") and src.suffix.lower() in (".eot", ".svg"):
        continue
    (out_dir / ref).parent.mkdir(parents=True, exist_ok=True)
    shutil.copy(src, out_dir / ref)
local_assets.discard("css/frontend.css")

# --- local images/js referenced by the page ---
renames = {}
for ref in sorted(local_assets):
    src = public_dir / ref
    if not src.exists():
        print("MISSING local:", ref)
        continue
    dst = out_dir / ref
    dst.parent.mkdir(parents=True, exist_ok=True)
    if src.suffix.lower() == ".png" and src.stat().st_size > 300_000:
        webp = ref[:-4] + ".webp"
        im = Image.open(src)
        im.thumbnail((2000, 2000))
        im.save(out_dir / webp, "WEBP", quality=82, method=6)
        renames[ref] = webp
    else:
        shutil.copy(src, dst)

# --- remote images (page + member tools): download into remote/, keeping the S3 key as the path ---
# member-tools.js builds its URLs from S3/MB base constants, so collect those keys and point the
# base at the local copy instead.
S3_BASE = "https://themindnation.s3.ap-southeast-1.amazonaws.com/"
def remote_name(key: str) -> str:
    return "remote/" + urllib.parse.unquote(key)

remote = {}
for m in S3_RE.finditer(html):
    remote[m.group(0)] = m.group(1)
js_prefixes = {"S3": "assets/", "MB": "assets/member-profile/microbreaks/"}
for m in re.finditer(r"\b(S3|MB) \+ '([^']+)'", member_js):
    key = js_prefixes[m.group(1)] + m.group(2)
    if not key.endswith("/"):
        remote[S3_BASE + key] = key
for m in S3_RE.finditer(member_js):
    if not m.group(0).endswith("/"):
        remote[m.group(0)] = m.group(1)
member_js = member_js.replace(f"'{S3_BASE}assets/'", "'remote/assets/'")
for url, key in sorted(remote.items()):
    rel = remote_name(key)
    dst = out_dir / rel
    dst.parent.mkdir(parents=True, exist_ok=True)
    try:
        data = urllib.request.urlopen(url.replace(" ", "%20")).read()
    except Exception as e:  # noqa: BLE001
        print("MISSING remote:", url, e)
        continue
    dst.write_bytes(data)
    if dst.suffix.lower() == ".png" and len(data) > 300_000 and url in html:
        webp = rel[:-4] + ".webp"
        im = Image.open(dst)
        im.thumbnail((2000, 2000))
        im.save(out_dir / webp, "WEBP", quality=82, method=6)
        dst.unlink()
        rel = webp
    renames[url] = rel

def apply_renames(text: str) -> str:
    for old in sorted(renames, key=len, reverse=True):
        text = text.replace(old, renames[old])
    return text

(out_dir / "index.html").write_text(apply_renames(html), encoding="utf-8")
(out_dir / "member-tools.js").write_text(apply_renames(member_js), encoding="utf-8")
shutil.copy(demo_src / "member-tools.css", out_dir / "member-tools.css")

total = sum(f.stat().st_size for f in out_dir.rglob("*") if f.is_file())
print(f"Remote images: {len(remote)}  Local assets: {len(local_assets)}  CSS refs: {len(css_refs)}")
print(f"Total demo size: {total/1024/1024:.2f} MB")
