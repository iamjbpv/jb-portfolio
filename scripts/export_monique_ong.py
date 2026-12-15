"""Build the static Monique Ong demo from the August 2023 Wayback Machine copy.

The live site was redesigned later, so the archive is the only source of the WordPress/Elementor version.
Downloads are cached, spaced out and retried because the archive rate-limits.

Images that were never archived are taken from <extra_dir> (crops of my own full-page screenshot) when a file with
the same name is there; anything still missing is listed at the end.

Usage: python export_monique_ong.py <cache_dir> <extra_dir> <out_dir>
"""
import gzip
import hashlib
import html
import io
import json
import re
import shutil
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from urllib.parse import unquote, urljoin

from PIL import Image

CACHE, EXTRA_DIR, OUT = map(Path, sys.argv[1:4])
SITE, STAMP = "https://moniqueong.com/", "20230805155036"
PAGES = {"": "index", "my-story/": "my-story", "bestme/": "bestme", "speaking/": "speaking",
         "workshops-masterclass/": "workshops-masterclass", "quizzes/": "quizzes", "blogs/": "blogs", "contact/": "contact"}
last = 0.0


def get(url: str, stamp: str = "") -> tuple[bytes, str] | None:
    global last
    stamp = stamp or ("20230806000754" if url == SITE else STAMP)
    key = CACHE / hashlib.sha1((stamp + url).encode()).hexdigest()
    ct = Path(f"{key}.ct")
    if key.exists():
        data = key.read_bytes()
        return (gzip.decompress(data) if data[:2] == b"\x1f\x8b" else data), ct.read_text()
    if Path(f"{key}.404").exists():
        return None
    for attempt in range(6):
        time.sleep(max(0, 1.5 - (time.time() - last)))
        last = time.time()
        try:
            req = urllib.request.Request(f"https://web.archive.org/web/{stamp}id_/{url}", headers={"User-Agent": "Mozilla/5.0"})
            r = urllib.request.urlopen(req, timeout=60)
            data = r.read()
            key.write_bytes(data)
            ct.write_text(r.headers.get("Content-Type", ""))
            return get(url, stamp)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                Path(f"{key}.404").write_text(url)
                return None
            time.sleep(8 * (attempt + 1))
        except OSError:
            time.sleep(8 * (attempt + 1))
    print("gave up:", url)
    return None


def key_of(url: str) -> str:
    """Upload path without size suffix, so any archived size of an image can stand in for another."""
    path = unquote(url.split("?")[0]).split("/wp-content/uploads/")[-1].lower()
    return re.sub(r"-\d+x\d+(?=\.\w+$)", "", path)


def archived_images() -> dict[str, tuple[str, str]]:
    """Every image and font the archive holds for the site: key -> (timestamp, url), biggest file first."""
    found: dict[str, tuple[int, str, str]] = {}
    for name, pattern in {"up": "moniqueong.com/wp-content/uploads/*", "photon": "i0.wp.com/moniqueong.com/*"}.items():
        listing = CACHE / f"cdx_{name}.txt"
        if not listing.exists():
            q = f"https://web.archive.org/cdx/search/cdx?url={pattern}&output=text&fl=timestamp,original,mimetype,length&filter=statuscode:200&collapse=urlkey"
            listing.write_bytes(urllib.request.urlopen(q, timeout=90).read())
        for line in listing.read_text(encoding="utf-8").splitlines():
            stamp, url, mime, size = line.split()
            if mime.startswith(("image", "font")) and int(size) > found.get(key_of(url), (0,))[0]:
                found[key_of(url)] = (int(size), stamp, url)
    return {k: v[1:] for k, v in found.items()}


def original(url: str) -> bytes | None:
    for ext in (".png", ".jpg"):
        local = EXTRA_DIR / (Path(key_of(url)).stem + ext)
        if local.exists():
            return local.read_bytes()
    if "/wp-content/uploads/" in url:
        if key_of(url) not in INDEX:
            return None
        stamp, url = INDEX[key_of(url)]
        got = get(url, stamp)
    else:
        got = get(url)
    return got[0] if got else None


def asset(url: str, prefix: str) -> str:
    """Save an image or font locally and return its path from the caller's folder."""
    url = html.unescape(url)
    data = original(url)
    if data is None:
        missing.setdefault(key_of(url), set()).add(current[0])
        return ""
    stem = re.sub(r"[^\w-]+", "-", url.split("?")[0].rsplit("/", 1)[1].rsplit(".", 1)[0]).strip("-")[:50]
    ext = url.split("?")[0].rsplit(".", 1)[1].lower()
    tag = hashlib.sha1(url.encode()).hexdigest()[:5]
    if ext in ("png", "jpg", "jpeg", "webp"):
        name = f"images/{stem}-{tag}.webp"
        if not (OUT / name).exists():
            im = Image.open(io.BytesIO(data))
            im = im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") else "RGB")
            im.thumbnail((1800, 1800))
            im.save(OUT / name, "WEBP", quality=82, method=6)
    else:
        name = f"{'images' if ext in ('svg', 'gif') else 'fonts'}/{stem}-{tag}.{ext}"
        (OUT / name).write_bytes(data)
    return prefix + name


def css_urls(css: str, base: str, prefix: str) -> str:
    def sub(m: re.Match) -> str:
        u = m.group(1)
        if u.startswith(("data:", "#")):
            return m.group(0)
        full = urljoin(base, u)
        if re.search(r"/(eicons|fa-[a-z]+-\d+)\.", full) and not full.split("?")[0].endswith(".woff2"):
            return "url(data:,)"  # every browser in use picks the woff2
        path = asset(full, prefix)
        return f"url({path})" if path else "none" if "/uploads/" in full and not full.endswith(".ttf") else "url(data:,)"
    return re.sub(r"url\([\"']?([^\"')]+)[\"']?\)", sub, css)


def image_tag(m: re.Match) -> str:
    tag = m.group(0)
    src = re.search(r"\ssrc=[\"'](https?://[^\"']+)[\"']", tag)
    if not src:
        return tag
    path = asset(src.group(1), "")
    if path:
        return tag.replace(src.group(0), f' src="{path}"')
    if "logo" in key_of(html.unescape(src.group(1))) or re.search(r"uniqlo|fb-black", tag) or current[0] in ("bestme", "blogs", "contact") or "mon-connect" in tag:
        return ""
    w, h = (re.search(rf'\s{d}="(\d+)"', tag) for d in ("width", "height"))
    w, h = (int(w.group(1)), int(h.group(1))) if w and h else (800, 800)
    # A plain tinted block where a photo was never archived.
    svg = f"<svg xmlns='http://www.w3.org/2000/svg' width='{w}' height='{h}'><rect width='100%' height='100%' fill='#FFE1D6'/></svg>"
    return re.sub(r'\salt="[^"]*"', ' alt=""', tag.replace(src.group(0), ' src="data:image/svg+xml,' + svg.replace("<", "%3C").replace(">", "%3E").replace("#", "%23") + '"'))


def blocks(css: str) -> list[str]:
    """Split a stylesheet into top-level rules."""
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    out, depth, start = [], 0, 0
    for i, c in enumerate(css):
        if c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0:
                out.append(css[start:i + 1].strip())
                start = i + 1
        elif c == ";" and depth == 0:
            out.append(css[start:i + 1].strip())
            start = i + 1
    return [b for b in out if b]


SCRIPT = (Path(__file__).parent / "monique_ong_demo.js").read_text(encoding="utf-8")
EXTRA = (Path(__file__).parent / "monique_ong_demo.css").read_text(encoding="utf-8")
FONTS = "https://fonts.googleapis.com/css2?family=Italiana&family=Kumbh+Sans:wght@300..800&family=Montserrat:wght@300..800&family=Raleway:wght@300..800&family=Roboto:wght@300;400;500;700&family=WindSong&display=swap"
missing: dict[str, set[str]] = {}
current = [""]
INDEX: dict[str, tuple[str, str]] = {}


def main() -> None:
    CACHE.mkdir(parents=True, exist_ok=True)
    INDEX.update(archived_images())
    if OUT.exists():
        shutil.rmtree(OUT)
    for d in ("css", "js", "images", "fonts"):
        (OUT / d).mkdir(parents=True)
    seen: set[str] = set()
    rules: list[str] = []
    for path, slug in PAGES.items():
        current[0] = slug
        got = get(SITE + path)
        if not got:
            sys.exit(f"{path or 'home'} is not archived")
        t = got[0].decode("utf-8")
        for tag in re.findall(r"<link[^>]+stylesheet[^>]*>", t):
            href = urljoin(SITE, html.unescape(re.search(r"href=[\"']([^\"']+)", tag).group(1)))
            if "fonts-api" in href or not (sheet := get(href)):
                if "fonts-api" not in href:
                    missing.setdefault(href, set()).add(slug)
                continue
            for b in blocks(sheet[0].decode("utf-8", "replace")):
                if b not in seen and not b.startswith("@charset"):
                    seen.add(b)
                    rules.append(css_urls(b, href, "../"))
        inline = "\n".join(css_urls(s, SITE, "") for s in re.findall(r"<style[^>]*>(.*?)</style>", t, re.S) if "emoji" not in s)
        attrs = re.search(r"<body([^>]*)>", t).group(1)
        body = t[t.index("<body"):t.index("</body>")]
        body = body[body.index(">") + 1:]
        body = re.sub(r"<!--.*?-->|<(script|noscript|style)\b.*?</\1>|<link[^>]*>", "", body, flags=re.S)
        body = re.sub(r'<div[^>]+id="jp-carousel-loading-overlay".*', "", body, flags=re.S)
        body = re.sub(r"\s(?:srcset|sizes|data-(?:attachment-id|permalink|orig-file|orig-size|comments-opened|image-[\w-]+|medium-file|large-file|recalc-dims))=([\"']).*?\1", "", body, flags=re.S)
        body = body.replace(" elementor-invisible", "")
        body = re.sub(r"<img[^>]+>", image_tag, body)
        body = re.sub(r"style=\"([^\"]*url\([^\"]*)\"", lambda m: 'style="' + css_urls(html.unescape(m.group(1)), SITE, "").replace('"', "'") + '"', body)
        body = re.sub(r'<input[^>]+type="hidden"[^>]*>', "", body)

        def link(m: re.Match) -> str:
            u = html.unescape(m.group(1))
            if "popup%3Aopen" in u:
                return 'href="#" data-demo-popup'
            if u.startswith((SITE[:-1], "/")):
                rest = u.removeprefix(SITE[:-1]).lstrip("/").split("#")[0]
                if rest == "level-up-quiz/":  # not archived; the quiz list is the closest page
                    rest = "quizzes/"
                return f'href="{PAGES[rest]}.html"' if rest in PAGES else 'href="#"'
            if u.startswith("mailto:"):
                return 'href="mailto:hello@example.com"'
            if u.startswith("tel:"):
                return 'href="#"'
            return f'href="{html.escape(u)}"' + (' target="_blank" rel="noreferrer"' if u.startswith("http") else "")
        body = re.sub(r'(?<=\s)href="([^"]*)"(?:\s+target="_blank")?', link, body)
        title = "Monique Ong" if slug == "index" else html.unescape(re.search(r"<title>(.*?)</title>", t, re.S).group(1)).split(" – ")[0].title() + " | Monique Ong"
        (OUT / f"{slug}.html").write_text(f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title} (site demo)</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<link rel="stylesheet" href="{html.escape(FONTS)}">
<link rel="stylesheet" href="css/site.css">
<style>{inline}</style>
<link rel="stylesheet" href="css/demo.css">
</head>
<body{attrs}>
{body.strip()}
<script src="js/demo.js"></script>
</body>
</html>
""", encoding="utf-8", newline="\n")
        print(slug, "ok", flush=True)
    (OUT / "css/site.css").write_text("\n".join(rules).replace('"Orlando Signature"', '"WindSong"'), encoding="utf-8", newline="\n")
    (OUT / "css/demo.css").write_text(EXTRA, encoding="utf-8", newline="\n")
    (OUT / "js/demo.js").write_text(SCRIPT, encoding="utf-8", newline="\n")
    print(json.dumps({"rules": len(rules), "missing": {k: sorted(v) for k, v in sorted(missing.items())}}, indent=1))


main()
