"""Export the Coursebank front-end pages as a static demo.

    python -I scripts/export_coursebank.py <path to the coursebank repo> public/projects/coursebank

The pages are plain HTML. This fixes their links and scripts, swaps filler text for sample text, replaces the
calls to a test server with sample data, and turns the images into WebP.
"""
import html as H
import re
import shutil
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))
from coursebank_text import ANSWERS, BLOGS, COLORS, COURSES, FILLER, TRACK, WEEKS  # noqa: E402

BLOCKED = re.compile(r"l[oö]rem|duis aute|phasellus|mauris|tmtg|mockapi|sendy|coursebank\.ph|994-763|adasdasda|first item's accordion", re.I)
FILLER_RE = re.compile(r">([^<>]*(?:[Ll][oö]rem|Duis aute|Mauris euismod|Phasellus)[^<>]*)<")
ICONS = "https://cdn.jsdelivr.net/npm/bootstrap-icons@1.10.3/font/bootstrap-icons.css"
TITLES = {
    "index": "Coursebank", "about": "About", "activity-page": "Week 1", "activity-page-start": "Welcome to UX Design",
    "course-single-page": "UX Design Professional Certificate", "course_list": "Courses", "forgot-password": "Reset Password",
    "future-skill-courses": "Future Skills Courses", "honor": "Honor Code", "login": "Sign In", "partner-single": "iAcademy",
    "partners": "Partners", "privacy": "Privacy Policy", "search": "Search", "signup": "Sign Up",
    "softskills-courses": "Soft Skills Courses", "specialization-course": "UI / UX Designer Track", "tos": "Terms of Service",
}
SCRIPTS = "".join(f'\n  <script src="./js/{f}"></script>' for f in
                  ("jquery-3.1.1.min.js", "bootstrap.bundle.min.js", "slick.min.js", "scripts.js", "demo.js"))
# Where links without an address should go, by their text.
LINKS = [
    (r"^Future Skills$", "./future-skill-courses.html"), (r"^Soft Skills$", "./softskills-courses.html"),
    (r"^UI / UX Designer Track$", "./specialization-course.html"),
    (r"^Login$", "./login.html"), (r"^(Join our community|It’s absolutely free!|Enroll Now!)$", "./signup.html"),
    (r"^(Contact Us|contact technical support)$", "./about.html#contact"), (r"^Blogs$", "./index.html#blogs"),
    (r"^Read More$", "./course-single-page.html"), (r"^View All Soft Skills", "./softskills-courses.html"),
    (r"^View all (bundles|Program)|^Show all$", "./specialization-course.html"),
    (r"^(View all Courses|Categories|Management|Engineering|Sales|Marketing|Finance|HR|IT|Operations)$", "./course_list.html"),
    (r"^(Information Technology|Business) ", "./specialization-course.html"), (r"^website$", "./index.html"),
]


def sub(pattern, new, text, where, count=None, flags=re.S):
    text, n = re.subn(pattern, new, text, flags=flags)
    if n == 0 or (count and n != count):
        raise SystemExit(f"{where}: {pattern!r} matched {n} times")
    return text


def each(prefix, values, text, where):
    """Replace the text after each `prefix` with the next value."""
    queue = iter(values)
    return sub(rf"({prefix})[^<]*", lambda m: m[1] + next(queue), text, where, len(values))


def plain(markup):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", markup)).strip()


def fix_links(html, where):
    for old, new in (("/courses?latest", "./course_list.html"), ("/courses", "./course_list.html"),
                     ("/partners", "./course_list.html"),  # labelled "Latest Courses"
                     ("/blog", "./index.html#blogs"), ("/", "./index.html"), ("./", "./index.html")):
        html = html.replace(f'href="{old}"', f'href="{new}"')
    html = re.sub(r'href="/([a-z-]+\.html)"', r'href="./\1"', html)
    for old, new in (("Action", "Future Skills"), ("Another action", "Soft Skills"), ("Something else here", "UI / UX Designer Track")):
        html = re.sub(rf'(<a class="dropdown-item"[^>]*>){old}</a>', rf"\1{new}</a>", html)

    def resolve(m):
        text = plain(m[3])
        if text in ("", "Explore"):
            return m[0]
        target = next((t for pattern, t in LINKS if re.search(pattern, text)), None)
        if not target:
            target = "#"
            if "Sample review" not in text and "item-title" not in m[3]:
                print(f"{where}: no page for link {text[:60]!r}")
        return f'{m[1]}href="{target}"{m[2]}{m[3]}</a>'

    return re.sub(r'(<a\b[^>]*)href="(?:#|)"([^>]*>)(.*?)</a>', resolve, html, flags=re.S)


def fix_courses(html):
    """Give each card its own title instead of one repeated title."""
    seen = {}

    def card(m):
        photo = re.search(r'class="img-item"[^>]*src="\./images/([^"]+)"', m[0])
        if not photo:  # the home page's script builds its own cards
            return m[0]
        photo = photo[1]
        pool = COURSES[photo]
        category, title, company = pool[seen.get(photo, 0) % len(pool)]
        seen[photo] = seen.get(photo, 0) + 1
        logo = "course-company-placeholder.png" if company == "A" else "course-company-placeholder-2.png"
        out = sub(r'background-color: [^"]*">[^<]*</div>', f'background-color: {COLORS[category]}">{category}</div>', m[0], "card", 1)
        out = sub(r"course-company-placeholder(-2)?\.png", logo, out, "card", 1)
        out = each(r'<h2 class="course-title">', ["I ACADEMY" if company == "A" else "Coursebank"], out, "card")
        return each(r'<p class="course-description[^>]*>', [title], out, "card")

    return re.sub(r'<div class="category-badge" style.*?<div class="course-start">', card, html, flags=re.S)


def fix_home(html):
    html = sub(r'<div class="modal fade" id="staticBackdrop".*?(?=<script)', "", html, "index", 1)
    html = sub(r'(<section class="section-blogs-container")', r'\1 id="blogs"', html, "index", 1)
    head, tail = html.split('id="blogs"')
    html = head + 'id="blogs"' + each(r'<h2 class="item-title">(?=UI / UX)', BLOGS, tail, "index")
    html = each(r'<p class="mb-0 fw-bold text-dark-1">', [f"Sample student {i}" for i in range(1, 7)], html, "index")
    html = sub(r"What our students says about coursebank", "What our students say about Coursebank", html, "index", 1)

    html, script = html.split("<script>", 1)
    for old, new in (("https://discovery.tmtg-clone.click/api/v1/courses/", "demo:courses"),
                     ("https://discovery.tmtg-clone.click/api/v1/programs/", "demo:programs"),
                     ("https://tmtg-clone.click/api/courses/", "demo:courses/")):
        script = sub(re.escape(old), new, script, "index", 1)
    script = re.sub(r"^\s*//[^\n]*\n", "", script, flags=re.M)
    script = re.sub(r"^\s*console\.log\([^\n]*\);\n", "", script, flags=re.M)
    # A tab added its courses below the old ones instead of replacing them.
    script = sub(r"(g\.forEach\(\(course\) => \{)", r"$('.courses-list-container').html('');\n            \1", script, "index", 1)
    script = sub(r"background-color: #387aa6\">' \+ data\.topics", "background-color: ' + data.color + '\">' + data.topics", script, "index", 1)
    script = sub(r"href=\"/courses/' \+ data\.canonical_course_run_key \+ '\"", 'href="./course-single-page.html"', script, "index", 1)
    return html + "<script>" + script


def page(path):
    name = path.stem
    html = re.sub(r"<!--.*?-->", "", path.read_text("utf-8"), flags=re.S)

    # Answers first: they hold tags, so they are swapped as whole blocks.
    answers = iter([ANSWERS[t] for t in FILLER[name] if t in ANSWERS])
    html = re.sub(r'(<div class="accordion-body">)\s*<strong>This is the first.*?</div>', lambda m: m[1] + next(answers) + "</div>", html, flags=re.S)
    if next(answers, None):
        raise SystemExit(f"{name}: an answer was not used")
    texts = iter(FILLER[name])

    def fill(m):
        gap = " " if m[1].lstrip().startswith("is ") else ""  # follows the partner's name on the same line
        return f">{gap}{H.escape(next(texts), quote=False)}<"

    html, n = FILLER_RE.subn(fill, html)
    if n != len(FILLER[name]):
        raise SystemExit(f"{name}: {n} filler blocks, {len(FILLER[name])} texts")

    if name == "index":
        html = fix_home(html)
    elif name == "course-single-page":
        html = each(r'<h3 class="mb-3">', WEEKS, html, name)
        html = html.replace("There are 5 Modules", "There are 7 Modules").replace("Mary Ann Saldo", "Sample Instructor").replace("DICT-ICT007r", "CB-UX101")
    elif name == "specialization-course":
        html = each(r'<p class="course-description[^>]*>', TRACK, html, name)
        html = html.replace("7 Courses", "5 Courses")
    elif name == "partners":
        # Two labels did not match the logo above them.
        html = sub(r'(pdat-lg\.png".*?<span>)[^<]*', r"\1Professional Development and Advancement Training Center", html, name, 1)
        html = sub(r'(triang-lg\.png".*?<span>)[^<]*', r"\1Insurance Institute for Asia and the Pacific", html, name, 1)
    elif name == "about":
        html = html.replace("Open EdX©", "Open edX®").replace("INCORPORATED10F", "INCORPORATED<br>10F")
        html = sub(r"<p>CB E-CADEMY", '<p id="contact">CB E-CADEMY', html, name, 1)
    elif name == "course_list":
        html = html.replace("Prepare fot Industry", "Prepare for Industry")
    elif name == "search":
        html = html.replace("12 results", "6 results")
    elif name == "softskills-courses":
        html = html.replace("What is Soft Skills?", "What are Soft Skills?")
        html = sub(r'wide-detail-placeholder">', 'wide-detail-placeholder" id="overview">', html, name, 1)
        html = sub(r'(<div class="contained-wrapper pt-6 pb-6")(>\s*<section class="will-learn-section">)', r'\1 id="courses"\2', html, name, 1)
    elif name == "activity-page":
        # Four panels shared one id, so they all opened together.
        items = html.split('<div class="accordion-item">')
        html = '<div class="accordion-item">'.join(re.sub(r"flush-(collapse|heading)Two", rf"flush-\g<1>{i}", part) for i, part in enumerate(items))
    elif name == "forgot-password":
        html = html.replace("adasdasda@gg.com", "name@example.com")
        html = sub(r"// \$\('#forgotPasswordForm'\)\.submit\(\);\s*// \$\('#forgotPassSent'\)[^\n]*", "$('#forgotPasswordForm').submit();", html, name, 1)
        html = sub(r"\$\('#forgotPassSent'\)\.modal\('show'\);\s*// (\$\('#submitBtn'\)[^\n]*)", r"\1", html, name, 1)
    elif name == "signup":
        html = sub(r'(USER NAME</label>\s*<input[^>]*placeholder=")Enter your full name', r"\1Enter your user name", html, name, 1)

    html = html.replace("learn@coursebank.ph", "learn@example.com").replace("+63 994-763-6652", "+63 900 000 0000")
    html = fix_links(fix_courses(html), name)
    html = re.sub(r'<a class="btn text-primary"\s*href="http://sendy[^"]*"', '<a class="btn text-primary demo-subscribe" href="#"', html)
    for old, new in (('<button class="btn text-primary">Subscribe</button>', '<a class="btn text-primary demo-subscribe" href="#">Subscribe</a>'),
                     ('<button class="btn btn-primary mt-2">Join our community</button>', '<a class="btn btn-primary mt-2" href="./signup.html">Join our community</a>'),
                     ('<button class="btn btn-primary">Enroll Now!</button>', '<a class="btn btn-primary" href="./signup.html">Enroll Now!</a>'),
                     # Bootstrap 4 names on a Bootstrap 5 page, so the menus never opened.
                     ("data-toggle=", "data-bs-toggle="), ("data-target=", "data-bs-target="),
                     ("https://www.youtube.com/embed/", "https://www.youtube-nocookie.com/embed/"),
                     ("fonts.googleapis.com./css2", "fonts.googleapis.com/css2"), ('href="./css/bootstrap-icons.css"', f'href="{ICONS}"')):
        html = html.replace(old, new)
    html = re.sub(r'(class="d-flex accordion-container"[^>]*)aria-expanded="true"', r'\1aria-expanded="false"', html)

    # One set of local scripts in an order that works: jQuery used to load after the code that needs it.
    html = re.sub(r"\s*<script[^>]*\bsrc=[^>]*>\s*</script>", "", html)
    html = re.sub(r"\s*<script>\s*</script>", "", html)
    mark = "<script>" if "<script>" in html else "</body>"
    html = html.replace(mark, SCRIPTS.strip() + "\n  " + mark, 1)
    html = re.sub(r'\s*<link rel="preconnect"[^>]*>', "", html)
    title = TITLES[name] + ("" if name == "index" else " | Coursebank")
    html = sub(r"</head>", f'  <title>{title}</title>\n  <meta name="robots" content="noindex" />\n  <link rel="stylesheet" href="./css/demo.css" />\n</head>', html, name, 1)
    return re.sub(r"[ \t]+\n", "\n", html)


def main(repo, out):
    if out.exists():
        shutil.rmtree(out)
    (out / "css").mkdir(parents=True)
    (out / "js").mkdir()
    files = {path.name: page(path) for path in sorted(repo.glob("*.html"))}
    for name in ("bootstrap.css", "styles.css", "slick.css"):
        files["css/" + name] = (repo / "css" / name).read_text("utf-8")
    # The phone-size hero photo is not in the repo; the full one works.
    files["css/styles.css"] = files["css/styles.css"].replace("hero-banner-sm.png", "hero-banner.png")
    for name in ("jquery-3.1.1.min.js", "bootstrap.bundle.min.js", "slick.min.js"):
        files["js/" + name] = re.sub(r"\n//# sourceMappingURL=.*", "", (repo / "js" / name).read_text("utf-8"))
    files["js/scripts.js"] = (
        "// Point the arrow up while a question is open.\n"
        '$(document).on("show.bs.collapse hide.bs.collapse", ".accordion-collapse", function (e) {\n'
        '  $(this).closest(".accordion-item").find(".icon-container i")\n'
        '    .attr("class", "bi bi-chevron-" + (e.type === "show" ? "up" : "down"));\n});\n')
    files["css/demo.css"] = (HERE.parent / "demos/coursebank/demo.css").read_text("utf-8")
    files["js/demo.js"] = (HERE.parent / "demos/coursebank/demo.js").read_text("utf-8")

    ref = re.compile(r"(\.{1,2}/images/)([^\"')\s]+)\.(?:png|jpg)")
    used = {"course-placeholder", "course-placeholder-2", "course-placeholder-3"}
    for name, text in files.items():
        used.update(m[2] for m in ref.finditer(text))
        text = ref.sub(r"\1\2.webp", text)
        if m := BLOCKED.search(text):
            raise SystemExit(f"{name}: blocked text {text[max(0, m.start() - 60):m.end() + 40]!r}")
        (out / name).write_text(text, "utf-8", newline="\n")
    for stem in sorted(used):
        source = next((p for e in ("png", "jpg") if (p := repo / "images" / f"{stem}.{e}").exists()), None)
        if not source:
            print("missing image", stem)
            continue
        image = Image.open(source)
        image = image.convert("RGBA" if image.mode in ("RGBA", "P", "LA") else "RGB")
        if image.width > 1920:
            image = image.resize((1920, round(image.height * 1920 / image.width)))
        target = out / "images" / f"{stem}.webp"
        target.parent.mkdir(parents=True, exist_ok=True)
        image.save(target, quality=82, method=6)
    size = sum(p.stat().st_size for p in out.rglob("*") if p.is_file())
    print(f"{len(list(out.glob('*.html')))} pages, {len(used)} images, {size / 1e6:.1f} MB -> {out}")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
