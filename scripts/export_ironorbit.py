"""Export the IronOrbit marketing site (static HTML, 2018) into a portfolio demo.

Usage: python scripts/export_ironorbit.py <site root> public/projects/ironorbit

Copies every page reachable from index.html (plus the thank-you pages the forms redirect to)
and the assets they use, then:
  * removes Google Tag Manager (which loaded the client's Analytics, Facebook and LinkedIn tags)
    and the reCAPTCHA loader,
  * adds demo-shim.js, which answers the forms' mail.php / email.php calls in the browser so
    subscribe and contact forms still show their "Thank you" message or thank-you page,
  * switches YouTube embeds to youtube-nocookie.com,
  * leaves out the client's PDF brochures (their links become "#"),
  * adds a "Static demo" link back to the portfolio (hidden with ?capture).
"""
import posixpath
import re
import shutil
import sys
from pathlib import Path

SRC = Path(sys.argv[1])
OUT = Path(sys.argv[2])
SITE_HOST = re.compile(r"^https?://(?:www\.)?ironorbit\.com/", re.I)

SHIM = r"""/* Portfolio demo: stands in for the site's mail backend and reCAPTCHA. */
(function () {
  "use strict";
  var widgets = [];
  // reCAPTCHA keys only work on the client's domain; make every check pass instantly.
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
      var w = widgets[id || 0] || widgets[widgets.length - 1] || {};
      setTimeout(function () { if (typeof w.callback === "function") w.callback("demo-token"); }, 300);
    },
    reset: function () {},
    getResponse: function () { return "demo-token"; },
    ready: function (fn) { fn(); },
  };
  // Answer jQuery AJAX posts to the PHP mailers as they did on success.
  function install(jq) {
    if (!jq || !jq.ajaxTransport || jq.__demoShim) return;
    jq.__demoShim = true;
    jq.ajaxTransport("+*", function (opts) {
      if (!/\.php(\?|$)/.test(opts.url || "")) return;
      return {
        send: function (headers, done) {
          setTimeout(function () { done(200, "OK", { text: "Thank you!" }); }, 500);
        },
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
    // The lead form used to download the client's PDF guide; the demo just says thanks.
    window.download_file = function () {};
    if (typeof window.onloadCallback === "function") { try { window.onloadCallback(); } catch (e) {} }
    [].forEach.call(document.querySelectorAll(".g-recaptcha"), function (el) { if (!el.children.length) widget(el); });
    // Plain (non-AJAX) form posts to a mailer go to the page's thank-you page, if it has one.
    document.addEventListener("submit", function (e) {
      var f = e.target, action = f.getAttribute("action") || "";
      if (e.defaultPrevented || !/\.php(\?|$)/.test(action)) return;
      e.preventDefault();
      var r = f.querySelector("input[name=redirect]");
      location.href = r && r.value ? r.value : "thank_you.html";
    });
  });
})();
"""

PILL = """
<a id="static-demo-pill" href="/#projects" style="position:fixed;left:16px;bottom:16px;z-index:99999;padding:8px 14px;border-radius:9999px;background:rgba(20,20,20,.88);border:1px solid rgba(255,255,255,.25);color:#fff;font:500 13px/1.2 system-ui,sans-serif;text-decoration:none;backdrop-filter:blur(6px)">Static demo &middot; Back to portfolio</a>
<script>if (/[?&]capture/.test(location.search)) document.getElementById('static-demo-pill').remove();</script>
"""

TRACKING = re.compile(r"googletagmanager|google-analytics|gtag\(|fbq\(|connect\.facebook\.net|snap\.licdn|_linkedin", re.I)


def strip_blocks(html: str, tag: str, pred) -> str:
    return re.sub(rf"<{tag}\b[^>]*>.*?</{tag}>", lambda m: "" if pred(m.group(0)) else m.group(0), html, flags=re.S | re.I)


def resolve(page: str, ref: str):
    """Site-relative path for a reference on `page`, or None if it's external/not a file."""
    ref = ref.strip()
    ref = SITE_HOST.sub("/", ref)
    if not ref or re.match(r"^(?:[a-z]+:|//|#|\{|\$)", ref, re.I):
        return None
    ref = re.split(r"[?#]", ref)[0]
    if not ref:
        return None
    base = "" if ref.startswith("/") else posixpath.dirname(page)
    path = posixpath.normpath(posixpath.join(base, ref.lstrip("/")))
    if path.startswith(".."):
        return None
    if (SRC / path).is_dir():
        path = posixpath.join(path, "index.html")
    return path


def rel(from_page: str, target: str) -> str:
    r = posixpath.relpath(target, posixpath.dirname(from_page) or ".")
    return r


pages, queue, assets, missing = set(), ["index.html"], set(), set()
ATTR = re.compile(r"""\b(href|src|data-src|poster|value)\s*=\s*(["'])(.*?)\2""", re.I | re.S)
URL = re.compile(r"""url\(\s*(['"]?)([^'")]+)\1\s*\)""", re.I)

while queue:
    page = queue.pop()
    if page in pages or not (SRC / page).is_file():
        continue
    pages.add(page)
    html = (SRC / page).read_text(encoding="utf-8", errors="replace")
    html = strip_blocks(html, "script", lambda b: bool(TRACKING.search(b)))
    html = strip_blocks(html, "noscript", lambda b: bool(TRACKING.search(b)))
    for m in ATTR.finditer(html):
        attr, ref = m.group(1).lower(), m.group(3)
        if attr == "value" and not ref.endswith(".html"):
            continue
        path = resolve(page, ref)
        if not path:
            continue
        if path.endswith(".html"):
            queue.append(path)
        elif attr != "value":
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

# Empty the output folder (not the folder itself, which a shell or server may have open).
OUT.mkdir(parents=True, exist_ok=True)
for child in OUT.iterdir():
    shutil.rmtree(child) if child.is_dir() else child.unlink()

# Client brochures (PDF) aren't copied; their links become inert.
assets = {a for a in assets if not a.lower().endswith(".pdf")}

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

for page in sorted(pages):
    html = (SRC / page).read_text(encoding="utf-8", errors="replace")
    html = strip_blocks(html, "script", lambda b: bool(TRACKING.search(b)))
    html = strip_blocks(html, "noscript", lambda b: bool(TRACKING.search(b)))
    html = re.sub(r"<!--\s*(?:End\s+)?Google Tag Manager[^>]*-->", "", html, flags=re.I)
    html = re.sub(r"<script[^>]*google\.com/recaptcha/api\.js[^>]*>\s*</script>", "", html, flags=re.I)
    html = html.replace("www.youtube.com/embed/", "www.youtube-nocookie.com/embed/")

    # Absolute links to the live site point at the local copy instead.
    def fix(m):
        attr, q, ref = m.group(1), m.group(2), m.group(3)
        if SITE_HOST.match(ref) or ref.startswith("/") and not ref.startswith("//"):
            p = resolve(page, ref)
            if p and (p in pages or p in assets):
                tail = ref[len(re.split(r"[?#]", ref)[0]):]
                return f"{attr}={q}{rel(page, p)}{tail}{q}"
        return m.group(0)

    html = re.sub(r"""\b(href|src)\s*=\s*(["'])(.*?)\2""", fix, html, flags=re.I)
    html = re.sub(r"""href\s*=\s*(["'])[^"']*\.pdf\1""", 'href="#"', html, flags=re.I)
    shim = f'<script src="{rel(page, "demo-shim.js")}"></script>'
    html = re.sub(r"<head([^>]*)>", lambda m: f"<head{m.group(1)}>\n{shim}", html, count=1, flags=re.I)
    html = re.sub(r"</body>", PILL + "</body>", html, count=1, flags=re.I) if re.search(r"</body>", html, re.I) else html + PILL
    dst = OUT / page
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text(html, encoding="utf-8")

# The 2019 referral landing page (a WordPress template), rebuilt as static HTML in demos/.
REFERRAL = Path(__file__).resolve().parent.parent / "demos" / "ironorbit-referral"
if REFERRAL.is_dir():
    (OUT / "referral").mkdir(exist_ok=True)
    for f in REFERRAL.iterdir():
        text = f.read_text(encoding="utf-8")
        if f.name == "index.html":
            text = text.replace("</body>", PILL + "</body>", 1)
        (OUT / "referral" / f.name).write_text(text, encoding="utf-8")
    pages.add("referral/index.html")

size = sum(f.stat().st_size for f in OUT.rglob("*") if f.is_file())
print(f"{len(pages)} pages, {len(assets) - len(missing)} assets, {size / 1e6:.1f} MB -> {OUT}")
if missing:
    print(f"{len(missing)} referenced files missing from the source:")
    for a in sorted(missing)[:40]:
        print("  ", a)
