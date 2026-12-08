#!/usr/bin/env python3
"""
War Room - steps 5-10 art: hazards, projectiles, explosions, ultimates, keys,
altars, trophy badges and cutscene backdrops.   Usage: python3 tools/make_fx2.py
Outputs under assets/sprites/{fx2,ui,scenes}
"""
import math, os, random, sys
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_ui_fx import glyph, canvas, down, K          # noqa: E402
from make_sprites import OUT                              # noqa: E402


def C(r, g, b, a=255):
    return (r, g, b, a)


ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SP = os.path.join(ROOT, "assets", "sprites")
for sub in ("fx2", "ui", "scenes"):
    os.makedirs(os.path.join(SP, sub), exist_ok=True)


def save(im, sub, name, size=None):
    if size:
        im = im.resize(size, Image.LANCZOS)
    im.save(os.path.join(SP, sub, name))


def blur_glow(im, color, radius, alpha=140):
    g = Image.new("RGBA", im.size, (0, 0, 0, 0))
    m = im.split()[3].point(lambda v: alpha if v > 0 else 0)
    g.paste(Image.new("RGBA", im.size, color), (0, 0), m)
    return Image.alpha_composite(g.filter(ImageFilter.GaussianBlur(radius)), im)


# ------------------------------------------------------------ hazard pools
def pool(name, base, edge, spec, bubbles):
    im, d = canvas(64, 64)
    rng = random.Random(name)
    d.ellipse([3 * K, 8 * K, 61 * K, 56 * K], fill=edge)
    d.ellipse([6 * K, 11 * K, 58 * K, 53 * K], fill=base)
    for _ in range(bubbles):
        x, y, r = rng.uniform(14, 50), rng.uniform(20, 44), rng.uniform(1.5, 4)
        d.ellipse([(x - r) * K, (y - r * 0.7) * K, (x + r) * K, (y + r * 0.7) * K], fill=spec)
    d.ellipse([12 * K, 14 * K, 34 * K, 24 * K], fill=spec[:3] + (70,))
    save(down(im, 64, 64), "fx2", "hazard_%s.png" % name)


pool("poison", C(90, 200, 70, 200), C(40, 110, 40, 220), C(190, 255, 140, 220), 9)
pool("fire", C(255, 120, 30, 215), C(150, 40, 20, 230), C(255, 230, 120, 230), 8)
pool("ice", C(150, 210, 250, 210), C(70, 120, 190, 230), C(235, 250, 255, 240), 6)


# ------------------------------------------------------------ projectiles
def proj_rock():
    im, d = canvas(20, 20)
    pts = [(10 + math.cos(a / 7 * 2 * math.pi) * (7.5 + (a % 2) * 1.5), 10 + math.sin(a / 7 * 2 * math.pi) * (7 + (a % 3) * 0.6)) for a in range(7)]
    d.polygon([(x * K, y * K) for x, y in pts], fill=C(130, 110, 100), outline=OUT)
    d.line([(x * K, y * K) for x, y in pts + [pts[0]]], fill=OUT, width=int(1.3 * K))
    d.polygon([(7 * K, 6 * K), (11 * K, 5 * K), (12 * K, 9 * K), (8 * K, 10 * K)], fill=C(170, 150, 138))
    save(down(im, 20, 20), "fx2", "proj_rock.png")


def proj_fire():
    im, d = canvas(24, 24)
    d.ellipse([2 * K, 2 * K, 22 * K, 22 * K], fill=C(255, 100, 30, 120))
    d.polygon([(4 * K, 12 * K), (13 * K, 5 * K), (21 * K, 12 * K), (13 * K, 19 * K)], fill=C(255, 120, 30), outline=OUT)
    d.ellipse([9 * K, 8 * K, 19 * K, 16 * K], fill=C(255, 210, 90))
    d.ellipse([12 * K, 10 * K, 18 * K, 14 * K], fill=C(255, 250, 220))
    save(down(blur_glow(im, (255, 120, 40, 255), 2 * K), 24, 24), "fx2", "proj_fire.png")


def proj_arrow():
    im, d = canvas(28, 8)
    d.line([(2 * K, 4 * K), (22 * K, 4 * K)], fill=OUT, width=int(2.6 * K))
    d.line([(2 * K, 4 * K), (22 * K, 4 * K)], fill=C(200, 170, 120), width=int(1.4 * K))
    d.polygon([(21 * K, 1 * K), (27 * K, 4 * K), (21 * K, 7 * K)], fill=C(220, 235, 250), outline=OUT)
    d.polygon([(1 * K, 4 * K), (5 * K, 1 * K), (6 * K, 4 * K), (5 * K, 7 * K)], fill=C(130, 200, 255))
    save(down(im, 28, 8), "fx2", "proj_arrow.png")


def proj_ice():
    im, d = canvas(20, 20)
    d.polygon([(2 * K, 10 * K), (12 * K, 6 * K), (19 * K, 10 * K), (12 * K, 14 * K)], fill=C(180, 225, 255), outline=OUT)
    d.polygon([(5 * K, 10 * K), (12 * K, 8 * K), (16 * K, 10 * K), (12 * K, 12 * K)], fill=C(240, 252, 255))
    save(down(blur_glow(im, (150, 210, 255, 255), 1.5 * K, 110), 20, 20), "fx2", "proj_ice.png")


def proj_poison():
    im, d = canvas(16, 16)
    d.ellipse([2 * K, 2 * K, 14 * K, 14 * K], fill=C(70, 170, 60), outline=OUT, width=int(1.2 * K))
    d.ellipse([5 * K, 4 * K, 9 * K, 8 * K], fill=C(200, 255, 150))
    save(down(im, 16, 16), "fx2", "proj_poison.png")


LASER = {"soldier": (255, 200, 90), "ranger": (255, 150, 60), "phantom": (90, 230, 255),
         "crimson": (255, 90, 50), "arctic": (190, 235, 255), "engineer": (255, 230, 90)}


def lasers():
    for cid, col in LASER.items():
        im, d = canvas(30, 8)
        d.rounded_rectangle([1 * K, 1 * K, 29 * K, 7 * K], radius=3 * K, fill=col + (150,))
        d.rounded_rectangle([3 * K, 2.4 * K, 28 * K, 5.6 * K], radius=2 * K, fill=col + (255,))
        d.rounded_rectangle([6 * K, 3.2 * K, 27 * K, 4.8 * K], radius=1 * K, fill=(255, 255, 255, 255))
        save(down(blur_glow(im, col + (255,), 1.6 * K, 120), 30, 8), "fx2", "laser_%s.png" % cid)


def explosion():
    sheet = Image.new("RGBA", (64 * 5, 64), (0, 0, 0, 0))
    for f in range(5):
        im, d = canvas(64, 64)
        t = f / 4
        r = 10 + 20 * math.sqrt(t)
        a = int(255 * (1 - t * 0.85))
        rng = random.Random(f)
        for _ in range(9):
            ang = rng.uniform(0, 6.28)
            rr = r * rng.uniform(0.2, 0.8)
            x, y = 32 + math.cos(ang) * rr, 32 + math.sin(ang) * rr
            s = r * rng.uniform(0.35, 0.6)
            d.ellipse([(x - s) * K, (y - s) * K, (x + s) * K, (y + s) * K], fill=(255, int(120 + 100 * (1 - t)), 40, a))
        d.ellipse([(32 - r * 0.5) * K, (32 - r * 0.5) * K, (32 + r * 0.5) * K, (32 + r * 0.5) * K], fill=(255, 245, 190, int(a * (1 - t))))
        sheet.alpha_composite(down(im, 64, 64), (f * 64, 0))
    save(sheet, "fx2", "explosion.png")


def gas():
    im, d = canvas(32, 32)
    for (x, y, r) in ((12, 14, 9), (20, 16, 9), (16, 21, 8), (16, 11, 7)):
        d.ellipse([(x - r) * K, (y - r) * K, (x + r) * K, (y + r) * K], fill=(120, 220, 90, 120))
    save(down(im.filter(ImageFilter.GaussianBlur(K)), 32, 32), "fx2", "gas.png")


def wave_ring(name, col):
    im, d = canvas(128, 128)
    for i, a in enumerate((60, 110, 190)):
        w = (10 - i * 3) * K
        d.ellipse([(6 + i * 3) * K, (6 + i * 3) * K, (122 - i * 3) * K, (122 - i * 3) * K], outline=col + (a,), width=w // 2)
    save(down(blur_glow(im, col + (255,), 2 * K, 120), 128, 128), "fx2", name)


def shield_img():
    im, d = canvas(72, 72)
    d.arc([6 * K, 6 * K, 66 * K, 66 * K], 200, 340, fill=C(120, 200, 255, 230), width=7 * K)
    d.arc([10 * K, 10 * K, 62 * K, 62 * K], 205, 335, fill=C(230, 250, 255, 220), width=2 * K)
    save(down(blur_glow(im, (120, 200, 255, 255), 2 * K, 110), 72, 72), "fx2", "shield_arc.png")


def key_img():
    im, d = canvas(24, 24)
    d.ellipse([3 * K, 3 * K, 12 * K, 12 * K], fill=C(255, 214, 90), outline=OUT, width=int(1.3 * K))
    d.ellipse([6 * K, 6 * K, 9 * K, 9 * K], fill=OUT)
    d.rectangle([10 * K, 6.5 * K, 21 * K, 9 * K], fill=C(255, 214, 90), outline=OUT, width=int(1.1 * K))
    d.rectangle([16 * K, 9 * K, 18 * K, 13 * K], fill=C(255, 214, 90), outline=OUT, width=int(1 * K))
    d.rectangle([19 * K, 9 * K, 21 * K, 12 * K], fill=C(255, 214, 90), outline=OUT, width=int(1 * K))
    save(down(blur_glow(im, (255, 220, 100, 255), 1.5 * K, 110), 24, 24), "fx2", "key.png")


def altar_img():
    im, d = canvas(56, 56)
    d.ellipse([4 * K, 40 * K, 52 * K, 54 * K], fill=C(0, 0, 0, 90))
    d.polygon([(10 * K, 46 * K), (46 * K, 46 * K), (42 * K, 32 * K), (14 * K, 32 * K)], fill=C(90, 96, 112), outline=OUT)
    d.line([(10 * K, 46 * K), (46 * K, 46 * K), (42 * K, 32 * K), (14 * K, 32 * K), (10 * K, 46 * K)], fill=OUT, width=int(1.5 * K))
    d.rectangle([14 * K, 28 * K, 42 * K, 34 * K], fill=C(150, 158, 178), outline=OUT, width=int(1.4 * K))
    d.polygon([(18 * K, 40 * K), (38 * K, 40 * K), (36 * K, 35 * K), (20 * K, 35 * K)], fill=C(120, 128, 148))
    save(down(im, 56, 56), "fx2", "altar.png")


def exit_portal():
    im, d = canvas(64, 64)
    for i, a in enumerate((70, 120, 200)):
        d.ellipse([(4 + i * 6) * K, (4 + i * 6) * K, (60 - i * 6) * K, (60 - i * 6) * K], fill=(110, 255, 170, a))
    save(down(im.filter(ImageFilter.GaussianBlur(1.2 * K)), 64, 64), "fx2", "portal.png")


# ------------------------------------------------------------ badges
def bolt(d, cx, cy, s, col):
    p = [(0.15, -1), (-0.65, 0.12), (-0.05, 0.12), (-0.25, 1), (0.7, -0.22), (0.08, -0.22)]
    d.polygon([(cx + x * s, cy + y * s) for x, y in p], fill=col)


def flame(d, cx, cy, s, col, inner):
    p = [(0, -1), (0.55, -0.35), (0.72, 0.25), (0.4, 0.85), (0, 1), (-0.4, 0.85), (-0.72, 0.25), (-0.5, -0.2), (-0.25, -0.35)]
    d.polygon([(cx + x * s, cy + y * s) for x, y in p], fill=col)
    q = [(0, -0.2), (0.34, 0.25), (0.2, 0.7), (0, 0.85), (-0.2, 0.7), (-0.34, 0.25)]
    d.polygon([(cx + x * s, cy + y * s) for x, y in q], fill=inner)


def snow(d, cx, cy, s, col):
    for a in range(0, 180, 60):
        r = math.radians(a)
        d.line([(cx - math.cos(r) * s, cy - math.sin(r) * s), (cx + math.cos(r) * s, cy + math.sin(r) * s)], fill=col, width=max(1, int(0.2 * s)))
        for sg in (-1, 1):
            ex, ey = cx + math.cos(r) * s * 0.6 * sg, cy + math.sin(r) * s * 0.6 * sg
            for da in (-35, 35):
                rr = r + math.radians(da)
                d.line([(ex, ey), (ex + math.cos(rr) * s * 0.3 * sg, ey + math.sin(rr) * s * 0.3 * sg)], fill=col, width=max(1, int(0.14 * s)))


def skull(d, cx, cy, s, col, bg):
    d.ellipse([cx - 0.9 * s, cy - 0.95 * s, cx + 0.9 * s, cy + 0.45 * s], fill=col)
    d.rectangle([cx - 0.5 * s, cy + 0.2 * s, cx + 0.5 * s, cy + 0.9 * s], fill=col)
    for sx in (-1, 1):
        d.ellipse([cx + sx * 0.5 * s - 0.28 * s, cy - 0.4 * s, cx + sx * 0.5 * s + 0.28 * s, cy + 0.12 * s], fill=bg)
    d.polygon([(cx, cy + 0.0 * s), (cx - 0.12 * s, cy + 0.3 * s), (cx + 0.12 * s, cy + 0.3 * s)], fill=bg)
    for i in range(3):
        d.line([(cx - 0.3 * s + i * 0.3 * s, cy + 0.55 * s), (cx - 0.3 * s + i * 0.3 * s, cy + 0.9 * s)], fill=bg, width=max(1, int(0.08 * s)))


def drawglyph(d, g, cx, cy, s, bg):
    W = (255, 255, 255, 255)
    if g == "bolt": bolt(d, cx, cy, s, W)
    elif g == "flame": flame(d, cx, cy, s, C(255, 150, 40), C(255, 235, 140))
    elif g == "snow": snow(d, cx, cy, s, W)
    elif g == "skull": skull(d, cx, cy, s, W, bg)
    elif g == "crown":
        d.polygon([(cx + x * s, cy + y * s) for x, y in [(-1, 0.7), (-1, -0.5), (-0.5, 0.05), (0, -0.85), (0.5, 0.05), (1, -0.5), (1, 0.7)]], fill=W)
    elif g == "key":
        d.ellipse([cx - 0.95 * s, cy - 0.55 * s, cx - 0.1 * s, cy + 0.3 * s], outline=W, width=max(1, int(0.28 * s)))
        d.rectangle([cx - 0.15 * s, cy - 0.12 * s, cx + 0.95 * s, cy + 0.1 * s], fill=W)
        d.rectangle([cx + 0.55 * s, cy + 0.1 * s, cx + 0.72 * s, cy + 0.5 * s], fill=W)
    elif g == "clock":
        d.ellipse([cx - 0.9 * s, cy - 0.9 * s, cx + 0.9 * s, cy + 0.9 * s], outline=W, width=max(1, int(0.2 * s)))
        d.line([(cx, cy), (cx, cy - 0.6 * s)], fill=W, width=max(1, int(0.16 * s)))
        d.line([(cx, cy), (cx + 0.45 * s, cy + 0.15 * s)], fill=W, width=max(1, int(0.16 * s)))
    elif g == "book":
        d.polygon([(cx + x * s, cy + y * s) for x, y in [(-0.95, -0.7), (0, -0.5), (0.95, -0.7), (0.95, 0.75), (0, 0.55), (-0.95, 0.75)]], fill=W)
        d.line([(cx, cy - 0.5 * s), (cx, cy + 0.55 * s)], fill=bg, width=max(1, int(0.1 * s)))
    elif g == "sat":
        d.rectangle([cx - 0.35 * s, cy - 0.45 * s, cx + 0.35 * s, cy + 0.45 * s], fill=W)
        for sx in (-1, 1):
            d.rectangle([cx + sx * 0.5 * s - (0.5 * s if sx < 0 else 0), cy - 0.25 * s, cx + sx * 0.5 * s + (0.5 * s if sx > 0 else 0) - (0 if sx > 0 else 0.0), cy + 0.25 * s], fill=W)
    elif g == "target":
        for r in (0.9, 0.55, 0.2):
            d.ellipse([cx - r * s, cy - r * s, cx + r * s, cy + r * s], outline=W, width=max(1, int(0.14 * s)))
    elif g == "numeral":
        pass
    else:
        glyph(d, g, cx, cy, s, W, bg=bg)


TROPHY_ART = {   # id: (colour, glyph)
    "lvl1": ((200, 140, 60), "star"), "lvl2": ((70, 160, 80), "star"), "lvl3": ((220, 100, 40), "star"),
    "lvl4": ((90, 160, 230), "star"), "lvl5": ((120, 90, 200), "star"),
    "boss_rook": ((200, 70, 70), "swords"), "boss_warden": ((80, 160, 90), "skull"),
    "boss_drake": ((230, 110, 40), "flame"), "boss_regent": ((100, 170, 230), "crown"),
    "boss_dread": ((120, 100, 210), "sat"),
    "flawless": ((90, 190, 140), "shield"), "speedrun": ((230, 180, 60), "clock"),
    "altar5": ((190, 150, 60), "box"), "keys3": ((230, 190, 60), "key"),
    "ult_freeze": ((90, 180, 235), "snow"), "ult_burn": ((230, 110, 50), "flame"),
    "rank5": ((130, 100, 210), "chevrons"), "rank10": ((160, 100, 220), "crown"),
    "maxperk": ((220, 170, 60), "fist"), "survive5": ((200, 90, 70), "skull"),
    "survive10": ((220, 70, 90), "skull"), "kills100": ((180, 80, 80), "target"),
    "kills1000": ((210, 60, 60), "target"), "campaign": ((240, 190, 60), "crown"),
    "signature": ((70, 170, 200), "bolt"), "chronicler": ((150, 120, 90), "book"),
}


def badge(path_prefix, col, g, locked=False, size=48, ring=(255, 214, 90)):
    im, d = canvas(size, size)
    s = size * K
    if locked:
        col, ring = (70, 74, 86), (96, 100, 112)
    d.ellipse([2 * K, 2 * K, (size - 2) * K, (size - 2) * K], fill=OUT)
    d.ellipse([4 * K, 4 * K, (size - 4) * K, (size - 4) * K], fill=ring + (255,))
    d.ellipse([7 * K, 7 * K, (size - 7) * K, (size - 7) * K], fill=col + (255,))
    d.ellipse([7 * K, 7 * K, (size - 7) * K, size * 0.52 * K], fill=tuple(min(255, c + 26) for c in col) + (90,))
    bg = col + (255,)
    drawglyph(d, g, s / 2, s / 2 + K, size * 0.3 * K, bg)
    if locked:
        o = Image.new("RGBA", im.size, (0, 0, 0, 0))
        od = ImageDraw.Draw(o)
        od.ellipse([4 * K, 4 * K, (size - 4) * K, (size - 4) * K], fill=(14, 16, 22, 120))
        im = Image.alpha_composite(im, o)
    return down(im, size, size)


def trophies():
    for tid, (col, g) in TROPHY_ART.items():
        badge(None, col, g).save(os.path.join(SP, "ui", "trophy_%s.png" % tid))
        badge(None, col, g, locked=True).save(os.path.join(SP, "ui", "trophy_%s_locked.png" % tid))
    # trophy big (96) for toast / book hero
    for tid, (col, g) in TROPHY_ART.items():
        badge(None, col, g, size=96).save(os.path.join(SP, "ui", "trophy_%s_big.png" % tid))


ULT_ART = {"freeze": ((90, 180, 235), "snow"), "incinerate": ((230, 100, 40), "flame"), "ultCharge": ((240, 190, 60), "bolt"),
           "sig_soldier": ((90, 140, 100), "star"), "sig_ranger": ((200, 130, 60), "bullets"), "sig_phantom": ((100, 90, 190), "wind"),
           "sig_crimson": ((200, 70, 70), "fist"), "sig_arctic": ((130, 190, 235), "shield"), "sig_engineer": ((230, 180, 70), "box"),
           "lock": ((70, 74, 86), "key")}


def ult_icons():
    for uid, (col, g) in ULT_ART.items():
        im = badge(None, col, g, ring=(255, 255, 255))
        name = "perk_ultCharge.png" if uid == "ultCharge" else ("ult_%s.png" % uid if not uid.startswith("sig_") else "%s.png" % uid)
        im.save(os.path.join(SP, "ui", name))


# ------------------------------------------------------------ cutscene scenes
W, H = 640, 480


def sky(top, bot):
    im = Image.new("RGBA", (W, H))
    d = ImageDraw.Draw(im)
    for y in range(H):
        t = y / H
        d.line([(0, y), (W, y)], fill=tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)) + (255,))
    return im, d


def skyline(d, rng, base, col, minh, maxh, win=None, step=(26, 54)):
    x = -10
    while x < W:
        w = rng.randint(*step)
        h = rng.randint(minh, maxh)
        d.rectangle([x, base - h, x + w, base + 200], fill=col)
        if win:
            for wy in range(base - h + 8, base - 6, 14):
                for wx in range(x + 5, x + w - 6, 11):
                    if rng.random() < 0.28:
                        d.rectangle([wx, wy, wx + 4, wy + 6], fill=win)
        x += w + rng.randint(0, 6)


def stars(d, rng, n, ymax):
    for _ in range(n):
        x, y, b = rng.randint(0, W), rng.randint(0, ymax), rng.randint(140, 255)
        d.point((x, y), fill=(b, b, b, 255))
        if rng.random() < 0.1:
            d.line([(x - 2, y), (x + 2, y)], fill=(b, b, b, 255))


def scene_city():
    rng = random.Random(1)
    im, d = sky((26, 14, 28), (170, 60, 40))
    stars(d, rng, 60, 160)
    d.ellipse([430, 70, 500, 140], fill=(240, 200, 150, 255))
    skyline(d, rng, 330, (46, 26, 36, 255), 90, 190)
    skyline(d, rng, 380, (22, 14, 22, 255), 70, 170, win=(255, 170, 70, 255), step=(36, 70))
    for x in (90, 250, 400, 560):
        for i in range(3):
            d.ellipse([x - 14 + i * 5, 250 - i * 40, x + 14 + i * 5, 290 - i * 40], fill=(255, 120 + i * 30, 40, 70))
    d.rectangle([0, 400, W, H], fill=(14, 10, 14, 255))
    for x in range(0, W, 60):
        d.polygon([(x, 400), (x + 30, 400), (x + 18, 416), (x + 5, 416)], fill=(24, 18, 24, 255))
    return im


def scene_lab():
    rng = random.Random(2)
    im, d = sky((10, 22, 30), (18, 46, 56))
    for x in range(0, W, 80):
        d.rectangle([x, 0, x + 6, H], fill=(16, 38, 46, 255))
    d.rectangle([0, 360, W, H], fill=(10, 20, 26, 255))
    for x in (60, 200, 400, 540):
        d.rounded_rectangle([x, 150, x + 70, 360], radius=14, fill=(40, 120, 130, 255), outline=(10, 30, 36, 255), width=3)
        d.rounded_rectangle([x + 8, 160, x + 62, 340], radius=10, fill=(70, 200, 190, 160))
        for _ in range(6):
            bx, by = x + rng.randint(14, 54), rng.randint(190, 330)
            d.ellipse([bx - 3, by - 3, bx + 3, by + 3], fill=(220, 255, 250, 200))
    d.rectangle([0, 360, W, 372], fill=(30, 64, 74, 255))
    return im.filter(ImageFilter.GaussianBlur(0.6))


def scene_waste():
    rng = random.Random(3)
    im, d = sky((90, 70, 60), (220, 150, 90))
    d.ellipse([260, 150, 400, 290], fill=(255, 220, 160, 255))
    for k, (col, base, amp) in enumerate((((120, 80, 62), 300, 40), ((90, 60, 48), 350, 50), ((50, 34, 30), 410, 60))):
        pts = [(0, H)]
        for x in range(0, W + 20, 20):
            pts.append((x, base - amp * abs(math.sin(x * 0.011 + k * 2)) - rng.randint(0, 10)))
        pts.append((W, H))
        d.polygon(pts, fill=col + (255,))
    for x in (80, 470):
        d.rectangle([x, 300, x + 6, 400], fill=(24, 18, 16, 255))
        d.line([(x + 3, 330), (x - 24, 300)], fill=(24, 18, 16, 255), width=4)
        d.line([(x + 3, 345), (x + 26, 318)], fill=(24, 18, 16, 255), width=4)
    return im


def scene_throne():
    rng = random.Random(4)
    im, d = sky((10, 8, 22), (40, 20, 50))
    for x in range(30, W, 120):
        d.rectangle([x, 60, x + 34, H], fill=(22, 16, 38, 255))
        d.rectangle([x - 6, 60, x + 40, 76], fill=(34, 24, 56, 255))
    d.polygon([(220, 400), (260, 150), (380, 150), (420, 400)], fill=(54, 32, 76, 255))
    d.polygon([(250, 400), (280, 190), (360, 190), (390, 400)], fill=(86, 46, 110, 255))
    for x in (150, 490):
        d.ellipse([x - 12, 232, x + 12, 256], fill=(255, 140, 60, 255))
        d.polygon([(x - 8, 256), (x + 8, 256), (x + 4, 290), (x - 4, 290)], fill=(70, 50, 40, 255))
    d.rectangle([0, 400, W, H], fill=(16, 10, 24, 255))
    d.polygon([(280, 400), (360, 400), (400, H), (240, H)], fill=(110, 30, 50, 255))
    return im


def scene_space():
    rng = random.Random(5)
    im, d = sky((4, 6, 16), (14, 12, 34))
    stars(d, rng, 260, H)
    pl = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    pd = ImageDraw.Draw(pl)
    pd.ellipse([380, 220, 860, 700], fill=(60, 90, 160, 255))
    for i in range(7):
        pd.ellipse([380 + i * 6, 250 + i * 40, 860 - i * 6, 280 + i * 40], outline=(110, 150, 210, 150), width=3)
    im.alpha_composite(pl.filter(ImageFilter.GaussianBlur(0.8)))
    d = ImageDraw.Draw(im)
    d.arc([380, 220, 860, 700], 180, 290, fill=(200, 230, 255, 255), width=3)
    return im


def scene_dark():
    rng = random.Random(6)
    im, d = sky((6, 6, 12), (20, 18, 30))
    for _ in range(12):
        x = rng.randint(0, W)
        d.rectangle([x, 0, x + rng.randint(2, 6), rng.randint(120, 300)], fill=(14, 14, 24, 255))
    d.polygon([(0, 420), (W, 400), (W, H), (0, H)], fill=(10, 10, 16, 255))
    return im.filter(ImageFilter.GaussianBlur(0.5))


def scenes():
    for name, fn in (("city", scene_city), ("lab", scene_lab), ("waste", scene_waste), ("throne", scene_throne),
                     ("space", scene_space), ("dark", scene_dark)):
        im = fn()
        v = Image.new("RGBA", im.size, (0, 0, 0, 0))
        vd = ImageDraw.Draw(v)
        for i in range(36):
            vd.rectangle([i, i, W - i, H - i], outline=(0, 0, 0, int(150 * (1 - i / 36))))
        im.alpha_composite(v)
        im.convert("RGB").save(os.path.join(SP, "scenes", "scene_%s.png" % name))


def main():
    proj_rock(); proj_fire(); proj_arrow(); proj_ice(); proj_poison(); lasers(); explosion(); gas()
    wave_ring("wave_freeze.png", (130, 210, 255)); wave_ring("wave_fire.png", (255, 130, 50))
    shield_img(); key_img(); altar_img(); exit_portal()
    trophies(); ult_icons(); scenes()
    print("fx2/ui/scenes written")


if __name__ == "__main__":
    main()
