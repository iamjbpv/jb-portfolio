"""Export the Survey Inspector WordPress theme into a static demo on sample articles.

Needs a scratch copy of the site running locally with the site's own database dump imported.
Never point this at the original database: it rewrites the posts and menu.

Usage: python export_survey_inspector.py <site_url> <wp_root> <mysql_exe> <mysql_port> <out_dir>
"""
import re
import shutil
import subprocess
import sys
import urllib.request
from pathlib import Path

from PIL import Image

SITE = sys.argv[1].rstrip("/")
WP, MYSQL, PORT, OUT = Path(sys.argv[2]), sys.argv[3], sys.argv[4], Path(sys.argv[5])

# id: (title, slug, category term id, paragraphs). A line starting with "## " is a heading.
POSTS = {
    1: ("Five Signs a Survey Is Worth Your Time", "signs-a-survey-is-worth-your-time", 1, [
        "A good survey respects your time before you answer a single question. It tells you how long it takes, what it pays and who is asking, all on the first screen.",
        "## Check the details first",
        "Look for a clear time estimate, a visible reward, a progress bar, a short privacy note and a way to reach support. When all five are there, the rest usually goes smoothly.",
    ]),
    7: ("Can You Teach an Old Dog New Surveys?", "teach-an-old-dog-new-surveys", 2, [
        "You never need to be a tech expert to share an opinion. Most survey panels run in the browser, work on any laptop and take a few minutes to join.",
        "## Start small",
        "Pick one panel, fill in your profile once and try two short surveys. You will know quickly whether the topics and the pace suit you.",
    ]),
    234: ("Meet the Reviewers Behind the Ratings", "meet-the-reviewers", 5, [
        "Every rating starts with a person who signed up, answered real questions and waited for the payout. Their notes turn a star score into something you can use.",
        "## What they look at",
        "Reviewers compare how easy it is to join, how often surveys come in, how fast rewards arrive and how support answers when something goes wrong.",
    ]),
    237: ("How We Rate Survey Sites", "how-we-rate-survey-sites", 1, [
        "Each site gets the same checklist, so a small panel and a big one are judged the same way. We join as a regular member, take several surveys and track everything from sign-up to payout.",
        "## Four things decide the score",
        "Ease of use, number of surveys, reward value and payout speed each count for a quarter of the rating. Reader reviews then move the score up or down over time.",
    ]),
    254: ("Getting Paid to Share Opinions With Friends", "share-opinions-with-friends", 6, [
        "Surveys are more fun with company. Many panels run referral programs, group studies and community polls where you can compare answers once the results are in.",
        "## Make it a group thing",
        "Set a weekly half hour, share the surveys you liked and swap notes on which ones paid out fastest.",
    ]),
    260: ("Top 5 Habits of People Who Finish Every Survey", "habits-of-people-who-finish-surveys", 1, [
        "Finishing surveys is mostly about routine. The people who do it well keep a separate inbox, update their profile and answer at the same time each day.",
        "## Keep it simple",
        "Read the question once, answer honestly and move on. Steady answers pass quality checks, and quality checks are what unlock the better surveys.",
    ]),
}
# Newest first, so the two posts that share a photo are not side by side.
ORDER = [254, 237, 7, 234, 260, 1]


def esc(s: str) -> str:
    return s.replace("\\", "\\\\").replace("'", "\\'")


def seed() -> None:
    def run(sql: str) -> str:
        return subprocess.run(
            [MYSQL, "--no-defaults", "-N", "-h127.0.0.1", f"-P{PORT}", "-uroot", "--default-character-set=utf8mb4", "survey_inspector"],
            input=sql, text=True, encoding="utf-8", capture_output=True, check=True).stdout

    if "scratchpad" not in run("select @@datadir"):
        sys.exit("Refusing to seed: this MySQL server is not running from a scratch folder.")
    sql = ["delete from si_comments;", "update si_posts set comment_count=0;",
           "delete from si_postmeta where meta_key='sunset_post_views';"]
    for pid, (title, slug, term, paras) in POSTS.items():
        body = "\n\n".join(
            f"<!-- wp:heading {{\"align\":\"center\",\"level\":4}} --><h4 style=\"text-align:center\">{p[3:]}</h4><!-- /wp:heading -->"
            if p.startswith("## ") else f"<!-- wp:paragraph --><p>{p}</p><!-- /wp:paragraph -->" for p in paras)
        sql.append(f"update si_posts set post_title='{esc(title)}',post_name='{slug}',"
                   f"post_excerpt='{esc(paras[0])}',post_content='{esc(body)}' where ID={pid};")
        sql.append(f"delete from si_term_relationships where object_id={pid};"
                   f"insert into si_term_relationships values({pid},{term},0);")
        sql.append(f"insert into si_postmeta(post_id,meta_key,meta_value) values({pid},'sunset_post_views','{900 - pid}');")
    # The original menu pointed at two empty pages; point those tabs at categories instead.
    for item, (term, label) in {249: (1, "Top Store Categories"), 248: (6, "Community")}.items():
        sql.append(f"update si_posts set post_title='{label}' where ID={item};")
        for key, val in {"type": "taxonomy", "object": "category", "object_id": term}.items():
            sql.append(f"update si_postmeta set meta_value='{val}' where post_id={item} and meta_key='_menu_item_{key}';")
    sql.append("update si_term_taxonomy tt set count=(select count(*) from si_term_relationships r "
               "where r.term_taxonomy_id=tt.term_taxonomy_id) where taxonomy='category';")
    for i, pid in enumerate(ORDER):
        sql.append(f"update si_posts set post_date='2018-12-{21 - i} 09:00:00' where ID={pid};")
    sql.append("update si_users set display_name='Survey Inspector',user_email='demo@example.com';")
    run("\n".join(sql))


def fetch(path: str) -> str:
    return urllib.request.urlopen(SITE + path).read().decode("utf-8")


DEMO_FOOT = """<script src="js/jquery.js"></script>
<script src="js/bootstrap.min.js"></script>
__TABS__<script>
/* Static demo: nothing is submitted, and links with no page yet stay put. */
document.addEventListener('submit', function (e) {
  e.preventDefault();
  if (e.target.id !== 'commentform') return;
  var note = document.getElementById('demo-note') || document.createElement('p');
  note.id = 'demo-note';
  note.setAttribute('role', 'status');
  note.textContent = 'This is a demo, so comments are not saved.';
  e.target.appendChild(note);
});
document.addEventListener('click', function (e) {
  var a = e.target.closest('a');
  if (a && /^(#!?)?$/.test(a.getAttribute('href') || '')) e.preventDefault();
});
</script>
<a id="demo-badge" href="/#work" style="position:fixed;left:16px;bottom:16px;z-index:9999;padding:8px 14px;border-radius:9999px;background:rgba(17,17,17,.9);color:#fff;font:500 13px/1.2 system-ui,sans-serif;text-decoration:none">Site demo &middot; Back to portfolio</a>
<script>if (window.self !== window.top || new URLSearchParams(location.search).has('embed')) document.getElementById('demo-badge').remove();</script>
"""


def main() -> None:
    seed()
    home = fetch("/")
    links = {SITE + "/": "index.html", SITE: "index.html"}
    for url in re.findall(r'href="(' + re.escape(SITE) + r'/(?:\d{4}/|category/)[^"]+)"', home):
        slug = url.rstrip("/").rsplit("/", 1)[1]
        links[url] = ("category-" if "/category/" in url else "") + slug + ".html"

    if OUT.exists():
        shutil.rmtree(OUT)
    for d in ("css", "js", "images"):
        (OUT / d).mkdir(parents=True)

    theme = WP / "wp-content/themes/survey_inspector"
    images: dict[str, str] = {}

    def image(m: re.Match) -> str:
        url = m.group(0)
        src = WP / url[len(SITE) + 1:]
        if url not in images:
            small = src.stat().st_size < 60_000
            name = src.name if small else src.stem + ".webp"
            if small:
                shutil.copy(src, OUT / "images" / name)
            else:
                im = Image.open(src).convert("RGB")
                im.thumbnail((1000, 1000))
                im.save(OUT / "images" / name, "WEBP", quality=82, method=6)
            images[url] = "images/" + name
        return images[url]

    for url, name in {v: k for k, v in links.items()}.items():
        page, html = url, fetch(name[len(SITE):] or "/")
        heading = re.search(r'class="banner-head-text">\s*(.*?)\s*</p>', html, re.S)
        title = heading.group(1) if heading else "Survey Inspector"
        body = html[html.index("<body>"):]
        body = re.sub(r"<!--.*?-->", "", body, flags=re.S)
        body = re.sub(r"<script.*?</script>", "", body, flags=re.S)
        body = re.sub(re.escape(SITE) + r'/wp-content/[^"\'\s]+\.(?:png|jpe?g)', image, body)
        body = re.sub(r'(<form[^>]*) action="[^"]*"', r'\1 action="#"', body)
        body = re.sub(r'<input type=["\']hidden["\'][^>]*>', "", body)
        # The theme prints the category ID here instead of its name.
        if "category-" in page:
            label = re.search(r'href="' + re.escape(name) + r'">([^<]+)<', html).group(1)
            body = re.sub(r'(>Blog</a></li>).*?</ol>', rf'\1<li class="breadcrumb-item"><a class="active">{label}</a></li></ol>', body, count=1, flags=re.S)
        # The comment form has no styles in the theme; use the Bootstrap ones it already loads.
        body = re.sub(r'(<textarea id="comment"|<input id="(?:author|email|url)")', r'\1 class="form-control"', body)
        body = body.replace('class="submit"', 'class="btn btn-lime px-4"')
        body = re.sub(r'href="([^"]+)"', lambda m: f'href="{links.get(m.group(1), m.group(1))}"', body)
        head = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>{title}{'' if title == 'Survey Inspector' else ' | Survey Inspector'} (demo)</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow" />
<link rel="stylesheet" href="css/bootstrap.min.css" />
<link rel="stylesheet" href="css/survey_inspector.min.css" />
<link rel="stylesheet" href="https://use.fontawesome.com/releases/v5.6.1/css/all.css" />
<style>.si-main-nav .list{{flex-wrap:nowrap}}.si-main-nav .list li{{flex:none;white-space:nowrap}}</style>
</head>
"""
        # The theme ships this script but enqueues it under a handle that is already taken, so it never loads.
        tabs = '<script src="js/bootstrap-responsive-tab.js"></script>\n' if 'class="nav nav-tabs list"' in body else ""
        body = body.replace("</body>", DEMO_FOOT.replace("__TABS__", tabs) + "</body>")
        (OUT / page).write_text(head + body, encoding="utf-8")
        for bad in sorted(set(re.findall(r"(?:localhost|127\.0\.0\.1|wp-admin|wp-login)[^\"'\s<]*", body))):
            print(f"LEFTOVER {page}: {bad}")

    shutil.copy(theme / "css/bootstrap.min.css", OUT / "css")
    shutil.copy(theme / "css/survey_inspector.min.css", OUT / "css")
    shutil.copy(theme / "js/bootstrap.min.js", OUT / "js")
    shutil.copy(theme / "js/bootstrap-responsive-tab.js", OUT / "js")
    shutil.copy(WP / "wp-includes/js/jquery/jquery.js", OUT / "js")

    files = [f for f in OUT.rglob("*") if f.is_file()]
    for page in OUT.glob("*.html"):
        for ref in re.findall(r'(?:href|src)="([^"#:]+)"', page.read_text(encoding="utf-8")):
            if not ref.startswith("/") and not (OUT / ref).exists():
                print(f"BROKEN {page.name}: {ref}")
    print(f"{len(files)} files, {sum(f.stat().st_size for f in files) / 1024:.0f} KB")
    print(sorted(f.name for f in OUT.glob("*.html")))


main()
