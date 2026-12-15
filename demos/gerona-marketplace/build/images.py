"""python build/images.py <path to the CodeIgniter app> <output folder>

Writes the images the demo uses, sized for the web. Saving them again also drops the
camera data (time, phone model, location) that the market photos carry.
"""
import os
import re
import sys

from PIL import Image, ImageOps

app, out = sys.argv[1:3]
here = os.path.dirname(os.path.abspath(__file__))
seed = open(os.path.join(here, "..", "src", "seed.js"), encoding="utf-8").read()
names = set(re.findall(r'"((?:products|category|carousel)/[^"]+)"', seed))
names |= {f for f in os.listdir(os.path.join(app, "assets", "img")) if re.search(r"\.(jpe?g|png|svg)$", f, re.I)}

total = 0
for name in sorted(names):
    src, dst = os.path.join(app, "assets", "img", name), os.path.join(out, "assets", "img", name)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    if name.lower().endswith(".svg"):
        open(dst, "wb").write(open(src, "rb").read())
        continue
    im = ImageOps.exif_transpose(Image.open(src))
    side = 1600 if name.startswith("carousel") else 900
    im.thumbnail((side, side))
    if name.lower().endswith(".png"):
        im.save(dst, optimize=True)
    else:
        im.convert("RGB").save(dst, "JPEG", quality=80, optimize=True, progressive=True)
    total += os.path.getsize(dst)
print(f"{len(names)} images, {total // 1024} KB")
