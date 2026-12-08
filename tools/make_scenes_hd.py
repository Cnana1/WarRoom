#!/usr/bin/env python3
"""
War Room - HD story backdrops, door hallways, door art and menu backdrop.
Everything is painted procedurally with Pillow + numpy (no stock art).

  python3 tools/make_scenes_hd.py
    assets/sprites/scenes/hd_<name>.jpg   1920x1440 cutscene / ghost / menu backdrops
    assets/sprites/halls/hall_<n>.jpg     1280x960  themed door corridors (levels 1-5, survival, training)
    assets/sprites/doors/<style>_frame.png, <style>_leaf.png, emblem_<type>.png
"""
import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SP = os.path.join(ROOT, "assets", "sprites")
for sub in ("scenes", "halls", "doors"):
    os.makedirs(os.path.join(SP, sub), exist_ok=True)


# ----------------------------------------------------------------------
# painting helpers
# ----------------------------------------------------------------------
def gradient(w, h, stops):
    """stops: list of (t, (r,g,b))"""
    ys = np.linspace(0, 1, h)
    out = np.zeros((h, w, 3))
    for c in range(3):
        col = np.interp(ys, [s[0] for s in stops], [s[1][c] for s in stops])
        out[:, :, c] = col[:, None]
    return Image.fromarray(out.astype(np.uint8), "RGB").convert("RGBA")


def layer(w, h):
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def glow(base, x, y, r, col, alpha=160, blur=None):
    w, h = base.size
    g, d = layer(w, h)
    d.ellipse([x - r, y - r, x + r, y + r], fill=col + (alpha,))
    g = g.filter(ImageFilter.GaussianBlur(blur or r * 0.6))
    base.alpha_composite(g)


def add_blur(base, im, radius):
    base.alpha_composite(im.filter(ImageFilter.GaussianBlur(radius)))


def noise_field(w, h, scale, seed, octaves=4):
    rng = np.random.default_rng(seed)
    acc = np.zeros((h, w))
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        s = max(2, int(scale / (2 ** o)))
        small = rng.random((h // s + 2, w // s + 2))
        im = Image.fromarray((small * 255).astype(np.uint8)).resize((w + 2 * s, h + 2 * s), Image.BICUBIC)
        arr = np.asarray(im, dtype=float)[s:s + h, s:s + w] / 255.0
        acc += arr * amp
        tot += amp
        amp *= 0.5
    return acc / tot


def fog(base, col, density=0.5, scale=260, seed=1, y0=0.0, y1=1.0, power=2.0):
    w, h = base.size
    n = noise_field(w, h, scale, seed)
    ys = np.linspace(0, 1, h)[:, None]
    band = np.clip((ys - y0) / max(1e-3, (y1 - y0)), 0, 1)
    a = (n ** power) * density * 255 * band
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    arr[:, :, 0], arr[:, :, 1], arr[:, :, 2] = col
    arr[:, :, 3] = np.clip(a, 0, 255).astype(np.uint8)
    base.alpha_composite(Image.fromarray(arr, "RGBA"))


def particles(base, rng, n, col, area, rmin=1, rmax=3, alpha=(120, 255), blur=0, streak=None):
    w, h = base.size
    im, d = layer(w, h)
    x0, y0, x1, y1 = area
    for _ in range(n):
        x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
        r = rng.uniform(rmin, rmax)
        a = int(rng.uniform(*alpha))
        if streak:
            d.line([(x, y), (x + streak[0], y + streak[1])], fill=col + (a,), width=max(1, int(r)))
        else:
            d.ellipse([x - r, y - r, x + r, y + r], fill=col + (a,))
    if blur:
        im = im.filter(ImageFilter.GaussianBlur(blur))
    base.alpha_composite(im)


def stars(base, rng, n, ymax=None):
    w, h = base.size
    ymax = ymax or h
    im, d = layer(w, h)
    for _ in range(n):
        x, y = rng.uniform(0, w), rng.uniform(0, ymax)
        b = int(rng.uniform(120, 255))
        r = rng.choice([0.6, 0.8, 1.0, 1.4, 2.2])
        d.ellipse([x - r, y - r, x + r, y + r], fill=(b, b, min(255, b + 20), 255))
    base.alpha_composite(im)
    big, bd = layer(w, h)
    for _ in range(n // 30):
        x, y = rng.uniform(0, w), rng.uniform(0, ymax)
        bd.ellipse([x - 6, y - 6, x + 6, y + 6], fill=(200, 220, 255, 120))
    add_blur(base, big, 5)


def jagged_ridge(d, w, base_y, amp, rough, col, rng, step=24, h=None):
    pts = [(0, h or 99999)]
    y = base_y
    for x in range(-step, w + step * 2, step):
        y = base_y - amp * abs(math.sin(x * 0.0021 + rng.random() * 0.2)) - rng.uniform(0, rough)
        pts.append((x, y))
    pts.append((w, h or 99999))
    d.polygon(pts, fill=col)


def skyline(d, rng, w, base, col, minh, maxh, win=None, step=(60, 150), winsize=(10, 14), wingap=(22, 30), wp=0.25):
    x = -20
    while x < w:
        bw = rng.randint(*step)
        bh = rng.randint(minh, maxh)
        d.rectangle([x, base - bh, x + bw, base + 2000], fill=col)
        if rng.random() < 0.3:   # broken top
            d.polygon([(x, base - bh), (x + bw * 0.4, base - bh - rng.randint(10, 40)), (x + bw * 0.7, base - bh)], fill=col)
        if win:
            for wy in range(base - bh + 18, base - 10, wingap[1]):
                for wx in range(x + 12, x + bw - 14, wingap[0]):
                    if rng.random() < wp:
                        d.rectangle([wx, wy, wx + winsize[0], wy + winsize[1]], fill=win)
        x += bw + rng.randint(0, 14)


def vignette(base, strength=0.65, color=(0, 0, 0)):
    w, h = base.size
    yy, xx = np.mgrid[0:h, 0:w]
    dx = (xx - w / 2) / (w / 2)
    dy = (yy - h / 2) / (h / 2)
    r = np.sqrt(dx * dx + dy * dy)
    a = np.clip((r - 0.55) / 0.85, 0, 1) ** 1.5 * strength * 255
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    arr[:, :, :3] = color
    arr[:, :, 3] = a.astype(np.uint8)
    base.alpha_composite(Image.fromarray(arr, "RGBA"))


def grain(base, amount=8, seed=3):
    w, h = base.size
    rng = np.random.default_rng(seed)
    n = rng.normal(0, amount, (h, w, 1))
    arr = np.asarray(base.convert("RGB"), dtype=float) + n
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB")


def light_rays(base, origin, angles, length, col, alpha=40, width=60, blur=30):
    w, h = base.size
    im, d = layer(w, h)
    ox, oy = origin
    for a in angles:
        x1 = ox + math.cos(a) * length
        y1 = oy + math.sin(a) * length
        x2 = ox + math.cos(a + 0.06) * length
        y2 = oy + math.sin(a + 0.06) * length
        d.polygon([(ox, oy), (x1, y1), (x2, y2)], fill=col + (alpha,))
    add_blur(base, im, blur)


def save_jpg(im, path, q=86):
    if isinstance(im, Image.Image) and im.mode != "RGB":
        im = im.convert("RGB")
    im.save(path, quality=q, optimize=True, progressive=True)


# ----------------------------------------------------------------------
# HD scenes (1920 x 1440)
# ----------------------------------------------------------------------
W, H = 1920, 1440


def hd_city():
    rng = random.Random(1)
    im = gradient(W, H, [(0, (18, 10, 26)), (0.45, (92, 34, 46)), (0.7, (196, 84, 44)), (1, (60, 20, 18))])
    stars(im, rng, 220, 500)
    glow(im, 1380, 300, 150, (255, 210, 160), 255, 6)
    glow(im, 1380, 300, 380, (255, 160, 90), 90)
    _, d = None, None
    lay, d = layer(W, H)
    skyline(d, rng, W, 960, (70, 32, 44, 255), 220, 520, win=(150, 70, 50, 255), wp=0.1)
    add_blur(im, lay, 3)
    fog(im, (190, 90, 60), 0.5, 300, 2, 0.45, 0.8)
    lay, d = layer(W, H)
    skyline(d, rng, W, 1100, (36, 16, 24, 255), 200, 560, win=(255, 170, 80, 255), step=(90, 210), wp=0.22)
    im.alpha_composite(lay)
    for x in (240, 760, 1180, 1660):     # fires + smoke
        glow(im, x, 960, 120, (255, 130, 40), 200)
        glow(im, x, 900, 60, (255, 220, 120), 230, 18)
        sm, sd = layer(W, H)
        for k in range(12):
            r = 50 + k * 18
            sd.ellipse([x - r + k * 22, 860 - k * 70 - r, x + r + k * 22, 860 - k * 70 + r], fill=(30, 20, 26, 120 - k * 8))
        add_blur(im, sm, 30)
    particles(im, rng, 500, (255, 170, 80), (0, 300, W, 1200), 1, 3.5, (120, 255), 0.6)
    lay, d = layer(W, H)
    jagged_ridge(d, W, 1260, 60, 40, (14, 8, 12, 255), rng, 30, H)
    for _ in range(14):
        x = rng.uniform(0, W)
        d.polygon([(x, 1300), (x + rng.uniform(40, 140), 1180 + rng.uniform(-60, 40)), (x + rng.uniform(120, 260), 1300)], fill=(10, 6, 10, 255))
    im.alpha_composite(lay)
    vignette(im, 0.8)
    return grain(im, 5)


def hd_lab():
    rng = random.Random(2)
    im = gradient(W, H, [(0, (6, 16, 22)), (0.6, (14, 40, 48)), (1, (6, 14, 18))])
    lay, d = layer(W, H)
    for x in range(0, W, 240):
        d.rectangle([x, 0, x + 26, H], fill=(14, 34, 42, 255))
        for y in range(40, H, 90):
            d.ellipse([x + 6, y, x + 20, y + 14], fill=(30, 70, 80, 255))
    for y in (140, 260):
        d.rectangle([0, y, W, y + 34], fill=(20, 48, 56, 255))
        d.rectangle([0, y + 8, W, y + 14], fill=(40, 90, 100, 255))
    im.alpha_composite(lay)
    floor = 1080
    lay, d = layer(W, H)
    d.rectangle([0, floor, W, H], fill=(8, 18, 24, 255))
    for x in range(-400, W + 400, 160):
        d.line([(W / 2 + (x - W / 2) * 0.2, floor), (x, H)], fill=(18, 40, 48, 255), width=3)
    for y in (1120, 1200, 1320):
        d.line([(0, y), (W, y)], fill=(18, 40, 48, 255), width=3)
    im.alpha_composite(lay)
    for i, x in enumerate((180, 600, 1320, 1740)):
        glow(im, x + 105, 700, 260, (60, 220, 200), 90)
        lay, d = layer(W, H)
        d.rounded_rectangle([x, 380, x + 210, floor], radius=40, fill=(30, 90, 100, 255), outline=(8, 22, 26, 255), width=10)
        d.rounded_rectangle([x + 24, 410, x + 186, floor - 40], radius=30, fill=(80, 230, 210, 140))
        d.rectangle([x - 14, floor - 40, x + 224, floor + 10], fill=(16, 40, 46, 255))
        d.rectangle([x - 14, 360, x + 224, 400], fill=(16, 40, 46, 255))
        for _ in range(24):
            bx, by, r = x + rng.uniform(40, 170), rng.uniform(440, floor - 60), rng.uniform(3, 9)
            d.ellipse([bx - r, by - r, bx + r, by + r], fill=(220, 255, 250, 200))
        im.alpha_composite(lay)
    # console
    lay, d = layer(W, H)
    d.polygon([(760, floor + 40), (1160, floor + 40), (1220, floor + 220), (700, floor + 220)], fill=(20, 44, 52, 255))
    d.rectangle([790, floor - 120, 1130, floor + 40], fill=(10, 24, 30, 255), outline=(40, 90, 100, 255), width=6)
    for k in range(7):
        d.line([(810, floor - 100 + k * 18), (810 + rng.uniform(100, 300), floor - 100 + k * 18)], fill=(120, 255, 200, 220), width=4)
    im.alpha_composite(lay)
    glow(im, 960, floor - 40, 220, (120, 255, 200), 60)
    light_rays(im, (960, -100), [math.pi / 2 + k * 0.12 for k in range(-4, 5)], 1500, (120, 240, 230), 22, blur=40)
    fog(im, (60, 160, 160), 0.25, 300, 4, 0.6, 1.0)
    vignette(im, 0.85)
    return grain(im, 5)


def hd_waste():
    rng = random.Random(3)
    im = gradient(W, H, [(0, (70, 54, 52)), (0.5, (196, 128, 84)), (0.62, (236, 176, 110)), (1, (80, 50, 40))])
    glow(im, 960, 640, 210, (255, 230, 180), 255, 10)
    glow(im, 960, 640, 520, (255, 180, 110), 110)
    for k, (col, base, amp) in enumerate((((150, 98, 74), 820, 80), ((112, 72, 56), 960, 110), ((70, 44, 36), 1120, 120), ((36, 24, 20), 1280, 90))):
        lay, d = layer(W, H)
        jagged_ridge(d, W, base, amp, 18, col + (255,), rng, 32, H)
        im.alpha_composite(lay)
        fog(im, (230, 170, 120), 0.22 - k * 0.04, 260, 10 + k, (base - 140) / H, base / H + 0.1)
    lay, d = layer(W, H)
    for x in (240, 1500, 1760):           # broken pylons
        d.polygon([(x - 18, 1300), (x + 18, 1300), (x + 8, 760), (x - 8, 760)], fill=(26, 18, 16, 255))
        d.line([(x, 820), (x - 90, 760)], fill=(26, 18, 16, 255), width=10)
        d.line([(x, 860), (x + 90, 800)], fill=(26, 18, 16, 255), width=10)
    d.line([(240, 800), (1500, 780)], fill=(26, 18, 16, 200), width=3)
    im.alpha_composite(lay)
    particles(im, rng, 600, (255, 220, 170), (0, 0, W, H), 1, 2.4, (40, 120), 0.5, streak=(30, 4))
    vignette(im, 0.7)
    return grain(im, 6)


def hd_throne():
    rng = random.Random(4)
    im = gradient(W, H, [(0, (8, 6, 18)), (0.6, (38, 18, 46)), (1, (14, 8, 20))])
    lay, d = layer(W, H)
    vp = (960, 520)
    for x in (120, 480, 1440, 1800):
        d.rectangle([x - 60, 80, x + 60, H], fill=(26, 18, 40, 255))
        d.rectangle([x - 80, 80, x + 80, 130], fill=(40, 28, 60, 255))
        d.rectangle([x - 80, 1180, x + 80, 1240], fill=(40, 28, 60, 255))
    for x in (300, 1620):
        d.polygon([(x - 70, 180), (x + 70, 180), (x + 70, 700), (x, 650), (x - 70, 700)], fill=(120, 26, 40, 255))
        d.ellipse([x - 34, 280, x + 34, 348], fill=(230, 180, 70, 255))
        d.polygon([(x - 26, 300), (x - 14, 270), (x, 296), (x + 14, 270), (x + 26, 300)], fill=(120, 26, 40, 255))
    im.alpha_composite(lay)
    lay, d = layer(W, H)
    d.polygon([(660, 1200), (760, 440), (1160, 440), (1260, 1200)], fill=(48, 28, 70, 255))
    d.polygon([(740, 1200), (820, 560), (1100, 560), (1180, 1200)], fill=(90, 46, 118, 255))
    d.polygon([(860, 440), (900, 360), (960, 420), (1020, 360), (1060, 440)], fill=(230, 180, 70, 255))
    d.polygon([(0, 1200), (W, 1200), (W, H), (0, H)], fill=(18, 10, 26, 255))
    d.polygon([(840, 1200), (1080, 1200), (1300, H), (620, H)], fill=(130, 30, 52, 255))
    im.alpha_composite(lay)
    for x in (560, 1360):
        glow(im, x, 760, 150, (255, 140, 50), 200)
        glow(im, x, 740, 50, (255, 230, 150), 255, 14)
        lay, d = layer(W, H)
        d.polygon([(x - 30, 790), (x + 30, 790), (x + 16, 900), (x - 16, 900)], fill=(60, 40, 34, 255))
        im.alpha_composite(lay)
    light_rays(im, (960, -200), [math.pi / 2 + k * 0.08 for k in range(-3, 4)], 1600, (200, 140, 255), 18, blur=50)
    particles(im, rng, 200, (255, 180, 90), (400, 500, 1520, 1100), 1, 2.5, (80, 200), 0.5)
    fog(im, (80, 40, 100), 0.3, 300, 5, 0.6, 1.0)
    vignette(im, 0.85)
    return grain(im, 5)


def nebula(im, seed, cols):
    w, h = im.size
    for k, (col, dens) in enumerate(cols):
        fog(im, col, dens, 420 - k * 60, seed + k, 0, 1, 2.6)


def hd_space():
    rng = random.Random(5)
    im = gradient(W, H, [(0, (2, 4, 12)), (1, (10, 8, 26))])
    nebula(im, 50, [((120, 40, 160), 0.55), ((40, 90, 200), 0.45), ((220, 80, 120), 0.25)])
    stars(im, rng, 1400)
    glow(im, 1500, 1260, 760, (90, 150, 255), 70)
    lay, d = layer(W, H)
    d.ellipse([980, 760, 2020, 1800], fill=(40, 70, 140, 255))
    im.alpha_composite(lay)
    lay, d = layer(W, H)
    for i in range(10):
        d.ellipse([980 + i * 10, 880 + i * 70, 2020 - i * 10, 930 + i * 70], outline=(120, 170, 240, 90), width=6)
    add_blur(im, lay, 2)
    lay, d = layer(W, H)
    d.arc([980, 760, 2020, 1800], 190, 300, fill=(200, 230, 255, 255), width=8)
    add_blur(im, lay, 3)
    lay, d = layer(W, H)    # distant station
    cx, cy = 420, 420
    d.rectangle([cx - 140, cy - 8, cx + 140, cy + 8], fill=(60, 64, 80, 255))
    d.ellipse([cx - 40, cy - 40, cx + 40, cy + 40], fill=(80, 86, 104, 255))
    for k in (-1, 1):
        d.rectangle([cx + k * 150 - 30, cy - 60, cx + k * 150 + 30, cy + 60], fill=(40, 80, 140, 255))
    im.alpha_composite(lay)
    glow(im, cx, cy, 16, (120, 255, 255), 255, 6)
    vignette(im, 0.6)
    return grain(im, 4)


def hd_dark():
    rng = random.Random(6)
    im = gradient(W, H, [(0, (4, 6, 12)), (0.7, (18, 20, 32)), (1, (6, 6, 10))])
    light_rays(im, (300, 1400), [-math.pi / 2 + 0.35], 1700, (180, 200, 255), 40, width=80, blur=20)
    light_rays(im, (1700, 1400), [-math.pi / 2 - 0.45], 1700, (180, 200, 255), 30, width=80, blur=20)
    fog(im, (60, 70, 100), 0.45, 320, 7, 0.4, 1.0)
    lay, d = layer(W, H)
    jagged_ridge(d, W, 1180, 50, 30, (8, 8, 14, 255), rng, 40, H)
    for x in range(0, W, 140):       # barbed wire posts
        d.rectangle([x, 1080, x + 10, 1220], fill=(10, 10, 16, 255))
    for k in range(3):
        pts = [(x, 1100 + k * 30 + 14 * math.sin(x * 0.03)) for x in range(0, W, 10)]
        d.line(pts, fill=(14, 14, 22, 255), width=3)
    im.alpha_composite(lay)
    particles(im, rng, 700, (150, 170, 220), (0, 0, W, H), 1, 1.6, (40, 110), 0, streak=(-8, 40))
    vignette(im, 0.85)
    return grain(im, 6)


def hd_outpost():
    rng = random.Random(7)
    im = gradient(W, H, [(0, (8, 12, 20)), (0.6, (34, 40, 52)), (1, (12, 12, 14))])
    stars(im, rng, 300, 600)
    glow(im, 400, 260, 70, (230, 236, 255), 255, 4)
    glow(im, 400, 260, 260, (150, 170, 220), 70)
    light_rays(im, (1500, 700), [-2.4], 1600, (255, 250, 220), 50, blur=18)
    lay, d = layer(W, H)
    jagged_ridge(d, W, 980, 60, 30, (20, 24, 30, 255), rng, 40, H)
    # watchtower
    d.polygon([(1440, 1000), (1560, 1000), (1530, 700), (1470, 700)], fill=(14, 16, 20, 255))
    d.rectangle([1420, 640, 1580, 710], fill=(18, 20, 26, 255))
    d.polygon([(1400, 640), (1600, 640), (1500, 580)], fill=(14, 16, 20, 255))
    for k in range(5):
        d.line([(1450 + k * 25, 1000), (1540 - k * 25, 720)], fill=(10, 12, 16, 255), width=4)
    # sandbags + wall
    for row in range(3):
        for x in range(-40, W, 90):
            d.ellipse([x + (row % 2) * 45, 1180 - row * 40, x + 100 + (row % 2) * 45, 1230 - row * 40], fill=(40 + row * 6, 38 + row * 5, 30, 255), outline=(20, 18, 14, 255), width=3)
    im.alpha_composite(lay)
    glow(im, 1500, 700, 30, (255, 250, 220), 255, 8)
    glow(im, 520, 1110, 110, (255, 140, 50), 210)
    lay, d = layer(W, H)
    d.rectangle([480, 1090, 560, 1200], fill=(40, 30, 26, 255))
    im.alpha_composite(lay)
    particles(im, rng, 160, (255, 170, 80), (420, 800, 640, 1120), 1, 3, (100, 255), 0.5)
    fog(im, (90, 100, 120), 0.35, 300, 8, 0.55, 1.0)
    vignette(im, 0.8)
    return grain(im, 6)


def hd_sewer():
    rng = random.Random(8)
    im = gradient(W, H, [(0, (8, 14, 10)), (0.5, (16, 36, 24)), (1, (6, 12, 8))])
    lay, d = layer(W, H)
    cx, cy = 960, 640
    for k in range(9, 0, -1):        # arches receding
        s = k / 9.0
        w2, h2 = 1100 * s + 200, 900 * s + 140
        shade = int(14 + 40 * s)
        d.rectangle([cx - w2, cy - h2 * 0.4, cx + w2, cy + h2 * 0.8], fill=(shade, shade + 10, shade - 2, 255))
        d.ellipse([cx - w2 * 0.8, cy - h2 * 0.75, cx + w2 * 0.8, cy + h2 * 0.75], fill=(shade - 8, shade, shade - 8, 255))
    im.alpha_composite(lay)
    lay, d = layer(W, H)       # bricks
    for y in range(0, H, 44):
        off = 0 if (y // 44) % 2 == 0 else 50
        for x in range(-100, W, 100):
            if abs(x - cx) < 520 and y > 220 and y < 1150:
                continue
            d.rectangle([x + off, y, x + off + 96, y + 40], outline=(10, 22, 14, 160), width=3)
    im.alpha_composite(lay)
    lay, d = layer(W, H)        # sludge river in perspective
    d.polygon([(880, 760), (1040, 760), (1600, H), (320, H)], fill=(70, 200, 60, 255))
    im.alpha_composite(lay)
    glow(im, 960, 1200, 560, (110, 255, 80), 110)
    particles(im, rng, 300, (190, 255, 140), (400, 800, 1520, H), 2, 7, (60, 200), 1.0)
    lay, d = layer(W, H)        # pipes
    for (x, y, l) in ((0, 360, 600), (1320, 420, 600), (0, 980, 420), (1500, 940, 420)):
        d.rectangle([x, y, x + l, y + 60], fill=(40, 60, 46, 255), outline=(16, 26, 18, 255), width=6)
        for k in range(0, l, 140):
            d.rectangle([x + k, y - 6, x + k + 20, y + 66], fill=(30, 46, 34, 255))
    im.alpha_composite(lay)
    for x in (520, 1400):     # drips
        glow(im, x, 1020, 14, (160, 255, 120), 220, 6)
    fog(im, (80, 200, 90), 0.4, 300, 9, 0.35, 1.0)
    vignette(im, 0.85)
    return grain(im, 6)


def hd_ember():
    rng = random.Random(9)
    im = gradient(W, H, [(0, (14, 6, 4)), (0.55, (60, 18, 8)), (1, (24, 8, 4))])
    for x, w2 in ((380, 70), (1500, 90), (1020, 50)):     # lava falls
        glow(im, x, 700, 260, (255, 110, 30), 140)
        lay, d = layer(W, H)
        d.rectangle([x - w2 / 2, 0, x + w2 / 2, 1000], fill=(255, 140, 40, 255))
        d.rectangle([x - w2 / 5, 0, x + w2 / 5, 1000], fill=(255, 220, 120, 255))
        add_blur(im, lay, 6)
    lay, d = layer(W, H)
    for _ in range(26):     # stalactites
        x = rng.uniform(0, W)
        wd = rng.uniform(40, 120)
        d.polygon([(x - wd, -10), (x + wd, -10), (x + rng.uniform(-10, 10), rng.uniform(120, 420))], fill=(22, 10, 8, 255))
    jagged_ridge(d, W, 1040, 80, 40, (26, 12, 8, 255), rng, 30, H)
    im.alpha_composite(lay)
    lay, d = layer(W, H)       # lava pool cracks
    d.rectangle([0, 1120, W, H], fill=(18, 8, 6, 255))
    for _ in range(40):
        x, y = rng.uniform(0, W), rng.uniform(1140, H)
        pts = [(x, y)]
        for k in range(6):
            x += rng.uniform(-60, 60)
            y += rng.uniform(-20, 30)
            pts.append((x, y))
        d.line(pts, fill=(255, 120, 40, 255), width=int(rng.uniform(3, 8)))
    im.alpha_composite(lay)
    glow(im, 960, 1300, 700, (255, 100, 30), 70)
    particles(im, rng, 900, (255, 180, 80), (0, 0, W, H), 1, 3.2, (100, 255), 0.6)
    fog(im, (255, 100, 40), 0.18, 280, 11, 0.3, 1.0)
    vignette(im, 0.8)
    return grain(im, 6)


def hd_citadel():
    rng = random.Random(10)
    im = gradient(W, H, [(0, (4, 10, 26)), (0.6, (30, 60, 100)), (1, (180, 210, 240))])
    stars(im, rng, 500, 700)
    for k, col in enumerate(((60, 255, 180), (90, 160, 255), (180, 90, 255))):   # aurora
        lay, d = layer(W, H)
        pts = [(x, 200 + k * 60 + 80 * math.sin(x * 0.004 + k)) for x in range(-50, W + 50, 20)]
        for i, (x, y) in enumerate(pts):
            d.line([(x, y), (x, y + 260)], fill=col + (40,), width=24)
        add_blur(im, lay, 24)
    lay, d = layer(W, H)
    for x, hgt, wd in ((960, 860, 120), (760, 640, 90), (1160, 640, 90), (560, 480, 70), (1360, 480, 70), (300, 340, 60), (1620, 340, 60)):
        top = 1080 - hgt
        d.rectangle([x - wd, top, x + wd, 1100], fill=(150, 190, 230, 255))
        d.rectangle([x - wd, top, x - wd * 0.3, 1100], fill=(120, 160, 210, 255))
        d.polygon([(x - wd - 20, top), (x + wd + 20, top), (x, top - wd * 2.6)], fill=(200, 230, 255, 255))
        for y in range(top + 60, 1060, 90):
            d.rectangle([x - 12, y, x + 12, y + 34], fill=(90, 220, 255, 255))
    im.alpha_composite(lay)
    glow(im, 960, 600, 240, (140, 230, 255), 90)
    lay, d = layer(W, H)
    jagged_ridge(d, W, 1180, 40, 20, (220, 236, 250, 255), rng, 40, H)
    im.alpha_composite(lay)
    fog(im, (200, 230, 255), 0.4, 300, 12, 0.55, 1.0)
    particles(im, rng, 900, (240, 248, 255), (0, 0, W, H), 1.2, 3.4, (120, 255), 0.4)
    vignette(im, 0.7, (4, 10, 30))
    return grain(im, 5)


def hd_ghost():
    rng = random.Random(11)
    im = gradient(W, H, [(0, (4, 4, 12)), (0.5, (16, 14, 40)), (1, (6, 6, 16))])
    nebula(im, 80, [((90, 70, 200), 0.5), ((40, 140, 200), 0.35)])
    glow(im, 960, 560, 520, (150, 140, 255), 80)
    lay, d = layer(W, H)       # floating rocks
    for _ in range(9):
        x, y, s = rng.uniform(0, W), rng.uniform(200, 900), rng.uniform(30, 110)
        d.polygon([(x - s, y), (x + s, y), (x + s * 0.5, y + s * 1.2), (x - s * 0.3, y + s * 0.9)], fill=(24, 22, 50, 255))
        d.line([(x - s, y), (x + s, y)], fill=(120, 120, 220, 255), width=3)
    im.alpha_composite(lay)
    lay, d = layer(W, H)       # platform
    d.ellipse([260, 1040, 1660, 1300], fill=(28, 26, 56, 255))
    d.ellipse([300, 1020, 1620, 1240], fill=(46, 44, 90, 255))
    d.ellipse([340, 1030, 1580, 1210], outline=(150, 150, 255, 200), width=5)
    im.alpha_composite(lay)
    glow(im, 960, 1120, 600, (120, 120, 255), 60)
    particles(im, rng, 500, (180, 200, 255), (0, 0, W, H), 1, 3.0, (60, 200), 1.0)
    fog(im, (120, 130, 220), 0.45, 300, 13, 0.5, 1.0)
    vignette(im, 0.8)
    return grain(im, 4)


def hd_warroom():
    """menu backdrop: the war room itself - a map table under a lamp"""
    rng = random.Random(12)
    im = gradient(W, H, [(0, (8, 8, 12)), (0.6, (22, 20, 26)), (1, (8, 8, 10))])
    lay, d = layer(W, H)       # wall panels + map screens
    for x in range(0, W, 320):
        d.rectangle([x + 10, 120, x + 300, 760], fill=(20, 22, 28, 255), outline=(30, 32, 40, 255), width=6)
    for x in (360, 1240):
        d.rectangle([x, 200, x + 320, 440], fill=(16, 40, 30, 255), outline=(40, 90, 60, 255), width=6)
        for k in range(14):
            d.line([(x + 20, 220 + k * 16), (x + 20 + rng.uniform(60, 280), 220 + k * 16)], fill=(60, 180, 110, 140), width=2)
    im.alpha_composite(lay)
    glow(im, 520, 320, 220, (60, 200, 120), 40)
    glow(im, 1400, 320, 220, (60, 200, 120), 40)
    light_rays(im, (960, -100), [math.pi / 2 + k * 0.05 for k in range(-6, 7)], 1500, (255, 220, 160), 20, blur=40)
    lay, d = layer(W, H)       # table
    d.polygon([(380, 980), (1540, 980), (1800, 1300), (120, 1300)], fill=(54, 36, 24, 255))
    d.polygon([(440, 990), (1480, 990), (1700, 1270), (220, 1270)], fill=(120, 110, 80, 255))
    for k in range(18):       # map lines
        x0 = rng.uniform(300, 1600)
        d.line([(x0, rng.uniform(1000, 1260)), (x0 + rng.uniform(-200, 200), rng.uniform(1000, 1260))], fill=(80, 70, 50, 255), width=3)
    for _ in range(12):       # pins
        x, y = rng.uniform(400, 1500), rng.uniform(1010, 1250)
        d.ellipse([x - 8, y - 8, x + 8, y + 8], fill=rng.choice([(200, 60, 60, 255), (60, 120, 200, 255), (240, 200, 80, 255)]))
    d.rectangle([120, 1300, 1800, 1340], fill=(30, 20, 14, 255))
    im.alpha_composite(lay)
    glow(im, 960, 1080, 600, (255, 210, 140), 80)
    glow(im, 960, 40, 120, (255, 230, 180), 230, 20)
    fog(im, (120, 100, 80), 0.18, 300, 14, 0.2, 0.9)
    vignette(im, 0.85)
    return grain(im, 5)


# ----------------------------------------------------------------------
# HALLS 1280x960  (the doors are painted by the game on top: the band
# y = 300..800 in hall pixels is kept readable)
# ----------------------------------------------------------------------
HW, HH = 1280, 960


def hall(theme):
    rng = random.Random(hash(theme) % 999)
    pal = {
        "l1": dict(wall=(54, 58, 56), wall2=(40, 44, 42), floor=(34, 32, 30), light=(255, 220, 160), accent=(200, 170, 60)),
        "l2": dict(wall=(36, 56, 40), wall2=(24, 40, 28), floor=(20, 32, 22), light=(140, 255, 110), accent=(90, 200, 70)),
        "l3": dict(wall=(48, 24, 18), wall2=(30, 14, 10), floor=(24, 10, 8), light=(255, 130, 50), accent=(255, 100, 30)),
        "l4": dict(wall=(120, 150, 186), wall2=(90, 118, 156), floor=(170, 196, 220), light=(170, 230, 255), accent=(200, 240, 255)),
        "l5": dict(wall=(40, 44, 58), wall2=(26, 30, 42), floor=(22, 24, 32), light=(110, 240, 255), accent=(80, 200, 255)),
        "survival": dict(wall=(54, 30, 30), wall2=(36, 18, 18), floor=(26, 16, 16), light=(255, 80, 60), accent=(220, 60, 50)),
        "training": dict(wall=(58, 60, 66), wall2=(44, 46, 52), floor=(52, 50, 46), light=(255, 240, 200), accent=(240, 200, 80)),
    }[theme]
    im = gradient(HW, HH, [(0, tuple(int(c * 0.5) for c in pal["wall"])), (0.75, pal["wall"]), (0.78, pal["floor"]), (1, tuple(int(c * 0.6) for c in pal["floor"]))])
    lay, d = layer(HW, HH)
    floor_y = int(HH * 0.78)
    if theme in ("l1", "training", "survival"):
        for y in range(40, floor_y, 70):
            for x in range(-60, HW, 140):
                off = 70 if (y // 70) % 2 else 0
                d.rectangle([x + off, y, x + off + 136, y + 66], outline=pal["wall2"] + (255,), width=4)
        for x in range(0, HW, 320):
            d.rectangle([x + 140, 0, x + 180, floor_y], fill=pal["wall2"] + (255,))
        d.rectangle([0, floor_y - 40, HW, floor_y - 20], fill=pal["accent"] + (255,))
        for x in range(0, HW, 60):
            d.polygon([(x, floor_y - 40), (x + 30, floor_y - 40), (x + 50, floor_y - 20), (x + 20, floor_y - 20)], fill=(20, 20, 20, 255))
    elif theme == "l2":
        for y in range(0, floor_y, 46):
            off = 0 if (y // 46) % 2 == 0 else 50
            for x in range(-100, HW, 100):
                d.rectangle([x + off, y, x + off + 96, y + 42], outline=pal["wall2"] + (255,), width=4)
        for x in (90, 1140):
            d.rectangle([x, 0, x + 50, floor_y], fill=(40, 70, 46, 255), outline=(16, 30, 20, 255), width=5)
        for _ in range(18):
            x = rng.uniform(0, HW)
            d.line([(x, 0), (x + rng.uniform(-6, 6), rng.uniform(60, 260))], fill=(120, 230, 90, 160), width=int(rng.uniform(3, 8)))
    elif theme == "l3":
        for _ in range(60):
            x, y = rng.uniform(0, HW), rng.uniform(0, floor_y)
            r = rng.uniform(40, 120)
            d.polygon([(x - r, y), (x, y - r * 0.6), (x + r, y), (x, y + r * 0.6)], fill=pal["wall2"] + (255,), outline=(14, 6, 4, 255))
        for _ in range(14):
            x, y = rng.uniform(0, HW), rng.uniform(0, floor_y)
            pts = [(x, y)]
            for k in range(5):
                x += rng.uniform(-50, 50)
                y += rng.uniform(10, 50)
                pts.append((x, y))
            d.line(pts, fill=(255, 120, 40, 255), width=4)
    elif theme == "l4":
        for y in range(0, floor_y, 60):
            off = 0 if (y // 60) % 2 == 0 else 70
            for x in range(-140, HW, 140):
                d.rectangle([x + off, y, x + off + 136, y + 56], fill=pal["wall"] + (255,), outline=pal["wall2"] + (255,), width=4)
                d.line([(x + off + 10, y + 10), (x + off + 60, y + 10)], fill=(230, 245, 255, 255), width=3)
        for x in range(0, HW, 50):
            d.polygon([(x, 0), (x + 30, 0), (x + 15, rng.uniform(30, 90))], fill=(230, 245, 255, 255))
    elif theme == "l5":
        for x in range(0, HW, 160):
            d.rectangle([x + 6, 30, x + 154, floor_y - 30], fill=pal["wall"] + (255,), outline=pal["wall2"] + (255,), width=6)
            d.rectangle([x + 20, 60, x + 140, 80], fill=pal["accent"] + (120,))
            d.rectangle([x + 70, 100, x + 90, floor_y - 60], fill=pal["wall2"] + (255,))
        d.rectangle([0, floor_y - 24, HW, floor_y - 16], fill=pal["accent"] + (255,))
    # floor perspective lines
    for x in range(-600, HW + 600, 120):
        d.line([(HW / 2 + (x - HW / 2) * 0.6, floor_y), (x, HH)], fill=tuple(int(c * 0.7) for c in pal["floor"]) + (255,), width=3)
    im.alpha_composite(lay)
    # ceiling lamps
    for x in (220, 640, 1060):
        glow(im, x, 40, 190, pal["light"], 70)
        glow(im, x, 26, 30, pal["light"], 230, 8)
    if theme == "l4":
        particles(im, rng, 300, (240, 248, 255), (0, 0, HW, HH), 1, 2.5, (100, 220), 0.4)
    if theme == "l3":
        particles(im, rng, 220, (255, 170, 80), (0, 0, HW, HH), 1, 2.4, (100, 255), 0.4)
    if theme == "l2":
        fog(im, (110, 220, 100), 0.25, 220, 3, 0.6, 1.0)
    vignette(im, 0.75)
    return grain(im, 4)


# ----------------------------------------------------------------------
# DOORS (art drawn at 3x: 180x300 px door in a 240x330 frame)
# ----------------------------------------------------------------------
DW, DH = 240, 330


def door_style(style):
    st = {
        "wood":  dict(frame=(70, 60, 50), frame2=(40, 34, 28), leaf=(110, 74, 42), leaf2=(84, 54, 30), metal=(150, 150, 150)),
        "hatch": dict(frame=(50, 70, 56), frame2=(28, 40, 32), leaf=(70, 96, 74), leaf2=(50, 70, 54), metal=(130, 170, 120)),
        "obsid": dict(frame=(46, 26, 22), frame2=(22, 10, 8), leaf=(36, 22, 26), leaf2=(24, 14, 18), metal=(255, 120, 40)),
        "ice":   dict(frame=(170, 200, 230), frame2=(110, 140, 180), leaf=(140, 190, 230), leaf2=(100, 150, 200), metal=(230, 250, 255)),
        "bulk":  dict(frame=(70, 76, 96), frame2=(40, 44, 58), leaf=(90, 98, 120), leaf2=(60, 66, 84), metal=(110, 240, 255)),
        "spirit": dict(frame=(70, 66, 130), frame2=(36, 32, 80), leaf=(110, 100, 200), leaf2=(70, 60, 150), metal=(200, 210, 255)),
    }[style]
    fr = Image.new("RGBA", (DW, DH), (0, 0, 0, 0))
    d = ImageDraw.Draw(fr)
    ox, oy, ow, oh = 30, 24, 180, 306      # opening
    d.rectangle([0, 0, DW, DH], fill=st["frame"] + (255,))
    d.rectangle([ox - 12, oy - 12, ox + ow + 12, DH], fill=st["frame2"] + (255,))
    d.rectangle([ox, oy, ox + ow, DH], fill=(0, 0, 0, 0))
    if style == "wood":
        for y in range(0, DH, 30):
            d.line([(0, y), (ox - 14, y)], fill=st["frame2"] + (255,), width=3)
            d.line([(ox + ow + 14, y), (DW, y)], fill=st["frame2"] + (255,), width=3)
    if style == "ice":
        for x in range(0, DW, 22):
            d.polygon([(x, 0), (x + 14, 0), (x + 7, 26)], fill=(230, 245, 255, 255))
    if style == "obsid":
        for k in range(5):
            d.line([(6 + k * 4, 10 + k * 60), (20, 60 + k * 60)], fill=(255, 120, 40, 255), width=3)
    if style == "bulk":
        d.rectangle([4, 4, DW - 4, 16], fill=st["metal"] + (200,))
    if style == "spirit":
        fr = fr.filter(ImageFilter.GaussianBlur(0.6))
    leaf = Image.new("RGBA", (ow, oh), (0, 0, 0, 0))
    ld = ImageDraw.Draw(leaf)
    ld.rectangle([0, 0, ow, oh], fill=st["leaf"] + (255,), outline=st["leaf2"] + (255,), width=6)
    if style in ("wood", "spirit"):
        for x in range(20, ow, 36):
            ld.line([(x, 6), (x, oh - 6)], fill=st["leaf2"] + (255,), width=3)
        ld.rectangle([18, 30, ow - 18, 130], outline=st["leaf2"] + (255,), width=5)
        ld.rectangle([18, 170, ow - 18, oh - 30], outline=st["leaf2"] + (255,), width=5)
    elif style == "hatch":
        ld.ellipse([30, 60, ow - 30, 180], outline=st["metal"] + (255,), width=8)
        for k in range(8):
            a = k * math.pi / 4
            ld.line([(ow / 2, 120), (ow / 2 + 50 * math.cos(a), 120 + 50 * math.sin(a))], fill=st["metal"] + (255,), width=6)
        for y in (20, oh - 20):
            for x in range(14, ow, 24):
                ld.ellipse([x - 4, y - 4, x + 4, y + 4], fill=st["metal"] + (255,))
    elif style == "obsid":
        for _ in range(12):
            x, y = random.uniform(10, ow - 10), random.uniform(10, oh - 10)
            ld.line([(x, y), (x + random.uniform(-40, 40), y + random.uniform(-40, 40))], fill=(255, 110, 40, 255), width=3)
    elif style == "ice":
        for _ in range(10):
            x = random.uniform(10, ow - 10)
            ld.line([(x, 6), (x + random.uniform(-30, 30), oh - 6)], fill=(230, 250, 255, 200), width=3)
        ld.rectangle([16, 16, ow - 16, oh - 16], outline=(230, 250, 255, 255), width=4)
    elif style == "bulk":
        ld.rectangle([ow / 2 - 3, 0, ow / 2 + 3, oh], fill=st["leaf2"] + (255,))
        for y in range(40, oh, 60):
            ld.rectangle([16, y, ow - 16, y + 10], fill=st["leaf2"] + (255,))
        ld.rectangle([ow / 2 - 40, 130, ow / 2 + 40, 170], fill=(20, 24, 30, 255), outline=st["metal"] + (255,), width=4)
    # handle
    ld.ellipse([ow - 34, oh / 2 - 8, ow - 18, oh / 2 + 8], fill=st["metal"] + (255,))
    fr.save(os.path.join(SP, "doors", style + "_frame.png"))
    leaf.save(os.path.join(SP, "doors", style + "_leaf.png"))


def emblems():
    S = 96

    def new():
        im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        return im, ImageDraw.Draw(im)

    def star(d, cx, cy, r1, r2, col, n=5):
        pts = []
        for k in range(n * 2):
            r = r1 if k % 2 == 0 else r2
            a = -math.pi / 2 + k * math.pi / n
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
        d.polygon(pts, fill=col)

    out = {}
    im, d = new(); star(d, 48, 50, 40, 17, (255, 214, 90, 255)); star(d, 48, 50, 26, 11, (255, 246, 190, 255)); out["powerup"] = im
    im, d = new(); d.polygon([(48, 6), (90, 86), (6, 86)], fill=(255, 90, 80, 255)); d.polygon([(48, 22), (78, 78), (18, 78)], fill=(255, 210, 100, 255))
    d.rectangle([44, 38, 52, 62], fill=(60, 20, 20, 255)); d.ellipse([43, 66, 53, 76], fill=(60, 20, 20, 255)); out["trap"] = im
    im, d = new()
    for s in (-1, 1):
        d.line([(48 - s * 34, 84), (48 + s * 30, 12)], fill=(220, 236, 255, 255), width=9)
        d.line([(48 - s * 40, 70), (48 - s * 22, 82)], fill=(120, 200, 255, 255), width=8)
    out["warroom"] = im
    im, d = new(); d.polygon([(10, 48), (54, 14), (54, 34), (86, 34), (86, 62), (54, 62), (54, 82)], fill=(120, 255, 160, 255)); out["exit"] = im
    out["exit"] = out["exit"].transpose(Image.FLIP_LEFT_RIGHT)
    im, d = new()
    d.polygon([(48, 10), (88, 44), (78, 44), (78, 86), (18, 86), (18, 44), (8, 44)], fill=(230, 230, 240, 255))
    d.rectangle([40, 60, 56, 86], fill=(60, 60, 80, 255)); out["menu"] = im
    im, d = new()
    d.arc([12, 12, 84, 84], 40, 330, fill=(200, 160, 255, 255), width=10)
    d.polygon([(70, 6), (90, 30), (62, 34)], fill=(200, 160, 255, 255)); out["retry"] = im
    im, d = new()
    d.ellipse([16, 16, 80, 80], outline=(255, 110, 90, 255), width=8)
    d.line([(48, 48), (48, 26)], fill=(255, 110, 90, 255), width=7); d.line([(48, 48), (64, 56)], fill=(255, 110, 90, 255), width=7); out["survival"] = im
    im, d = new()
    d.ellipse([10, 10, 86, 86], outline=(255, 220, 120, 255), width=8); d.ellipse([30, 30, 66, 66], outline=(255, 220, 120, 255), width=8)
    d.ellipse([43, 43, 53, 53], fill=(255, 220, 120, 255)); out["practice"] = im
    for k, im in out.items():
        g = im.filter(ImageFilter.GaussianBlur(4))
        base = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        base.alpha_composite(g)
        base.alpha_composite(im)
        base.save(os.path.join(SP, "doors", "emblem_%s.png" % k))


def main():
    jobs = [("city", hd_city), ("lab", hd_lab), ("waste", hd_waste), ("throne", hd_throne), ("space", hd_space),
            ("dark", hd_dark), ("outpost", hd_outpost), ("sewer", hd_sewer), ("ember", hd_ember), ("citadel", hd_citadel),
            ("ghost", hd_ghost), ("warroom", hd_warroom)]
    import sys
    only = sys.argv[1:]
    for name, fn in jobs:
        if only and name not in only:
            continue
        save_jpg(fn(), os.path.join(SP, "scenes", "hd_%s.jpg" % name), 84)
        print("scene", name)
    if not only or "halls" in only:
        for t in ("l1", "l2", "l3", "l4", "l5", "survival", "training"):
            save_jpg(hall(t), os.path.join(SP, "halls", "hall_%s.jpg" % t), 85)
        print("halls")
    if not only or "doors" in only:
        random.seed(5)
        for s in ("wood", "hatch", "obsid", "ice", "bulk", "spirit"):
            door_style(s)
        emblems()
        print("doors")


if __name__ == "__main__":
    main()
