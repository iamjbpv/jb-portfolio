"""Export the jjholistichealth WordPress theme, rendered on sample content, as a static demo.

Render the pages first, one file per key:
  php -n scripts/jjholistic_render.php <theme dir> <key> > <html dir>/<key>.html

Usage: python -I scripts/export_jjholistic.py <theme dir> <html dir> demos/jjholistic public/projects/jjholistic
"""
import re
import shutil
import sys
from pathlib import Path

from PIL import Image, ImageOps

theme, html_dir, demo, out = map(Path, sys.argv[1:5])
if out.exists():
    shutil.rmtree(out)
(out / "theme/css").mkdir(parents=True)

CDN = "https://cdn.jsdelivr.net/npm"
HEAD = f"""<meta name="robots" content="noindex, nofollow">
    <link rel="stylesheet" href="theme/css/jjholistichealth.css">
    <link rel="stylesheet" href="theme/css/slick.css">
    <link rel="stylesheet" href="theme/css/slick-theme.css">
    <link rel="stylesheet" href="theme/css/bootstrap-datepicker.min.css">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/bootstrap-datetimepicker/4.17.47/css/bootstrap-datetimepicker.min.css">
    <link rel="stylesheet" href="demo.css">
    <script src="{CDN}/jquery@3.6.1/dist/jquery.min.js"></script>"""
FOOT = f"""<script src="{CDN}/bootstrap@5.1.3/dist/js/bootstrap.bundle.min.js"></script>
<script src="{CDN}/moment@2.29.4/min/moment.min.js"></script>
<script src="{CDN}/bootstrap-datepicker@1.9.0/dist/js/bootstrap-datepicker.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/bootstrap-datetimepicker/4.17.47/js/bootstrap-datetimepicker.min.js"></script>
<script src="demo.js"></script>"""

# Real contact details, people and patients stay out of the demo.
REPLACE = [
    ("+1 800 634 3363", "(555) 010-0142"),
    ("support@jjholistichealth.com", "hello@example.com"),
    ("Johnson and Johnson Holistic", "J&J Holistic"),
    ("Holisitic", "Holistic"), ("Hollistic", "Holistic"), ("Theraphy", "Therapy"), ("Endoctrine", "Endocrine"),
    ("theme/images/about/core-value-1.png", "theme/images/featured/aromatherapy.png"),
    ("theme/images/about/mission-img.png", "theme/images/about/mission-herbs.png"),
    ("theme/images/about/core-value-2.png", "theme/images/about/value-spices.png"),
    ("theme/images/about/core-value-3.png", "theme/images/about/value-tea.png"),
]
# The About page had photos of the clinic's real staff and a patient. These crops of the theme's own herb, spice and
# tea pictures take their place: new name -> (source, crop box in pixels, or None for the whole picture, shape).
STAND_INS = {
    "images/about/mission-herbs.png": ("images/welcome-img.png", (0, 0, 418, 460), (696, 560)),
    "images/about/value-spices.png": ("images/banner/about-us.png", None, (572, 352)),
    "images/about/value-tea.png": ("images/blog-sample-1.jpg", None, (572, 352)),
}
STEPS = [
    ("Book a visit", "Pick a time and tell us what you would like help with."),
    ("Fill in the forms", "Complete the health questionnaires online before you come in."),
    ("Meet your therapist", "Talk through your answers, habits and goals together."),
    ("Follow your plan", "Leave with a food and lifestyle plan, then check in again."),
]
BLOCKED = re.compile(r"(?i)krystal|dwa[yn][a-z]*|johnson|frisco|avon ln|634 3363|jjholistichealth\.com|usebasin|youtube|testimonial-|success-stories|about/(?:mission-img|core-value)")

pages = {p.stem for p in html_dir.glob("*.html")}
assets: set[str] = set()


def link(m: re.Match) -> str:
    path = m.group(1).strip("/")
    if path == "":
        return 'href="index.html"'
    if path in pages:
        return f'href="{path}.html"'
    return 'href="#" data-demo-off'


def steps(html: str) -> str:
    it = iter(STEPS)

    def one(m: re.Match) -> str:
        title, text = next(it, ("Step", ""))
        return m.group(1) + title + m.group(2) + text + m.group(3)

    return re.sub(r"(<h3[^>]*>\s*)Lorem Ipsum(\s*</h3>\s*<p[^>]*>\s*)Lorem ipsum dolor sit amet[^<]*?(\s*</p>)", one, html)


out_pages = {}
for f in sorted(html_dir.glob("*.html")):
    html = f.read_text(encoding="utf-8")
    html = html.replace("<!DOCTYPE <!DOCTYPE html>", "<!DOCTYPE html>").replace("<!--HEAD-->", HEAD).replace("<!--FOOT-->", FOOT)
    html = re.sub(r"<!--.*?-->", "", html, flags=re.S)
    html = re.sub(r'\s*<(?:meta name="msapplication|link rel="(?:icon|apple-touch-icon)")[^>]*>', "", html)
    html = html.replace('"//cdn.jsdelivr.net', '"https://cdn.jsdelivr.net')
    # the footer has the real street address over two lines
    html = re.sub(r"4645 Avon Ln\s*Suite 340\s*Frisco, TX 75033, USA", "100 Sample Street<br>Springfield, USA", html)
    for a, b in REPLACE:
        html = html.replace(a, b)
    html = steps(html)
    # The banner showed two or three squeezed slides side by side on tablets; keep one at every width.
    if f.name == "index.html":
        html = re.sub(r"(slidesToShow|slidesToScroll): [23]\b", r"\1: 1", html)
    if f.name.startswith("service-"):
        html = re.sub(r"Lorem ipsum dolor sit amet[^<]*", "Not sure where to start? Book a visit.", html)
    html = re.sub(r"Lorem ipsum dolor sit amet[^<]*", "Food and daily habits affect the whole body. Pick a topic below to see how a nutrition plan can support it.", html)
    html = re.sub(r"Adipiscing elit[^<]*", "Send a question or ask for a visit, and the team will get back to you.", html)
    html = re.sub(r"<iframe\b.*?</iframe>", '<div class="demo-video" style="background-image:url(theme/images/main-hero/banner-img2.png)"><span>The clinic video is not part of this demo</span></div>', html, flags=re.S)
    html = re.sub(r'(<form\b[^>]*?)\saction="[^"]*"', r'\1 action="#"', html)
    html = re.sub(r'href="(?:https?://(?:www\.)?(?:linkedin|twitter|instagram|facebook)\.com[^"]*|https://poporganics\.net/?)"(?: target="_blank")?', 'href="#" data-demo-off', html)
    html = re.sub(r'href="(/[^"]*)"', link, html)
    html = html.replace('class="back-anchor me-auto" href=""', 'class="back-anchor me-auto" href="blog.html"')
    html = re.sub(r"(<button(?![^>]*\btype=)[^>]*>\s*(?:READ MORE|LEARN MORE)\s*</button>)", r'<a href="about-us.html">\1</a>', html)
    # the sub menu only had Bootstrap's example entries
    menus = iter([["service-digestion-lnt", "service-herbal-endocrine-steam", "service-foot-detox"], []])
    names = {"service-digestion-lnt": "Digestion LNT", "service-herbal-endocrine-steam": "Herbal Endocrine Steam", "service-foot-detox": "Foot Detox"}

    def menu(_: re.Match) -> str:
        keys = next(menus, [])
        if keys:
            return "".join(f'<li><a class="dropdown-item" href="{k}.html">{names[k]}</a></li>' for k in keys)
        return "".join(f'<li><a class="dropdown-item" href="#">{n}</a></li>' for n in ("Stress", "Digestion", "Allergies"))

    html = re.sub(r'<li><a class="dropdown-item" href="#">Action</a></li>.*?Something else here</a></li>', menu, html, flags=re.S)
    out_pages[f.name] = html

# The home slider opens on a photo of a patient: keep the building slide and use a photo from the theme for the other.
css = (theme / "css/jjholistichealth.css").read_text(encoding="utf-8")
css = css.replace("../images/main-hero/banner-img1.png", "../images/hero-images/hero-3.jpg")
css = re.sub(r"/\*# sourceMappingURL=.*?\*/", "", css)
for html in out_pages.values():
    assets.update(re.findall(r"theme/(images/[^\"')?]+)", html))
assets.update(m for m in re.findall(r"url\(\"?\.\./(images/[^\"')]+)", css))

renames = {}
for ref in sorted(assets):
    dst = out / "theme" / ref
    dst.parent.mkdir(parents=True, exist_ok=True)
    if ref == "images/kids/welcome-fruit.png":  # the fruit half of the kids welcome picture, without the child
        im = Image.open(theme / "images/kids/welcome-img.png").convert("RGBA")
        im = im.crop((int(im.width * 0.74), int(im.height * 0.1), im.width, int(im.height * 0.9)))
        im = im.crop(im.getbbox())
    elif ref in STAND_INS:
        source, box, shape = STAND_INS[ref]
        im = Image.open(theme / source).convert("RGB")
        im = ImageOps.fit(im.crop(box) if box else im, shape, Image.LANCZOS)
    elif not (theme / ref).exists():
        print("MISSING", ref)
        continue
    elif ref.endswith(".svg") or (theme / ref).stat().st_size < 40_000:
        shutil.copy(theme / ref, dst)
        continue
    else:
        im = Image.open(theme / ref)
        im = im.convert("RGBA" if "A" in im.getbands() or "transparency" in im.info else "RGB")
    new = dst.with_suffix(".webp")
    im.thumbnail((1920, 1920))
    im.save(new, "WEBP", quality=82, method=6)
    renames[ref] = str(Path(ref).with_suffix(".webp")).replace("\\", "/")


def rename(text: str) -> str:
    for a in sorted(renames, key=len, reverse=True):
        text = text.replace(a, renames[a])
    return text


for name, html in out_pages.items():
    html = rename(html)
    if m := BLOCKED.search(html):
        raise SystemExit(f"blocked text {m.group(0)!r} still in {name}")
    (out / name).write_text(html, encoding="utf-8")
(out / "theme/css/jjholistichealth.css").write_text(rename(css), encoding="utf-8")
for name in ("slick.css", "slick-theme.css", "bootstrap-datepicker.min.css"):
    shutil.copy(theme / "css" / name, out / "theme/css" / name)
for f in ("demo.css", "demo.js"):
    shutil.copy(demo / f, out / f)
print(len(out_pages), "pages,", len(assets), "images,", round(sum(f.stat().st_size for f in out.rglob("*") if f.is_file()) / 1048576, 2), "MB")
