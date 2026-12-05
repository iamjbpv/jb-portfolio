"""Replace the real physician / clinic details in hospitalv3 with dummy values.

Usage:
  python -I scripts/hospitalv3_scrub.py <hospitalv3 copy root>   # patches application/views in place
Also imported by export_hospitalv3.py, which calls scrub() on every page and
check() on every file it writes.
"""
import re
import sys
from pathlib import Path

DOCTOR = "ALEX M. SAMPLE, MD, FPCP, FPSN"
DOCTOR_TITLE = "Alex M. Sample, MD, FPCP, FPSN"

# Order matters: longer/more specific patterns first.
REPLACEMENTS = [
    (r"(?i)joy\s+d?\.?\s*mallari\s*-?\s*de\s+lara\s*,\s*md\s*,\s*fpcp\s*,\s*fpsn", DOCTOR),
    (r"(?i)joy\s+d?\.?\s*mallari\s*-\s*de\s+lara\s*,\s*md\s*,\s*fpcp\s*,\s*fpsn", DOCTOR),
    (r"(?i)joy\s+d?\.?\s*mallari\s*,\s*md\s*,\s*fpcp\s*,\s*fpsn", DOCTOR_TITLE),
    (r"(?i)joy\s+mallari\s*-\s*de\s+lara\s*,\s*md", "ALEX M. SAMPLE, MD"),
    (r"(?i)dizon-mallari medical clinic", "Sample Dialysis Center"),
    (r"(?i)v\.l\s*makabali memorial hospital", "Demo General Hospital"),
    (r"(?i)accu-renal medical services", "Placeholder Renal Services"),
    (r"(?i)the medical city clark", "Example Medical Center"),
    (r"092 Hi way San Pablo, Mexio, Pampanga", "123 Rizal Ave., Sample City"),
    (r"Brgy Mabiga, Mabalacat, Pampanga", "45 Mabini St., Demo Town"),
    (r"Global Gateway Logistics City, Clark Free Port Zone", "7 Example Blvd., Placeholder City"),
    (r"Medical Arts Building Rm 2113", "Medical Arts Building Rm 100"),
    (r"Wed 10-12nn Room 210", "Wed 10-12nn Room 101"),
    (r"Tel # [0-9() /]*\d", "Tel # (000) 000-0000"),
    (r"100839", "0000000"),
]

# Anything matching these after scrubbing means a real detail slipped through.
BLOCKED = re.compile(
    r"(?i)mallari|de\s+lara|dizon|makabali|accu-renal|medical city clark|pampanga|"
    r"mabalacat|clark free port|100839|09156285228|4353646|4361275|09267200990|"
    r"6245699|09430100581"
)


def scrub(text: str) -> str:
    for pat, rep in REPLACEMENTS:
        text = re.sub(pat, rep, text)
    return text


def check(text: str, where: str) -> None:
    m = BLOCKED.search(text)
    if m:
        raise SystemExit(f"real detail {m.group(0)!r} still present in {where}")


def main(root: str) -> None:
    views = Path(root) / "application" / "views"
    changed = 0
    for f in views.rglob("*.php"):
        src = f.read_text(encoding="utf-8", errors="surrogateescape")
        out = scrub(src)
        check(out, str(f))
        if out != src:
            f.write_text(out, encoding="utf-8", errors="surrogateescape")
            changed += 1
    print(f"scrubbed {changed} view files under {views}")


if __name__ == "__main__":
    main(sys.argv[1])
