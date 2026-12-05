"""Copy the images referenced by the demo seed (seed/images.json) from the
ss_v2 public_html folder into the demo output folder, resized and recompressed.

usage: python -I seed/compress_images.py <ss_v2 public_html dir> <demo out dir>
"""
import json
import os
import sys
from urllib.parse import unquote

from PIL import Image

src_root, out_root = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.abspath(__file__))
paths = json.load(open(os.path.join(here, "images.json"), encoding="utf-8"))

MAX_W = {"boards": 1200}
done = skipped = missing = 0
total = 0
for p in paths:
    rel = unquote(p).lstrip("/")
    src = os.path.join(src_root, rel)
    dst = os.path.join(out_root, rel)
    if os.path.exists(dst):
        skipped += 1
        total += os.path.getsize(dst)
        continue
    if not os.path.exists(src):
        missing += 1
        continue
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    try:
        im = Image.open(src)
        fmt = (im.format or "JPEG").upper()
        max_w = MAX_W.get(rel.split("/")[1], 640)
        if im.width > max_w:
            im = im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)
        if fmt in ("JPEG", "JPG", "WEBP"):
            im.convert("RGB").save(dst, fmt if fmt != "JPG" else "JPEG", quality=55, optimize=True, progressive=True)
        elif fmt == "PNG":
            if im.mode not in ("RGB", "RGBA", "P", "L"):
                im = im.convert("RGBA")
            im.save(dst, "PNG", optimize=True)
        elif fmt == "GIF":
            # keep animated gifs as-is
            with open(src, "rb") as a, open(dst, "wb") as b:
                b.write(a.read())
        else:
            im.convert("RGB").save(dst, "JPEG", quality=62, optimize=True)
        done += 1
        total += os.path.getsize(dst)
    except Exception as e:  # unreadable file – copy raw
        print("raw copy", rel, e)
        with open(src, "rb") as a, open(dst, "wb") as b:
            b.write(a.read())
        total += os.path.getsize(dst)

print(f"compressed {done}, existing {skipped}, missing {missing}, total {total / 1e6:.1f} MB")
