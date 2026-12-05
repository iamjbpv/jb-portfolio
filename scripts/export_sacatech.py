"""Export the SACA Technologies website (PHP, 2019) into a static portfolio demo.

Usage: python scripts/export_sacatech.py <site root> <rendering server URL> public/projects/sacatech

The site root is a copy of the PHP site whose connection/database.php is replaced by a stub
that returns no rows (so pages render without MySQL), served by `php -S` at the given URL.
The script crawls the rendered pages from index.php, saves each as .html, copies the assets
they use, and then:
  * rewrites links to the .php pages (and absolute sacatech.com links) to the local .html copies,
  * removes Google Tag Manager, Google Analytics, LiveChat and the reCAPTCHA loader,
  * adds demo-shim.js, which answers the contact forms' mail.php calls in the browser and turns
    the resume upload forms into a thank-you message (nothing is sent anywhere),
  * adds jobs-demo.js (from demos/sacatech-jobs) to the job board pages: the public listing,
    job details, and the admin panel (login + job postings CRUD), run on fictional postings,
  * adds a "Static demo" link back to the portfolio (hidden with ?capture).
"""
import posixpath
import re
import shutil
import sys
import urllib.parse
import urllib.request
from pathlib import Path

SRC = Path(sys.argv[1])
BASE = sys.argv[2].rstrip("/") + "/"
OUT = Path(sys.argv[3])
DEMO = Path(__file__).resolve().parent.parent / "demos" / "sacatech-jobs"
SITE_HOST = re.compile(r"^https?://(?:www\.)?sacatech\.com/", re.I)
LOCAL_HOST = re.compile(re.escape(BASE.rstrip("/")), re.I)

# The job board pages. The admin panel isn't linked from the public site, so it's seeded here.
JOB_PAGES = {"active-job-openings.php", "job_details.php", "login.php", "job_postings.php"}
EXTRA = sorted(JOB_PAGES)
SKIP = re.compile(r"^(?:connection|captcha|cgi-bin|WYSIWYG/demo)/|(?:^|/)mail[^/]*\.php$|(?:^|/)sendmail\.php$", re.I)

SHIM = r"""/* Portfolio demo: stands in for the site's mail scripts and reCAPTCHA. Nothing is sent anywhere. */
(function () {
  "use strict";
  var widgets = [];
  // A stand-in for the reCAPTCHA checkbox, so the forms keep their layout and their "please check
  // the recaptcha" step. Ticking it fills g-recaptcha-response the way the real widget did.
  function widget(el, opts) {
    el = typeof el === "string" ? document.getElementById(el) : el;
    opts = opts || {};
    if (!el || el.__demoWidget || (opts.size || el.getAttribute("data-size")) === "invisible") return;
    el.__demoWidget = true;
    var dark = (opts.theme || el.getAttribute("data-theme")) === "dark";
    var first = !document.getElementById("g-recaptcha-response");
    el.innerHTML = '<label style="display:inline-flex;align-items:center;gap:12px;width:304px;max-width:100%;height:78px;box-sizing:border-box;padding:0 14px;border:1px solid ' +
      (dark ? "#555" : "#d3d3d3") + ";border-radius:3px;background:" + (dark ? "#222" : "#f9f9f9") + ";color:" + (dark ? "#fff" : "#222") +
      ';font:14px Roboto,Arial,sans-serif;cursor:pointer;text-transform:none;letter-spacing:0">' +
      '<input type="checkbox" style="width:24px;height:24px;margin:0;flex:none"> I&#39;m not a robot' +
      '<span style="margin-left:auto;font-size:10px;line-height:1.3;opacity:.6;text-align:center">demo<br>check</span></label>' +
      '<textarea ' + (first ? 'id="g-recaptcha-response" ' : "") + 'name="g-recaptcha-response" style="display:none"></textarea>';
    var box = el.querySelector("input"), out = el.querySelector("textarea");
    box.addEventListener("change", function () {
      out.value = box.checked ? "demo-token" : "";
      if (box.checked && typeof opts.callback === "function") opts.callback("demo-token");
    });
  }
  window.grecaptcha = {
    render: function (el, opts) { widgets.push(opts || {}); widget(el, opts); return widgets.length - 1; },
    execute: function (id) {
      var w = widgets[id || 0] || {};
      setTimeout(function () { if (typeof w.callback === "function") w.callback("demo-token"); }, 300);
    },
    reset: function () {},
    getResponse: function () { return "demo-token"; },
    ready: function (fn) { fn(); },
  };
  // The contact forms post to mail.php with jQuery AJAX and show their thank-you note on success.
  function install(jq) {
    if (!jq || !jq.ajaxTransport || jq.__demoShim) return;
    jq.__demoShim = true;
    jq.ajaxTransport("+*", function (opts) {
      if (!/\.php(\?|$)/.test(opts.url || "")) return;
      return {
        send: function (headers, done) { setTimeout(function () { done(200, "OK", { text: "1" }); }, 500); },
        abort: function () {},
      };
    });
  }
  var current;
  try {
    Object.defineProperty(window, "jQuery", {
      configurable: true,
      get: function () { return current; },
      set: function (v) { current = v; install(v); },
    });
  } catch (e) {}
  document.addEventListener("DOMContentLoaded", function () {
    install(window.jQuery);
    if (typeof window.onloadCallback === "function") { try { window.onloadCallback(); } catch (e) {} }
    [].forEach.call(document.querySelectorAll(".g-recaptcha"), function (el) { if (!el.children.length) widget(el); });
  });
  // Any other form that would post to the server (the resume upload forms) just says thanks.
  document.addEventListener("submit", function (e) {
    var f = e.target;
    if (e.defaultPrevented || (f.getAttribute("method") || "get").toLowerCase() !== "post") return;
    e.preventDefault();
    var note = document.createElement("div");
    note.className = "demo-thanks";
    note.style.cssText = "padding:24px 0;font-size:16px;line-height:1.6";
    note.innerHTML = "<strong>Thank you!</strong> Your application has been received. We'll be in touch soon.";
    f.parentNode.insertBefore(note, f);
    f.style.display = "none";
  });
})();
"""

PILL = """
<a id="static-demo-pill" href="/#projects" target="_top" style="position:fixed;left:16px;bottom:16px;z-index:99999;padding:8px 14px;border-radius:9999px;background:rgba(20,20,20,.88);border:1px solid rgba(255,255,255,.25);color:#fff;font:500 13px/1.2 system-ui,sans-serif;text-decoration:none;backdrop-filter:blur(6px)">Static demo &middot; Back to portfolio</a>
<script>if (/[?&]capture/.test(location.search)) document.getElementById('static-demo-pill').remove();</script>
"""

JOBS_PILL = """
<a id="static-demo-admin" href="{href}" style="position:fixed;left:16px;bottom:58px;z-index:99999;padding:8px 14px;border-radius:9999px;background:#f7941d;color:#fff;font:600 13px/1.2 system-ui,sans-serif;text-decoration:none;box-shadow:0 4px 14px rgba(0,0,0,.25)">{label}</a>
<script>if (/[?&]capture/.test(location.search)) document.getElementById('static-demo-admin').remove();</script>
"""

TRACKING = re.compile(
    r"googletagmanager|google-analytics|gtag\(|fbq\(|connect\.facebook\.net|snap\.licdn|_linkedin|livechatinc|__lc\b|LiveChatWidget",
    re.I,
)


def strip_blocks(html: str, tag: str, pred) -> str:
    return re.sub(rf"<{tag}\b[^>]*>.*?</{tag}>", lambda m: "" if pred(m.group(0)) else m.group(0), html, flags=re.S | re.I)


def resolve(page: str, ref: str):
    """Site-relative path for a reference on `page`, or None if it's external or not a file."""
    ref = SITE_HOST.sub("/", LOCAL_HOST.sub("", ref.strip()))
    if not ref or re.match(r"^(?:[a-z]+:|//|#|\{|\$)", ref, re.I):
        return None
    ref = re.split(r"[?#]", ref)[0]
    if not ref:
        return None
    base = "" if ref.startswith("/") else posixpath.dirname(page)
    path = posixpath.normpath(posixpath.join(base, urllib.parse.unquote(ref).lstrip("/")))
    if path.startswith(".."):
        return None
    if path == "." or (SRC / path).is_dir():
        path = posixpath.join("" if path == "." else path, "index.php")
    return path


def is_page(path: str) -> bool:
    return path.endswith((".php", ".html")) and not SKIP.search(path)


def out_name(page: str) -> str:
    return page[:-4] + ".html" if page.endswith(".php") else page


def rel(from_page: str, target: str) -> str:
    return posixpath.relpath(target, posixpath.dirname(from_page) or ".")


def fetch(page: str) -> str:
    with urllib.request.urlopen(BASE + urllib.request.quote(page), timeout=60) as r:
        return r.read().decode("utf-8", errors="replace")


ATTR = re.compile(r"""\b(href|src|data-src|poster|action)\s*=\s*(["'])(.*?)\2""", re.I | re.S)
URL = re.compile(r"""url\(\s*(['"]?)([^'")]+)\1\s*\)""", re.I)

pages, queue, assets, missing, html_of = set(), ["index.php"] + EXTRA, set(), set(), {}
while queue:
    page = queue.pop()
    if page in pages or not (SRC / page).is_file():
        continue
    pages.add(page)
    html = fetch(page).lstrip("﻿")
    html = strip_blocks(html, "script", lambda b: bool(TRACKING.search(b)))
    html = strip_blocks(html, "noscript", lambda b: bool(TRACKING.search(b)))
    html_of[page] = html
    for m in ATTR.finditer(html):
        path = resolve(page, m.group(3))
        if not path:
            continue
        if is_page(path):
            queue.append(path)
        elif not path.endswith((".php", ".html")) and m.group(1).lower() != "action":
            assets.add(path)
    for m in re.finditer(r"srcset\s*=\s*([\"'])(.*?)\1", html, re.I):
        for part in m.group(2).split(","):
            p = resolve(page, part.strip().split(" ")[0])
            if p:
                assets.add(p)
    for m in URL.finditer(html):
        p = resolve(page, m.group(2))
        if p:
            assets.add(p)

# CSS files pull in fonts and images (and other CSS).
done_css = set()
while True:
    css = [a for a in assets if a.endswith(".css") and a not in done_css and (SRC / a).is_file()]
    if not css:
        break
    for a in css:
        done_css.add(a)
        text = (SRC / a).read_text(encoding="utf-8", errors="replace")
        for m in URL.finditer(text):
            p = resolve(a, m.group(2))
            if p:
                assets.add(p)
        for m in re.finditer(r"""@import\s+(?:url\()?\s*['"]([^'"]+)['"]""", text):
            p = resolve(a, m.group(1))
            if p:
                assets.add(p)

# Scripts that load other scripts with document.write (js/main.js does this for jQuery and the plugins).
for a in sorted(x for x in assets if x.endswith(".js") and (SRC / x).is_file()):
    text = (SRC / a).read_text(encoding="utf-8", errors="replace")
    for m in re.finditer(r"""src\s*=\s*['"]([^'"]+\.js)['"]""", text):
        p = resolve(posixpath.dirname(a), m.group(1))  # paths are relative to the page, one level above js/
        if p:
            assets.add(p)

assets = {a for a in assets if not a.lower().endswith(".pdf")}

# Empty the output folder (not the folder itself, which a shell or server may have open).
OUT.mkdir(parents=True, exist_ok=True)
for child in OUT.iterdir():
    shutil.rmtree(child) if child.is_dir() else child.unlink()

for a in sorted(assets):
    src = SRC / a
    if src.is_file():
        dst = OUT / a
        dst.parent.mkdir(parents=True, exist_ok=True)
        if a.endswith(".js"):
            # Don't let a script pull in Google's reCAPTCHA (demo-shim.js stands in for it).
            text = src.read_text(encoding="utf-8", errors="replace")
            text = re.sub(r"document\.write(?:ln)?\([^\n]*recaptcha/api\.js[^\n]*", "", text)
            # Root paths ("/js/x.js") would point outside the demo folder; the pages that load them sit at its root.
            text = re.sub(r"""(src\s*=\s*['"])/(?!/)""", r"\1", text)
            dst.write_text(text, encoding="utf-8")
        else:
            shutil.copy2(src, dst)
    else:
        missing.add(a)

(OUT / "demo-shim.js").write_text(SHIM, encoding="utf-8")
shutil.copy2(DEMO / "jobs-demo.js", OUT / "jobs-demo.js")

for page in sorted(pages):
    html = html_of[page]
    html = re.sub(r"<!--\s*(?:End\s+)?Google Tag Manager[^>]*-->", "", html, flags=re.I)
    html = re.sub(r"<script[^>]*google\.com/recaptcha/api\.js[^>]*>\s*</script>", "", html, flags=re.I)
    html = html.replace("www.youtube.com/embed/", "www.youtube-nocookie.com/embed/")
    me = out_name(page)

    def fix(m):
        attr, q, ref = m.group(1), m.group(2), m.group(3)
        p = resolve(page, ref)
        if not p:
            return m.group(0)
        norm = SITE_HOST.sub("/", LOCAL_HOST.sub("", ref.strip()))
        query = norm[len(re.split(r"[?#]", norm)[0]):]
        if p in pages:
            return f"{attr}={q}{urllib.parse.quote(rel(me, out_name(p)))}{query}{q}"
        if p in assets and p not in missing:
            return f"{attr}={q}{urllib.parse.quote(rel(me, p))}{query}{q}"
        if SITE_HOST.match(ref) or LOCAL_HOST.match(ref):
            return f"{attr}={q}#{q}"  # a page or file the export doesn't include
        return m.group(0)

    html = re.sub(r"""\b(href|src|action)\s*=\s*(["'])(.*?)\2""", fix, html, flags=re.I)
    # Hidden "page_link" fields recorded the page's URL for the lead email.
    html = LOCAL_HOST.sub("https://www.sacatech.com", html)
    html = re.sub(r"""href\s*=\s*(["'])[^"']*\.pdf\1""", 'href="#"', html, flags=re.I)
    # The admin panel's Logout (connection/logout.php ended the session) goes back to the demo login.
    html = re.sub(r"""href\s*=\s*(["'])[^"']*connection/logout\.php\1""", 'href="login.html?logout"', html, flags=re.I)
    # Links that were already broken on the live site (pages that don't exist) go nowhere.
    html = re.sub(r"""href\s*=\s*(["'])(?![a-z]+:|//)[^"']*\.php(?:[?#][^"']*)?\1""", 'href="#"', html, flags=re.I)

    shim = f'<script src="{rel(me, "demo-shim.js")}"></script>'
    html = re.sub(r"<head([^>]*)>", lambda m: f"<head{m.group(1)}>\n{shim}", html, count=1, flags=re.I)
    tail = PILL
    if page in JOB_PAGES:
        tail = f'<script src="{rel(me, "jobs-demo.js")}"></script>\n' + tail
        if page in ("active-job-openings.php", "job_details.php"):
            tail += JOBS_PILL.format(href="login.html", label="Try the job board admin &rarr;")
        elif page == "job_postings.php":
            tail += JOBS_PILL.format(href="active-job-openings.html", label="See the public job board &rarr;")
    html = re.sub(r"</body>", lambda m: tail + "</body>", html, count=1, flags=re.I) if re.search(r"</body>", html, re.I) else html + tail
    dst = OUT / me
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text(html, encoding="utf-8")

size = sum(f.stat().st_size for f in OUT.rglob("*") if f.is_file())
print(f"{len(pages)} pages, {len(assets) - len(missing)} assets, {size / 1e6:.1f} MB -> {OUT}")
if missing:
    print(f"{len(missing)} referenced files missing from the source:")
    for a in sorted(missing)[:40]:
        print("  ", a)
