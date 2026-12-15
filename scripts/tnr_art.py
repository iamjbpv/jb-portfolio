"""Draw the black-and-white sample artwork for the TNR demo. Everything is generated here, no photos are used.

Usage: python -I scripts/tnr_art.py <output folder>
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
W, H = 1400, 1200
Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
x, y = X / W, Y / H


def noise(seed, cell, stretch=(1, 1), octaves=4):
    """Smooth cloud-like noise between 0 and 1."""
    rng, total, amp = np.random.default_rng(seed), np.zeros((H, W), np.float32), 1.0
    for o in range(octaves):
        cw, ch = max(2, int(cell * stretch[0] / 2**o)), max(2, int(cell * stretch[1] / 2**o))
        g = rng.random((H // ch + 3, W // cw + 3)).astype(np.float32)
        total += amp * np.asarray(Image.fromarray(g).resize((g.shape[1] * cw, g.shape[0] * ch), Image.BICUBIC))[:H, :W]
        amp /= 2
    lo, hi = total.min(), total.max()
    return (total - lo) / (hi - lo)


def shape(draw_fn, blur=1.2):
    """Antialiased mask drawn with PIL, 0 to 1."""
    im = Image.new("L", (W, H), 0)
    draw_fn(ImageDraw.Draw(im))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(blur)), np.float32) / 255


def over(base, value, mask):
    return base * (1 - mask) + value * mask


def glow(cx, cy, r):
    return np.exp(-(((x - cx) * W) ** 2 + ((y - cy) * H) ** 2) / (2 * (r * W) ** 2))


def save(name, a, seed=1, vignette=0.45, grain=0.05):
    rng = np.random.default_rng(seed)
    a = a * (1 - vignette * np.clip(((x - 0.5) ** 2 + (y - 0.5) ** 2) * 2, 0, 1))
    g = rng.normal(0, 1, (H, W)).astype(np.float32)
    g = (g + np.roll(g, 1, 0) + np.roll(g, 1, 1) + np.roll(g, (1, 1), (0, 1))) / 3
    a = np.clip(a + g * grain, 0, 1)
    Image.fromarray((a * 255).astype(np.uint8)).save(out / f"{name}.webp", "WEBP", quality=74, method=6)


def water(seed, top, base=0.16, light=0.5):
    depth = np.clip((y - top) / (1 - top), 0, 1)
    ripples = noise(seed, 120, (2.4, 0.12), 4) * 0.6 + noise(seed + 1, 40, (3, 0.12), 3) * 0.4
    return base + (ripples ** 3) * light * (0.5 + depth)


def ridge(seed, level, rough, cell=420):
    line = noise(seed, cell, (1, 1), 6)[H // 2]
    return (y > (level - (line - 0.5) * rough)[None, :]).astype(np.float32)


# Lighthouse at night
sky = 0.07 + 0.2 * noise(1, 420, (1.8, 0.7)) * (1 - y) + 0.10 * y
beam = shape(lambda d: (d.polygon([(905, 372), (0, 120), (0, 400)], fill=150), d.polygon([(905, 372), (W, 250), (W, 430)], fill=90)), 22)
a = np.clip(sky + beam * 0.55 * (0.6 + 0.6 * noise(3, 260)), 0, 1)
a = over(a, water(4, 0.72, 0.10, 0.6) + glow(0.64, 0.8, 0.13) * 0.18, (y > 0.72).astype(np.float32))
rock = shape(lambda d: d.polygon([(610, 905), (700, 830), (800, 800), (990, 795), (1110, 840), (1240, 880), (W, 900), (W, 985), (640, 975)], fill=255), 3)
a = over(a, 0.05 + 0.14 * noise(6, 60), rock)
tower = shape(lambda d: (d.polygon([(862, 800), (880, 410), (930, 410), (950, 800)], fill=255), d.rectangle([864, 396, 946, 412], fill=255), d.polygon([(876, 345), (905, 312), (934, 345)], fill=255)))
a = over(a, 0.78 - 0.5 * np.clip((X - 868) / 80, 0, 1), tower)
for k in (470, 600, 715):
    a = over(a, 0.16, shape(lambda d: d.rectangle([860, k, 955, k + 52], fill=255)) * tower)
a = over(a, 1.0, shape(lambda d: d.rectangle([884, 346, 926, 396], fill=255), 3))
save("lighthouse", np.clip(a + glow(0.646, 0.31, 0.045) * 0.9, 0, 1), 2)

# Empty theatre
a = 0.05 + 0.05 * noise(10, 300)
curtain = 0.5 + 0.5 * np.sin(x * 130 + 2.2 * noise(11, 500, (1, 3)))
stage = shape(lambda d: d.rectangle([170, 150, 1230, 690], fill=255), 2)
a = over(a, 0.07 + 0.17 * curtain * (0.4 + glow(0.5, 0.35, 0.28)), stage)
a = over(a, 0.12 + 0.6 * glow(0.5, 0.56, 0.16), shape(lambda d: d.polygon([(170, 640), (1230, 640), (1290, 730), (110, 730)], fill=255), 2))
cone = shape(lambda d: d.polygon([(680, 0), (720, 0), (940, 680), (460, 680)], fill=255), 16)
a = np.clip(a + cone * (0.14 + 0.26 * y) * (0.7 + 0.5 * noise(12, 200)), 0, 1)
a = over(a, 0.03, shape(lambda d: (d.rectangle([676, 520, 724, 530], fill=255), d.rectangle([676, 452, 682, 530], fill=255), d.rectangle([718, 452, 724, 530], fill=255), d.rectangle([676, 452, 724, 490], fill=255), d.line([680, 530, 670, 668], fill=255, width=6), d.line([720, 530, 730, 668], fill=255, width=6))))
for r in range(5):
    top, size = 770 + r * 92, 74 + r * 16
    for c in range(-12, 13):
        cx = 700 + c * size + (size / 2 if r % 2 else 0)
        seat = shape(lambda d: d.rounded_rectangle([cx - size * 0.44, top, cx + size * 0.44, top + 150], radius=int(size * 0.3), fill=255)) if abs(cx - 700) < 760 else None
        if seat is not None:
            a = over(a, np.clip(0.24 - (Y - top) / 330, 0.03, 1) * (0.5 + 0.9 * glow(0.5, 0.6, 0.3)), seat)
save("theatre", a, 3, 0.5)

# Mountains in fog
a = 0.80 - 0.28 * y + 0.12 * noise(20, 500, (2, 0.6))
for k, (lev, rough, tone) in enumerate([(0.46, 0.42, 0.60), (0.56, 0.40, 0.45), (0.68, 0.34, 0.30), (0.82, 0.30, 0.14)]):
    m = ridge(21 + k * 3, lev, rough, 520 - k * 60)
    fog = np.clip((y - lev + 0.06) * 2.2, 0, 1) * (0.42 - k * 0.1)
    a = over(a, tone + fog + 0.09 * (noise(30 + k, 70) - 0.5), np.asarray(Image.fromarray(m * 255).convert("L").filter(ImageFilter.GaussianBlur(1.3)), np.float32) / 255)
save("mountains", a, 4, 0.35)

# City at night
rng = np.random.default_rng(40)
a = 0.10 + 0.26 * y + 0.10 * noise(40, 420, (2, 0.6))
for layer, (tone, lo, hi, w0, w1, lit) in enumerate([(0.21, 340, 640, 60, 120, 0.16), (0.12, 440, 760, 80, 160, 0.3), (0.05, 620, 900, 110, 210, 0.36)]):
    px = -20
    while px < W:
        bw, top = int(rng.integers(w0, w1)), int(rng.integers(lo, hi))
        a[top:, max(px, 0):px + bw] = tone * (1 - 0.25 * ((X[top:, max(px, 0):px + bw] - px) / bw))
        step = 15 + layer * 5
        for wy in range(top + 16, H, step + 6):
            for wx in range(px + 9, px + bw - 10, step):
                if rng.random() < lit and wx > 0:
                    a[wy:wy + 5 + layer * 3, wx:wx + 4 + layer * 2] = 0.45 + 0.5 * rng.random()
        px += bw + int(rng.integers(0, 14))
a = np.clip(a + glow(0.2, 0.18, 0.035) * 0.9 + glow(0.2, 0.18, 0.15) * 0.16, 0, 1)
save("city", a, 5, 0.4)

# Library shelves
rng = np.random.default_rng(50)
a = np.full((H, W), 0.05, np.float32)
for sy in range(0, H, 240):
    px = 0
    while px < W:
        bw, bh, tone = int(rng.integers(20, 56)), int(rng.integers(160, 206)), 0.12 + 0.55 * rng.random() ** 1.6
        t, e = sy + 214 - bh, min(px + bw, W)
        u = (X[t:sy + 214, px:e] - px) / bw
        a[t:sy + 214, px:e] = tone * (0.55 + 0.75 * np.sin(np.pi * u) ** 0.7)
        if bw > 26:
            for b in (0.14, 0.2, 0.78):
                a[int(t + bh * b):int(t + bh * b) + 4, px + 2:e - 2] = min(tone + 0.28, 0.95)
        px += bw + int(rng.integers(1, 4)) + (int(rng.integers(24, 70)) if rng.random() < 0.05 else 0)
    a[sy + 214:sy + 240] = 0.2 - 0.12 * ((Y[sy + 214:sy + 240] - sy - 214) / 26)
save("library", a * (0.35 + 1.0 * glow(0.45, 0.42, 0.34)) * (0.9 + 0.2 * noise(51, 90)), 6, 0.3)

# Station clock
a = 0.13 + 0.2 * noise(60, 360) * (1 - 0.6 * y)
cx, cy, R = 700, 590, 440
rad, ang = np.hypot(X - cx, Y - cy), np.arctan2(Y - cy, X - cx)
a = over(a, 0.10 + 0.5 * np.clip(np.sin(ang * 1.0 - 0.9), 0, 1), shape(lambda d: d.ellipse([cx - R - 42, cy - R - 42, cx + R + 42, cy + R + 42], fill=255)))
a = over(a, 0.84 - 0.25 * rad / R - 0.10 * noise(61, 220), shape(lambda d: d.ellipse([cx - R, cy - R, cx + R, cy + R], fill=255)))


def hands(d):
    for k in range(60):
        t = np.pi * k / 30
        r0, wd = (R * 0.80, 20) if k % 5 == 0 else (R * 0.91, 5)
        d.line([cx + r0 * np.cos(t), cy + r0 * np.sin(t), cx + R * 0.95 * np.cos(t), cy + R * 0.95 * np.sin(t)], fill=255, width=wd)
    for deg, ln, wd in ((-62, 0.52, 30), (84, 0.80, 18)):
        t = np.radians(deg)
        d.line([cx - 60 * np.cos(t), cy - 60 * np.sin(t), cx + R * ln * np.cos(t), cy + R * ln * np.sin(t)], fill=255, width=wd)
    d.ellipse([cx - 30, cy - 30, cx + 30, cy + 30], fill=255)


save("clock", over(a, 0.05, shape(hands)), 7, 0.5)

# Railway line at dusk
hz = 0.5
a = 0.34 + 0.42 * y / hz * (y < hz) + 0.22 * noise(70, 420, (2.4, 0.45)) * (y < hz)
a = np.clip(a + glow(0.5, hz - 0.03, 0.06) * 0.55 + glow(0.5, hz, 0.22) * 0.12, 0, 1)
a = over(a, 0.13, ridge(71, hz + 0.0, 0.07, 300))
d0 = np.clip((y - hz) / (1 - hz), 1e-3, 1)
a = over(a, 0.12 + 0.18 * noise(72, 26, (2, 1)) * d0 + 0.10 * glow(0.5, 0.55, 0.16), (y > hz + 0.005).astype(np.float32))
off = (x - 0.5) / d0
a = over(a, 0.28 + 0.15 * noise(73, 14), ((np.abs(off) < 0.42) & (y > hz)).astype(np.float32) * 0.6)
a = over(a, 0.07, ((np.abs(off) < 0.34) & (np.mod(1.9 / d0, 1) < 0.42) & (y > hz + 0.012)).astype(np.float32) * np.clip(d0 * 8, 0, 1))
a = over(a, 0.86, ((np.abs(np.abs(off) - 0.22) < 0.014) & (y > hz)).astype(np.float32))
save("railway", a, 8, 0.45)

# Forest in mist
rng = np.random.default_rng(80)
a = 0.76 - 0.16 * np.abs(x - 0.5) + 0.12 * noise(80, 420) - 0.12 * y
for tone, n, w0, w1 in ((0.56, 26, 10, 22), (0.38, 17, 18, 36), (0.10, 9, 34, 74)):
    trunks = [(int(rng.integers(-20, W)), int(rng.integers(w0, w1)), int(rng.integers(-34, 34))) for _ in range(n)]

    def wood(d):
        for px, w, lean in trunks:
            d.polygon([(px, H), (px + w, H), (px + lean + w * 0.72, 0), (px + lean + w * 0.2, 0)], fill=255)
            for _ in range(7):
                by = int(rng.integers(0, 640))
                s = rng.choice([-1, 1])
                ln = int(rng.integers(60, 200))
                d.line([px + lean * (1 - by / H) + w / 2, by, px + w / 2 + s * ln, by - int(rng.integers(30, 120))], fill=255, width=max(2, w // 8))

    a = over(a, tone + 0.10 * (noise(int(tone * 100), 40, (0.3, 2)) - 0.5) + 0.28 * np.clip(y - 0.55, 0, 1) * (tone > 0.2), shape(wood, 1.6 + tone * 3))
a = over(a, 0.12 + 0.2 * noise(84, 40, (2, 0.6)), np.clip((y - 0.86 - 0.05 * noise(85, 260)) * 26, 0, 1))
save("forest", a, 9, 0.3)

# Rain on a window
rng = np.random.default_rng(90)
a = 0.10 + 0.14 * noise(90, 420)
for _ in range(46):
    r, cx, cy, v = rng.uniform(0.018, 0.05), rng.random(), 0.2 + 0.62 * rng.random(), rng.uniform(0.07, 0.34)
    a += v * np.clip((r - np.hypot((x - cx), (y - cy) * H / W)) * 180, 0, 1)
for _ in range(900):
    r = float(rng.choice([2, 3, 4, 6, 9, 13], p=[0.28, 0.28, 0.2, 0.13, 0.08, 0.03]))
    cx, cy = rng.random() * W, rng.random() * H
    x0, x1, y0, y1 = int(max(cx - r, 0)), int(min(cx + r + 1, W)), int(max(cy - r * 1.3, 0)), int(min(cy + r * 1.3 + 1, H))
    u, v = (X[y0:y1, x0:x1] - cx) / r, (Y[y0:y1, x0:x1] - cy) / (r * 1.3)
    m = np.clip((1 - u**2 - v**2) * 3, 0, 1)
    a[y0:y1, x0:x1] = a[y0:y1, x0:x1] * (1 - m) + (0.22 + 0.45 * np.clip(v, 0, 1) + 0.5 * np.clip(-v - 0.45, 0, 1)) * m
for _ in range(16):
    px, t, ln = int(rng.integers(40, W - 40)), int(rng.integers(0, 700)), int(rng.integers(160, 520))
    wob = (np.sin(np.arange(ln) / 37 + px) * 5).astype(int)
    for k in range(ln):
        if t + k < H:
            a[t + k, px + wob[k]:px + wob[k] + 4] = np.clip(a[t + k, px + wob[k]] + 0.13, 0, 1)
save("rain", np.clip(a, 0, 1), 10, 0.4)

# Stone bridge
a = 0.74 - 0.2 * y + 0.16 * noise(100, 460, (2.2, 0.6))
a = over(a, 0.5 + 0.05 * noise(101, 60), ridge(101, 0.5, 0.16, 360))
arches = [(60, 400), (470, 930), (1000, 1340)]


def bridge(d):
    d.polygon([(0, 520), (700, 430), (W, 520), (W, 800), (0, 800)], fill=255)
    for l, r in arches:
        d.pieslice([l, 560, r, 560 + (r - l)], 180, 360, fill=0)
        d.rectangle([l, 560 + (r - l) * 0.5, r, 805], fill=0)


stone = 0.26 + 0.22 * noise(102, 44, (1.6, 0.7), 3) - 0.05 * ((np.mod(Y, 34) < 3) | (np.mod(X + (Y // 34 % 2) * 40, 80) < 3))
land = a.copy()
a = over(a, stone, shape(bridge))
refl = np.flipud(np.roll(a, 0, 0))
w = (y > 0.665).astype(np.float32)
src = np.clip((2 * 0.665 * H - Y + (noise(103, 60, (3, 0.2)) - 0.5) * 46).astype(int), 0, H - 1)
a = over(a, a[src, X.astype(int)] * 0.62 + water(104, 0.665, 0.02, 0.32), w)
save("bridge", a, 11, 0.35)

# Empty chair by a window
a = 0.16 + 0.05 * noise(110, 300) - 0.06 * x
a = over(a, 0.12 + 0.05 * noise(111, 160, (4, 0.3)), (y > 0.76).astype(np.float32))
panes = shape(lambda d: [d.rectangle([150 + c * 150, 130 + r * 190, 285 + c * 150, 305 + r * 190], fill=255) for c in range(3) for r in range(3)], 2)
a = over(a, 0.93 - 0.2 * noise(112, 200), panes)
light = shape(lambda d: [d.polygon([(560 + c * 170 + r * 70, 935 + r * 85), (690 + c * 170 + r * 70, 935 + r * 85), (750 + c * 178 + r * 70, 1004 + r * 85), (612 + c * 178 + r * 70, 1004 + r * 85)], fill=255) for c in range(3) for r in range(3)], 4)
a = np.clip(a + light * 0.5 + glow(0.28, 0.35, 0.22) * 0.12, 0, 1)


def chair(d):
    d.rectangle([880, 560, 898, 1060], fill=255); d.rectangle([1056, 560, 1074, 1060], fill=255)
    for t in (560, 620, 680):
        d.rectangle([880, t, 1074, t + 26], fill=255)
    d.polygon([(846, 800), (1084, 800), (1094, 832), (826, 832)], fill=255)
    d.rectangle([834, 830, 852, 1110], fill=255); d.rectangle([1072, 830, 1090, 1110], fill=255)
    d.rectangle([846, 960, 1080, 972], fill=255)


a = over(a, a * 0.35, shape(lambda d: d.polygon([(840, 1105), (1090, 1105), (1360, 1180), (1120, 1190)], fill=255), 12))
save("chair", over(a, 0.05 + 0.3 * np.clip((900 - X) / 60, 0, 1) * (X > 820), shape(chair)), 12, 0.4)

# Letters on a desk
rng = np.random.default_rng(120)
a = 0.16 + 0.12 * noise(120, 200, (5, 0.18), 5) + 0.05 * noise(121, 30, (6, 0.2))
base = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).convert("RGBA")
for k, (cx, cy, ang, tone, kind) in enumerate([(360, 360, 14, 170, 0), (1010, 330, -18, 190, 1), (420, 850, -9, 205, 1), (1040, 860, 11, 178, 0), (700, 600, -4, 228, 0)]):
    w_, h_ = 560, 360
    p = Image.new("RGBA", (w_, h_), (tone, tone, tone, 255))
    d = ImageDraw.Draw(p)
    if kind == 0:
        d.line([(0, 0), (w_ / 2, h_ * 0.56), (w_, 0)], fill=(tone - 70,) * 3 + (255,), width=4)
        d.line([(0, h_), (w_ * 0.4, h_ * 0.45)], fill=(tone - 35,) * 3 + (255,), width=3)
        d.line([(w_, h_), (w_ * 0.6, h_ * 0.45)], fill=(tone - 35,) * 3 + (255,), width=3)
        d.ellipse([w_ / 2 - 34, h_ * 0.56 - 34, w_ / 2 + 34, h_ * 0.56 + 34], fill=(46, 46, 46, 255))
    else:
        d.rectangle([w_ - 106, 24, w_ - 26, 120], outline=(80, 80, 80, 255), width=4)
        for ring in (30, 42, 54):
            d.ellipse([w_ - 160 - ring, 74 - ring, w_ - 160 + ring, 74 + ring], outline=(110, 110, 110, 255), width=3)
        for ln in range(4):
            px = 90
            while px < 90 + 300 - ln * 40:
                s = int(rng.integers(12, 46)); d.line([px, 190 + ln * 36, px + s, 188 + ln * 36 + int(rng.integers(-4, 5))], fill=(60, 60, 60, 255), width=4); px += s + 10
    p = p.rotate(ang, expand=True, resample=Image.BICUBIC)
    sh = Image.new("RGBA", p.size, (0, 0, 0, 0)); sh.putalpha(p.getchannel("A").point(lambda v: v * 0.6))
    sh = sh.filter(ImageFilter.GaussianBlur(12))
    base.alpha_composite(sh, (max(int(cx - p.width / 2) + 14, 0), max(int(cy - p.height / 2) + 20, 0)))
    base.alpha_composite(p, (max(int(cx - p.width / 2), 0), max(int(cy - p.height / 2), 0)))
a = np.asarray(base.convert("L"), np.float32) / 255
save("letters", a * (0.45 + 0.75 * glow(0.42, 0.38, 0.36)), 13, 0.25)

print(len(list(out.glob("*.webp"))), "images,", round(sum(f.stat().st_size for f in out.glob("*.webp")) / 1024), "KB")
