"""Export the locally running FMFS (Anti-Human Trafficking Intelligence Initiative) WordPress
site into a static demo that the portfolio serves from public/projects/fmfs/.

The WordPress install must be running (see the "fmfs-wordpress" entry in .claude/launch.json).

Usage: python export_fmfs.py <wp_root> <theme_images_dir> <out_dir>

  wp_root           the local WordPress folder (files are copied from here)
  theme_images_dir  the theme's resources/assets/images folder (stand-ins for lost uploads)
  out_dir           e.g. public/projects/fmfs
"""
import json
import posixpath
import re
import shutil
import sys
import urllib.error
import urllib.parse
import urllib.request
from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

wp_root, theme_images, out_dir = map(Path, sys.argv[1:4])
SITE = "http://localhost:8091"
HOST = urllib.parse.urlsplit(SITE).netloc

ASSET_EXT = r"(?:css|js|png|jpe?g|gif|svg|webp|ico|woff2?|ttf|eot|otf|mp4)"
SKIP_PATHS = ("/wp-json", "/wp-admin", "/wp-login", "/xmlrpc", "/feed", "/comments/feed", "/wp-content", "/wp-includes")


# --------------------------------------------------------------------------- fetching
def fetch(url: str, data: dict | None = None) -> tuple[int, str, str]:
    body = urllib.parse.urlencode(data).encode() if data is not None else None
    req = urllib.request.Request(url, data=body, headers={"User-Agent": "static-export"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            body = r.read().decode("utf-8")
            # Post content still hard-codes the old staging host; treat it as this site.
            body = re.sub(r"https?:(\\?/\\?/)desktopsondemand\.com\\?/fmfs-staging", lambda m: SITE.replace("//", m.group(1)), body)
            # A hot-linked image that is gone from acfcs.org; it gets the same stand-in as our copy.
            body = body.replace("https://www.acfcs.org/wp-content/uploads/2020/01/Human-Trafficking-Awareness-Month-Jan.-2020-final.jpg",
                                SITE + "/wp-content/uploads/2020/01/Human-Trafficking-Awareness-Month-Jan.-2020-final.jpg")
            return r.status, r.geturl(), body
    except urllib.error.HTTPError as e:
        return e.code, url, ""


def norm(url: str) -> str | None:
    """Canonical key for an internal page URL, or None if it isn't a crawlable page."""
    parts = urllib.parse.urlsplit(urllib.parse.urljoin(SITE + "/", url))
    query = urllib.parse.parse_qs(parts.query)
    if parts.netloc != HOST or (query and set(query) != {"cp_name"}):
        return None
    path = parts.path
    if any(path.startswith(p) for p in SKIP_PATHS) or re.search(r"(?:/feed/?|\.\w{2,4})$", path):
        return None
    key = "/" + path.strip("/")
    return key + ("?cp_name=" + query["cp_name"][0] if query else "")


def page_name(key: str) -> str:
    if "?cp_name=" in key:  # News & Events filter tabs
        base, cp = key.split("?cp_name=")
        return f"{page_name(base)[:-5]}-{cp.replace('_custom', '')}.html"
    if key == "/":
        return "index.html"
    segs = key.strip("/").split("/")
    if re.fullmatch(r"\d{4}", segs[0]):  # /2020/01/19/slug -> blog-slug
        return f"blog-{segs[-1]}.html"
    if segs[0] == "our_partners":
        return f"partner-{segs[-1]}.html"
    return "-".join(segs) + ".html"


# Crawl every internal page reachable from the homepage.
pages: dict[str, str] = {}  # key -> raw html
dead: set[str] = set()
queue = deque(["/"])
seen = {"/"}
while queue:
    key = queue.popleft()
    path, _, qs = key.partition("?")
    status, final, html = fetch(SITE + (path if path == "/" else path + "/") + ("?" + qs if qs else ""))
    if status != 200 or norm(final) != key and norm(final) in pages:
        dead.add(key)
        print(f"skip {key} ({status})")
        continue
    pages[key] = html
    for href in re.findall(r'href=["\']([^"\'#]+)', html):
        k = norm(href)
        if k and k not in seen:
            seen.add(k)
            queue.append(k)
print(f"crawled {len(pages)} pages")
names = {k: page_name(k) for k in pages}


# --------------------------------------------------------------------------- AJAX snapshots
# The theme's "load more" buttons POST to admin-ajax.php and the homepage media slider reads the
# REST API. Record those responses so a small shim can replay them in the static build.
ajax: dict[str, str] = {}
for html in pages.values():
    for btn in re.finditer(r'<button[^>]*class="[^"]*(load-more-posts|load-more-events-news-media)[^"]*"[^>]*>', html):
        tag = btn.group(0)
        attr = lambda n: (re.search(rf'data-{n}="([^"]*)"', tag) or [None, ""])[1]
        action = "load_more_blogs" if btn.group(1) == "load-more-posts" else "load_more_events_news_media"
        offset = int(attr("offset") or 9)
        while True:
            data = {"action": action, "offset": offset, "post_type": attr("post-type"), "cat": attr("cat"), "search": attr("search")}
            _, _, resp = fetch(SITE + "/wp-admin/admin-ajax.php", data)
            key = "|".join(str(data[k]) for k in ("action", "offset", "post_type", "cat", "search"))
            ajax[key] = resp.strip()
            if not resp.strip() or offset > 200:
                break
            offset += 9

_, _, media_json = fetch(SITE + "/wp-json/wp/v2/media_custom?_embed")
media = [
    {
        "title": {"rendered": m["title"]["rendered"]},
        "content": {"rendered": m["content"]["rendered"]},
        "ACF": m.get("ACF", {}),
        "_embedded": {"wp:featuredmedia": [{"source_url": m["_embedded"]["wp:featuredmedia"][0]["source_url"]}]},
    }
    for m in json.loads(media_json)
]


# --------------------------------------------------------------------------- missing uploads
# The original wp-content/uploads folder is gone. Most files were restored from the theme's design
# assets; the rest get the closest design asset or a generated wordmark / initials avatar.
STAND_INS = {
    "2020/02/front.jpg": "home/hero-banner-bg.jpg",
    "2020/02/Optimized-david-rodrigues-oo3teQgOmWI-unsplash.jpg": "home/cta-bg.jpg",
    "2020/02/Optimized-Woman-in-City-square.jpg": "about-us/about-us-banner.jpg",
    "2019/12/images.png": "about-us/about-attii.jpg",
    "2019/12/contact-us-banner1.jpg": "contact-us/contact-us-banner.jpg",
    "2020/02/PR-Newswire_ATII-Image_Logo.jpg": "contact-us/contac-us-img.jpg",
    "2020/01/CIPHERTRACE-DEFENDERS-LEAGUE-UNITE.jpg": "news-and-events/media-2.jpg",
    "2020/02/Human-Trafficking-Crypto-AML-Jan.-2020.jpg": "news-and-events/news-1.jpg",
    "2020/01/Human-Trafficking-Awareness-Month-Jan.-2020-final.jpg": "news-and-events/news-3.jpg",
    "2020/01/aaron-blanco-tejedor-yH18lOSaZVQ-unsplash-scaled.jpg": "news-and-events/news-4.jpg",
    "2020/01/photodune-6680079-financial-crime-cropped-300x251-1.jpg": "frontpage/news-img.jpg",
    "2020/01/pressrelease_367235_1575490508.jpg": "blog/blog-5.jpg",
    "2019/12/HT-Risk-Data_Nomino-and-ATII.png": "resources-and-education/resources-2.jpg",
    "2019/12/Manchester_ATII-Brand.jpg": "resources-and-education/resources-3.jpg",
    "2020/01/blog-banner_ATII_featured-1024x541.jpg": "blog/blog-banner.jpg",
    # uncaptioned figures inside blog articles
    "2020/01/organ-harvesting-figure-a.png": "blog/blog-6.jpg",
    "2020/01/organ-harvesting-figure-b.png": "blog/blog-7.jpg",
    "2020/01/organ-harvesting-figure-c.png": "blog/blog-8.jpg",
    "2020/02/Picture1.png": "blog/blog-9.jpg",
    "2020/02/Picture2.png": "blog/blog-4.jpg",
    "2020/01/740_aHR0cHM6Ly9zMy5jb2ludGVsZWdyYXBoLmNvbS9zdG9yYWdlL3VwbG9hZHMvdmlldy84NjY2NzUzYTQzNjc1YzE3NGQwNWNkMGI5MDcyOTRjMC5qcGc.png": "frontpage/blog2.jpg",
}
WORDMARKS = {  # partner logos -> plain text wordmark
    "2019/12/cf-cs-1.png": "ACFCS",
    "2019/12/kpn-1.png": "KPN Consulting",
    "2020/01/Manchester-CF.png": "Manchester CF",
    "2019/12/xmode.jpg": "X-Mode Social",
    "2020/01/Siren-small_V1.1.png": "Siren",
}
AVATARS = {"2020/01/Celia-De-Benedetti.png": "CB", "2020/02/Alma-angotti.png": "AA"}


def font(size: int):
    for f in ("arialbd.ttf", "DejaVuSans-Bold.ttf"):
        try:
            return ImageFont.truetype(f, size)
        except OSError:
            pass
    return ImageFont.load_default()


def wordmark(text: str, dest: Path):
    img = Image.new("RGB", (600, 300), "white")
    d = ImageDraw.Draw(img)
    f = font(56 if len(text) < 10 else 44)
    w, h = d.textbbox((0, 0), text, font=f)[2:]
    d.text(((600 - w) / 2, (300 - h) / 2), text, font=f, fill="#333333")
    img.save(dest, quality=90)


def avatar(initials: str, dest: Path):
    img = Image.new("RGB", (600, 600), "#d9d9d9")
    d = ImageDraw.Draw(img)
    f = font(180)
    w, h = d.textbbox((0, 0), initials, font=f)[2:]
    d.text(((600 - w) / 2, (600 - h) / 2 - 20), initials, font=f, fill="#8a8a8a")
    img.save(dest)


# --------------------------------------------------------------------------- page rewriting
DEMO_HEAD = '<meta name="robots" content="noindex, nofollow" />\n'
DEMO_FOOT = """<script>
/* Static demo: forms are shown but never submitted. */
document.querySelectorAll('form').forEach(function (form) {
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var out = form.querySelector('.wpcf7-response-output');
    if (out) {
      out.textContent = 'This is a static demo. Form submissions are disabled.';
      out.removeAttribute('aria-hidden');
      out.style.display = 'block';
    } else {
      alert('This is a static demo. Search and forms are disabled.');
    }
  });
});
</script>
<a id="static-demo-pill" href="/#work" style="position:fixed;left:16px;bottom:16px;z-index:9999;padding:8px 14px;border-radius:9999px;background:rgba(20,20,20,.88);border:1px solid rgba(255,255,255,.25);color:#fff;font:500 13px/1.2 system-ui,sans-serif;text-decoration:none;backdrop-filter:blur(6px)">Static demo &middot; Back to portfolio</a>
<script>if (/[?&]capture/.test(location.search)) document.getElementById('static-demo-pill').remove();</script>
"""

assets: set[str] = set()  # site-relative paths ("wp-content/...") to copy


def rewrite_urls(html: str, page_hrefs: bool = True) -> str:
    # Responsive variants were never restored; originals only.
    html = re.sub(r'\s(?:srcset|sizes)="[^"]*"', "", html)

    if page_hrefs:
        def fix_href(m):
            q, url = m.group(1), m.group(2)
            frag = ""
            if "#" in url:
                url, frag = url.split("#", 1)
                frag = "#" + frag
            if not url or (url == "/" and frag == "#work"):
                return m.group(0)  # same-page anchor, or the demo pill's link back to the portfolio
            k = norm(url)
            if k in names:
                return f"href={q}{names[k]}{frag}{q}"
            if k is not None or url.startswith(SITE + "/wp-json") or "xmlrpc" in url:
                return f"href={q}#{q}"  # internal page that doesn't exist (e.g. /appointment)
            return m.group(0)

        html = re.sub(r'href=(["\'])([^"\']*)\1', fix_href, html)

    # Assets: absolute or root-relative -> relative to the export root.
    def fix_asset(m):
        path = m.group(1)
        assets.add(urllib.parse.unquote(path))
        return path

    html = re.sub(r"(?:" + re.escape(SITE) + r"/|(?<=[\"'(])/)((?:wp-content|wp-includes)/[^\"'?)\s]+\." + ASSET_EXT + r")(?:\?ver=[\w.-]+)?", fix_asset, html)
    html = re.sub(r'action="[^"]*"', 'action="#"', html)
    html = html.replace(SITE + "/wp-admin/admin-ajax.php", "wp-admin/admin-ajax.php")
    html = html.replace(f'data-siteurl="{SITE}"', 'data-siteurl=""')
    # Anything still pointing at the local server (e.g. share-on-Twitter links) goes nowhere.
    html = re.sub(r'href="[^"]*' + re.escape(HOST) + r'[^"]*"', 'href="#"', html)
    html = re.sub(r'href="[^"]*' + re.escape(urllib.parse.quote(SITE, safe="")) + r'[^"]*"', 'href="#"', html)
    return html


HEAD_JUNK = [
    r"<link rel=['\"]dns-prefetch['\"][^>]*>\s*",
    r"<link rel=\"alternate\"[^>]*>\s*",
    r"<link rel=\"(?:https://api\.w\.org/|EditURI|canonical)\"[^>]*>\s*",
    r"<link rel='shortlink'[^>]*>\s*",
    r"<meta name=\"generator\"[^>]*>\s*",
    r"<script type=\"speculationrules\">.*?</script>\s*",
    r"<script id=\"wp-emoji-settings\".*?</script>\s*",
    r"<script type=\"module\">.*?</script>\s*",
    r"<style id=['\"]wp-emoji-styles-inline-css['\"].*?</style>\s*",
    # Contact Form 7 + its WP dependencies (forms are disabled in the demo)
    r"<script id=\"(?:wp-hooks|wp-i18n|swv|contact-form-7)-js(?:-before|-after)?\".*?</script>\s*",
    r"<script id=\"sage/main\.js-js-extra\">.*?</script>\s*",
    r"<script type=\"application/ld\+json\"[^>]*>.*?</script>\s*",
]


def transform(key: str, html: str) -> str:
    for pat in HEAD_JUNK:
        html = re.sub(pat, "", html, flags=re.S)
    html = re.sub(r"<title>(.*?)</title>", r"<title>\1 (static demo)</title>", html, count=1, flags=re.S)
    html = html.replace("</head>", DEMO_HEAD + "</head>", 1)
    # AJAX shim must load right after jQuery, before the theme script.
    html = re.sub(
        r'(<script id="jquery-migrate-js"[^>]*></script>)',
        r'\1\n<script src="static/data.js"></script>\n<script src="static/ajax-shim.js"></script>',
        html, count=1,
    )
    html = html.replace("</body>", DEMO_FOOT + "</body>", 1)
    html = rewrite_urls(html)
    leftover = sorted(set(re.findall(re.escape(HOST) + r"[^\"' )<]*", html)))
    if leftover:
        print(f"WARNING {names[key]} still references:", leftover[:5])
    return html


out_pages = {names[k]: transform(k, h) for k, h in pages.items()}
ajax = {k: rewrite_urls(v) for k, v in ajax.items()}
for m in media:
    m["_embedded"]["wp:featuredmedia"][0]["source_url"] = rewrite_urls(m["_embedded"]["wp:featuredmedia"][0]["source_url"], False)

# --------------------------------------------------------------------------- write output
if out_dir.exists():
    shutil.rmtree(out_dir)
(out_dir / "static").mkdir(parents=True)
for name, html in out_pages.items():
    (out_dir / name).write_text(html, encoding="utf-8")

(out_dir / "static/data.js").write_text(
    "window.__STATIC_DATA__ = " + json.dumps({"ajax": ajax, "media": media}, ensure_ascii=False) + ";\n",
    encoding="utf-8",
)
(out_dir / "static/ajax-shim.js").write_text("""/* Replays the admin-ajax / REST responses recorded at export time. */
(function ($) {
  var DATA = window.__STATIC_DATA__ || { ajax: {}, media: [] };
  var realAjax = $.ajax;
  $.ajax = function (opts) {
    var url = (opts && opts.url) || '';
    var res;
    if (url.indexOf('admin-ajax') !== -1) {
      var d = opts.data || {};
      var key = [d.action, d.offset, d.post_type || '', d.cat || '', d.search || ''].join('|');
      res = DATA.ajax[key] || '';
    } else if (url.indexOf('wp-json') !== -1) {
      res = DATA.media;
    } else {
      return realAjax.apply(this, arguments);
    }
    var dfd = $.Deferred();
    if (opts.beforeSend) opts.beforeSend();
    setTimeout(function () {
      if (opts.success) opts.success(res);
      dfd.resolve(res);
    }, 300);
    return dfd.promise();
  };
})(jQuery);
""", encoding="utf-8")

# CSS files pull in fonts/images by url(); follow those too. Sage compiles them as root-absolute
# (/wp-content/...), which would break under /projects/fmfs/, so those get rewritten to relative.
css_files = {}
for css in [a for a in list(assets) if a.endswith(".css")]:
    text = (wp_root / css).read_text(encoding="utf-8", errors="ignore")
    up = "../" * css.count("/")
    text = re.sub(r"url\((\s*[\"']?)/(?!/)", lambda m: f"url({m.group(1)}{up}", text)
    css_files[css] = text
    for ref in re.findall(r"url\(\s*[\"']?([^\"')]+)", text):
        if ref.startswith(("data:", "http", "//", "#")):
            continue
        ref = ref.split("?")[0].split("#")[0]
        assets.add(str(Path(css).parent.joinpath(ref).as_posix()))
assets = {posixpath.normpath(a) for a in assets}

missing = []
for rel in sorted(assets):
    dest = out_dir / rel
    dest.parent.mkdir(parents=True, exist_ok=True)
    src = wp_root / rel
    up = rel.removeprefix("wp-content/uploads/")
    if src.exists():
        shutil.copy(src, dest)
    elif up in STAND_INS:
        shutil.copy(theme_images / STAND_INS[up], dest)
    elif up in WORDMARKS:
        wordmark(WORDMARKS[up], dest)
    elif up in AVATARS:
        avatar(AVATARS[up], dest)
    else:
        missing.append(rel)
        continue
    # Keep the repo light: shrink large photos.
    if dest.suffix.lower() in (".jpg", ".jpeg") and dest.stat().st_size > 250_000:
        im = Image.open(dest)
        im.thumbnail((1920, 1920))
        im.convert("RGB").save(dest, quality=78, optimize=True, progressive=True)

for css, text in css_files.items():
    (out_dir / css).write_text(text, encoding="utf-8")

if missing:
    print("WARNING missing assets:", *missing, sep="\n  ")
total = sum(f.stat().st_size for f in out_dir.rglob("*") if f.is_file())
print(f"wrote {len(out_pages)} pages, {len(assets)} assets, {total / 1e6:.1f} MB -> {out_dir}")
print("pages:", ", ".join(sorted(out_pages)))
