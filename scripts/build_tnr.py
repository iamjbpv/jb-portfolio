"""Build the TNR ("Times New Roman") demo site.

The WordPress archive has no database, so the page text is gone. The logo, icons, section order, sizes, colours
and fonts come from the archive; the articles, writers and artwork are made up for the demo.

Usage: python -I scripts/build_tnr.py <archive uploads folder> <artwork folder> demos/tnr public/projects/tnr
"""
import json
import re
import shutil
import sys
from html import escape
from pathlib import Path

from PIL import Image

uploads, art, demo, out = map(Path, sys.argv[1:5])
data = json.loads((demo / "content.json").read_text(encoding="utf-8"))
articles, writers = data["articles"], {w["id"]: w for w in data["writers"]}
by_id = {a["id"]: a for a in articles}

if out.exists():
    shutil.rmtree(out)
(out / "img").mkdir(parents=True)
KEEP = {
    "2023/06/tnr-logo.svg": "logo.svg",
    "2023/05/fb.svg": "facebook.svg",
    "2023/05/twitter.svg": "twitter.svg",
    "2023/05/instagram_00000127030415805702900630000013396224003006281109_.svg": "instagram.svg",
    "2023/05/search_FILL0_wght400_GRAD0_opsz48-1.svg": "search.svg",
    "2023/05/unnamed-file.png": "quote-open.png",
    "2023/05/1.png": "quote-close.png",
}
for src, name in KEEP.items():
    shutil.copy(uploads / src, out / "img" / name)
for a in articles:
    im = Image.open(art / f"{a['art']}.webp")
    im.thumbnail((1200, 1200))
    im.save(out / "img" / f"{a['art']}.webp", "WEBP", quality=68, method=6)
for f in ("style.css", "demo.js"):
    shutil.copy(demo / f, out / f)

SOCIAL = "".join(
    f'<a href="#" data-demo-off aria-label="{n}"><img src="img/{n.lower()}.svg" alt=""></a>' for n in ("Facebook", "Instagram", "Twitter")
)
LOGO = '<a class="logo" href="index.html"><img src="img/logo.svg" alt="Times New Roman"></a>'
JOIN = """<section class="join" style="background-image:url(img/city.webp)">
  <h2>Good stories, sent when they are ready. Join the reading list.</h2>
  <form><label class="sr" for="email">Email address</label><input id="email" type="email" required placeholder="Email address"><button class="btn">Subscribe</button></form>
</section>"""
FONTS = "https://fonts.googleapis.com/css2?family=Libre+Franklin:wght@400;500;600;700&family=Tinos:ital,wght@0,400;0,700;1,400&display=swap"


def page(name, title, body):
    (out / name).write_text(f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>{escape(title)} (demo)</title>
<link rel="stylesheet" href="{FONTS}">
<link rel="stylesheet" href="style.css">
</head>
<body>
<header class="top"><div class="wrap">
  <div class="social">{SOCIAL}</div>
  {LOGO}
  <div class="right"><nav class="nav" aria-label="Main"><a href="about.html">About</a><a href="#" data-demo-off>Login</a></nav>
  <a class="search" href="articles.html#search" aria-label="Search articles"><img src="img/search.svg" alt=""></a></div>
</div></header>
<main>
{body}
</main>
<footer class="foot">
  {LOGO}
  <p class="tagline">&ldquo;Forget what should be remembered and remember what should be forgotten&rdquo;</p>
  <div class="social">{SOCIAL}</div>
  <p class="copy">Copyright &copy; 2023. All Rights Reserved.</p>
</footer>
<script src="demo.js"></script>
</body>
</html>
""", encoding="utf-8", newline="\n")


def post(a, cls="", excerpt=True):
    lead = f"<p>{escape(a['lead'])}</p>" if excerpt else ""
    return (
        f'<a class="post {cls}" href="{a["id"]}.html" data-cat="{a["cat"]}" data-by="{a["by"]}">'
        f'<div class="thumb"><img src="img/{a["art"]}.webp" alt="" loading="lazy"></div>'
        f'<div class="text"><h3>{escape(a["title"])}</h3><p class="meta">{writers[a["by"]]["name"]} | {a["date"]} | {a["cat"]}</p>{lead}</div></a>\n'
    )


def posts(items, excerpt=True):
    return "".join(post(a, excerpt=excerpt) for a in items)


def section(name, inner):
    return f'<div class="wrap"><div class="head"><h2>{name}</h2><a class="btn" href="articles.html?section={name}">See all</a></div>{inner}</div>'


def face(w):
    return f'<span class="face" aria-hidden="true">{"".join(p[0] for p in w["name"].split())}</span>'


def of(cat):
    return [a for a in articles if a["cat"] == cat]


def chips(key, pairs):
    return "".join(f'<button type="button" data-key="{key}" value="{v}" aria-pressed="false">{n}</button>' for v, n in pairs)


PEOPLE = '<section class="writers"><div class="wrap"><h2>Our writers</h2><div class="people">' + "".join(
    f'<a href="{w["id"]}.html">{face(w)}<h3>{w["name"]}</h3><p>{escape(w["bio"])}</p></a>' for w in writers.values()
) + "</div></div></section>"

# Homepage
strip = "".join(
    f'<a href="{i}.html"><p class="label">{by_id[i]["cat"]}</p><h3>{escape(by_id[i]["title"])}</h3></a>'
    for i in ("hour-nobody-owns", "last-bus", "letters", "line-nowhere", "week-of-rain", "unfinished-book")
)
culture, places, ideas = of("Culture"), of("Places"), of("Ideas")
picks = [by_id[i] for i in ("two-towns", "properly-lost", "waiting-rooms", "last-bus")]
page("index.html", "Times New Roman", f"""<h1 class="sr">Times New Roman</h1>
<div class="wrap"><div class="strip">{strip}</div><hr class="rule"></div>
{section("Culture", f'<div class="duo">{post(culture[0], "lead")}<div class="list">{posts(culture[1:])}</div></div>')}
{section("Places", f'<div class="duo">{post(places[0], "lead")}<div class="list">{posts(places[1:])}</div></div>')}
{section("Ideas", f'<div class="duo wide">{post(ideas[0], "lead")}<div class="stack">{posts(ideas[1:3], excerpt=False)}</div></div>')}
<section class="dark"><div class="wrap"><h2>Long reads</h2>
{post(by_id["walking-slowly"], "feature")}
<div class="grid">{posts(picks, excerpt=False)}</div></div></section>
{PEOPLE}
{JOIN}""")

# All articles, with search and filters
sections = chips("cat", [("", "All")] + [(c, c) for c in ("Culture", "Places", "Ideas")])
names = chips("by", [("", "Everyone")] + [(w["id"], w["name"]) for w in writers.values()])
funnel = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M1.5 2h13L9.6 8v5.6L6.4 12V8z"/></svg>'
page("articles.html", "Articles", f"""<div class="wrap page-end" data-results>
<div class="tools"><h1>Articles</h1><button type="button" class="btn" data-filters aria-expanded="false">{funnel}Filters</button>
<form class="find" role="search"><label class="sr" for="q">Keyword search</label><input id="q" type="search" placeholder="Keyword Search"><button aria-label="Search"><img src="img/search.svg" alt=""></button></form>
<div class="panel" hidden><p>Section</p><div class="chips">{sections}</div><p>Writer</p><div class="chips">{names}</div></div></div>
<div class="results"><div class="first">{post(articles[0])}</div><div class="grid three">{posts(articles[1:])}</div>
<p class="none" hidden>No articles match. Try another word or filter.</p></div></div>
{JOIN}""")

# One page per article
share = "".join(f'<button type="button" data-demo-off aria-label="Share on {s}"><img src="img/{s.lower()}.svg" alt=""></button>' for s in ("Facebook", "Twitter"))
for n, a in enumerate(articles):
    w = writers[a["by"]]
    paras = [f"<p>{escape(p)}</p>" for p in a["body"]]
    paras.insert(2, f'<blockquote class="pull"><img src="img/quote-open.png" alt=""><span>{escape(a["quote"])}</span><img src="img/quote-close.png" alt=""></blockquote>')
    more = [articles[(n + k) % len(articles)] for k in (3, 5, 8, 10)]
    page(f"{a['id']}.html", a["title"], f"""<article class="story"><h1>{escape(a['title'])}</h1><p class="by">by <a href="{w['id']}.html">{w['name']}</a></p><p class="date">{a['date']}</p>
<hr class="short"><div class="share">Share: {share}</div><div class="hero"><img src="img/{a['art']}.webp" alt=""></div>
<p class="intro">{escape(a['lead'])}</p>{"".join(paras)}<hr class="end"></article>
<section class="dark" style="margin-top:0"><div class="wrap"><h2>Read next</h2><div class="grid">{posts(more, excerpt=False)}</div></div></section>
{JOIN}""")

# One page per writer
for w in writers.values():
    own = [a for a in articles if a["by"] == w["id"]]
    page(f"{w['id']}.html", w["name"], f"""<div class="wrap page-end"><div class="who">{face(w)}<div><h1>{w['name']}</h1><p>{escape(w['bio'])}</p></div></div>
<div class="results"><div class="first">{post(own[0])}</div><div class="grid three">{posts(own[1:])}</div></div></div>
{JOIN}""")

page("about.html", "About", f"""<article class="story"><h1>About</h1><hr class="short">
<p class="intro">Times New Roman is a small magazine of essays about culture, places and ideas.</p>
<p>We like stories that take their time: a theatre between shows, a railway with no destination, an hour nobody has booked. New pieces go up when they are ready rather than when the calendar says so.</p>
<p>This is a demo with made-up articles, writers and artwork. The layout is based on the styles of the original 2023 site.</p><hr class="end"></article>
{PEOPLE}
{JOIN}""")

text = "".join(f.read_text(encoding="utf-8") for f in out.rglob("*") if f.suffix in (".html", ".css", ".js", ".svg"))
if m := re.search(r"(?i)tnr\.test|villamayor|jane doe|lorem ipsum|[\w.]+@[\w-]+\.\w+", text):
    raise SystemExit(f"BLOCKED: {m.group(0)}")
print(len(list(out.glob("*.html"))), "pages,", round(sum(f.stat().st_size for f in out.rglob("*") if f.is_file()) / 1048576, 2), "MB")
