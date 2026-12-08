#!/usr/bin/env python3
"""
War Room - Level 5 space art (step 8).

  assets/sprites/ships/<char>.png      player starfighters, 8 directions x 2 frames (64x64)
  assets/sprites/space/<id>.png        drone / gunship / bomber (8 dir x 2 frames, 64x64)
  assets/sprites/space/dreadnought.png 2 frames of 320x160 (boss)
  assets/sprites/space/satellite.png   3 frames of 96x96 (healthy / damaged / critical)
  assets/sprites/space/laser_enemy.png, asteroid_chunk.png
  assets/arenas/arena_space_*.png      3 arenas (data added by make_arenas.py)

All drawn procedurally with Pillow.   Usage: python3 tools/make_space.py
"""
import math
import os
import random
from PIL import Image, ImageDraw, ImageFilter

S = 4
F = 64
OUT = (14, 18, 26, 255)
DIRS = [0, 45, 90, 135, 180, 225, 270, 315]


def C(r, g, b, a=255):
    return (r, g, b, a)


def mix(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3)) + (255,)


def poly(d, pts, fill, cx=128, cy=128, scale=1.0, ow=1.3):
    p = [(cx + x * scale * S / 1.0 * 1.0, cy + y * scale * S) for x, y in pts]
    d.polygon(p, fill=fill)
    d.line(p + [p[0]], fill=OUT, width=int(ow * S), joint="curve")


def mirror(pts):
    return [(x, -y) for x, y in pts]


def ship_east(frame, hull, accent, canopy, flame, kind="fighter"):
    im = Image.new("RGBA", (F * S, F * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    fl = 7 + 5 * frame
    if kind == "fighter":
        for sy in (-1, 1):   # engine flames
            poly(d, [(-21, sy * 4.2 - 2), (-21 - fl, sy * 4.2), (-21, sy * 4.2 + 2)], flame, ow=0.6)
        wing = [(8, -5), (-6, -23), (-16, -24), (-13, -5)]
        for sgn in (1, -1):
            w = wing if sgn == 1 else mirror(wing)
            poly(d, w, accent)
            poly(d, [(x, y * 0.55) for x, y in w][:3] + [(-13, sgn * 5)], mix(accent, hull, 0.4), ow=0.0)
        body = [(30, 0), (14, -5), (-8, -7), (-21, -5), (-21, 5), (-8, 7), (14, 5)]
        poly(d, body, hull)
        poly(d, [(26, 0), (14, -2.4), (-4, -3), (-4, 3), (14, 2.4)], mix(hull, (255, 255, 255, 255), 0.35), ow=0.0)
        cx, cy = 128 + 7 * S, 128
        d.ellipse([cx - 6 * S, cy - 3.6 * S, cx + 6 * S, cy + 3.6 * S], fill=OUT)
        d.ellipse([cx - 5 * S, cy - 2.8 * S, cx + 5 * S, cy + 2.8 * S], fill=canopy)
        d.ellipse([cx - 2 * S, cy - 2 * S, cx + 3 * S, cy - 0.2 * S], fill=mix(canopy, (255, 255, 255, 255), 0.7))
    elif kind == "drone":
        poly(d, [(-12, -1.5), (-12 - fl * 0.8, 0), (-12, 1.5)], flame, ow=0.5)
        body = [(20, 0), (4, -6), (-6, -11), (-10, -5), (-6, 0), (-10, 5), (-6, 11), (4, 6)]
        poly(d, body, hull)
        poly(d, [(14, 0), (4, -2.5), (-4, 0), (4, 2.5)], accent, ow=0.0)
        d.ellipse([128 + 7 * S, 128 - 2 * S, 128 + 13 * S, 128 + 2 * S], fill=canopy)
    elif kind == "gunship":
        for sy in (-1, 1):
            poly(d, [(-20, sy * 7 - 2), (-20 - fl, sy * 7), (-20, sy * 7 + 2)], flame, ow=0.5)
        for sy in (-1, 1):
            poly(d, [(26, sy * 12 - 1.4), (-6, sy * 12 - 3), (-6, sy * 12 + 3), (26, sy * 12 + 1.4)], accent)
        body = [(24, 0), (8, -8), (-14, -10), (-20, -5), (-20, 5), (-14, 10), (8, 8)]
        poly(d, body, hull)
        poly(d, [(8, -4), (-12, -6), (-12, 6), (8, 4)], mix(hull, (255, 255, 255, 255), 0.25), ow=0.0)
        d.ellipse([128 + 4 * S, 128 - 3 * S, 128 + 14 * S, 128 + 3 * S], fill=canopy)
    elif kind == "bomber":
        for sy in (-1, 1):
            poly(d, [(-22, sy * 9 - 3), (-22 - fl, sy * 9), (-22, sy * 9 + 3)], flame, ow=0.5)
        body = [(20, 0), (14, -13), (-8, -16), (-22, -10), (-22, 10), (-8, 16), (14, 13)]
        poly(d, body, hull)
        for sy in (-1, 1):
            poly(d, [(10, sy * 8 - 3), (-12, sy * 8 - 4), (-12, sy * 8 + 4), (10, sy * 8 + 3)], accent)
        d.ellipse([128 + 8 * S, 128 - 4 * S, 128 + 17 * S, 128 + 4 * S], fill=canopy)
        for k in range(3):
            d.rectangle([128 - (4 + k * 6) * S, 128 - 2 * S, 128 - (1 + k * 6) * S, 128 + 2 * S], fill=OUT)
    return im


def sheet(hull, accent, canopy, flame, kind):
    out = Image.new("RGBA", (F * 2, F * 8), (0, 0, 0, 0))
    for fr in range(2):
        base = ship_east(fr, hull, accent, canopy, flame, kind)
        for row, deg in enumerate(DIRS):
            rot = base.rotate(-deg, resample=Image.BICUBIC)
            out.paste(rot.resize((F, F), Image.LANCZOS), (fr * F, row * F))
    return out


# character colours mirror tools/make_sprites.py PLAYERS (hull = vest_hi, accent = arm)
SHIPS = {
    "soldier":  ((104, 160, 124), (60, 102, 73), (130, 230, 255)),
    "ranger":   ((152, 122, 80), (96, 120, 70), (255, 214, 130)),
    "phantom":  ((98, 86, 142), (60, 50, 100), (90, 230, 255)),
    "crimson":  ((214, 84, 84), (110, 110, 122), (255, 190, 120)),
    "arctic":   ((204, 228, 252), (122, 152, 192), (255, 170, 60)),
    "engineer": ((255, 192, 84), (150, 150, 160), (255, 250, 200)),
    "corsair":  ((204, 62, 62), (140, 30, 38), (255, 214, 120)),
    "dragoon":  ((190, 74, 54), (196, 150, 80), (255, 170, 80)),
}
ENEMY_SHIPS = {
    "drone":   ((186, 70, 70), (255, 150, 90), (255, 230, 120), "drone"),
    "gunship": ((130, 94, 190), (70, 60, 110), (255, 120, 220), "gunship"),
    "bomber":  ((214, 140, 60), (110, 90, 70), (255, 240, 150), "bomber"),
}


def dreadnought():
    W_, H_ = 320, 160
    im = Image.new("RGBA", (W_ * 2, H_), (0, 0, 0, 0))
    for fr in range(2):
        k = 2
        f = Image.new("RGBA", (W_ * k, H_ * k), (0, 0, 0, 0))
        d = ImageDraw.Draw(f)

        def P(pts, fill, ow=2.2):
            q = [(x * k, y * k) for x, y in pts]
            d.polygon(q, fill=fill)
            d.line(q + [q[0]], fill=OUT, width=int(ow * k))
        hull, mid, light = C(70, 78, 98), C(52, 58, 76), C(120, 130, 156)
        # engines (back = top edge)
        for ex in (60, 120, 200, 260):
            glow = 14 + fr * 6
            d.ellipse([(ex - 14) * k, (2) * k, (ex + 14) * k, (2 + glow) * k], fill=C(120, 190, 255, 160))
        P([(8, 10), (312, 10), (300, 50), (270, 100), (220, 140), (160, 156), (100, 140), (50, 100), (20, 50)], hull)
        P([(40, 22), (280, 22), (262, 64), (236, 104), (160, 132), (84, 104), (58, 64)], mid, ow=1.6)
        P([(130, 24), (190, 24), (180, 70), (140, 70)], light, ow=1.6)             # command tower
        d.ellipse([(144) * k, (36) * k, (176) * k, (58) * k], fill=C(255, 90 + fr * 40, 80), outline=OUT, width=2 * k)
        for tx, ty in ((70, 52), (250, 52), (96, 90), (224, 90)):                    # turrets
            d.ellipse([(tx - 13) * k, (ty - 11) * k, (tx + 13) * k, (ty + 11) * k], fill=C(40, 46, 62), outline=OUT, width=2 * k)
            d.ellipse([(tx - 8) * k, (ty - 7) * k, (tx + 8) * k, (ty + 7) * k], fill=C(100, 110, 134))
            d.rectangle([(tx - 2.5) * k, (ty) * k, (tx + 2.5) * k, (ty + 20) * k], fill=C(30, 34, 46), outline=OUT, width=k)
        for hx in (118, 152, 186):                                                    # hangar slits
            d.rectangle([hx * k, 100 * k, (hx + 20) * k, 112 * k], fill=C(20, 24, 34), outline=C(255, 170, 70), width=k)
        for i in range(10):                                                           # rivets / panel lines
            d.line([(30 + i * 28) * k, 14 * k, (36 + i * 28) * k, 30 * k], fill=C(40, 46, 62), width=k)
        im.paste(f.resize((W_, H_), Image.LANCZOS), (fr * W_, 0))
    return im


def satellite():
    k = 3
    im = Image.new("RGBA", (96 * 3, 96), (0, 0, 0, 0))
    for st in range(3):
        f = Image.new("RGBA", (96 * k, 96 * k), (0, 0, 0, 0))
        d = ImageDraw.Draw(f)

        def R(x0, y0, x1, y1, fill, ow=1.6):
            d.rectangle([x0 * k, y0 * k, x1 * k, y1 * k], fill=fill, outline=OUT, width=int(ow * k))
        for sx in (4, 62):
            R(sx, 36, sx + 30, 60, C(46, 90, 170))
            for i in range(1, 5):
                d.line([(sx + i * 6) * k, 37 * k, (sx + i * 6) * k, 59 * k], fill=C(120, 170, 240), width=k)
            d.line([sx * k, 48 * k, (sx + 30) * k, 48 * k], fill=C(120, 170, 240), width=k)
        R(34, 44, 62, 52, C(130, 136, 150))
        R(36, 30, 60, 66, C(190, 196, 210))
        R(40, 34, 56, 44, C(70, 90, 130))
        d.ellipse([42 * k, 50 * k, 54 * k, 62 * k], fill=C(255, 210, 90), outline=OUT, width=int(1.4 * k))
        d.line([48 * k, 30 * k, 48 * k, 14 * k], fill=OUT, width=int(3 * k))
        d.ellipse([38 * k, 6 * k, 58 * k, 20 * k], fill=C(220, 224, 236), outline=OUT, width=int(1.6 * k))
        if st >= 1:
            d.polygon([(4 * k, 36 * k), (22 * k, 36 * k), (10 * k, 48 * k), (4 * k, 46 * k)], fill=(0, 0, 0, 0))
            for _ in range(5):
                d.ellipse([(30 + random.Random(st * 7 + _).uniform(0, 36)) * k, (34 + random.Random(st * 3 + _).uniform(0, 28)) * k] +
                          [(34 + 8 + random.Random(st * 7 + _).uniform(0, 36)) * k, (34 + 6 + random.Random(st * 3 + _).uniform(0, 28)) * k], fill=C(40, 36, 36, 200))
        if st == 2:
            d.line([62 * k, 36 * k, 92 * k, 60 * k], fill=OUT, width=int(2 * k))
            d.ellipse([46 * k, 40 * k, 60 * k, 54 * k], fill=C(255, 120, 40, 230))
        im.paste(f.resize((96, 96), Image.LANCZOS), (st * 96, 0))
    return im


def small_fx(out):
    k = 6
    im = Image.new("RGBA", (24 * k, 8 * k), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([1 * k, 1 * k, 23 * k, 7 * k], radius=3 * k, fill=C(255, 70, 90))
    d.rounded_rectangle([5 * k, 2.4 * k, 22 * k, 5.6 * k], radius=2 * k, fill=C(255, 220, 230))
    im.resize((24, 8), Image.LANCZOS).save(os.path.join(out, "laser_enemy.png"))
    im = Image.new("RGBA", (16 * k, 16 * k), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse([1 * k, 1 * k, 15 * k, 15 * k], fill=C(255, 120, 60, 120))
    d.ellipse([3.5 * k, 3.5 * k, 12.5 * k, 12.5 * k], fill=C(255, 90, 60))
    d.ellipse([5.5 * k, 5.5 * k, 10.5 * k, 10.5 * k], fill=C(255, 240, 200))
    im.resize((16, 16), Image.LANCZOS).save(os.path.join(out, "missile_enemy.png"))


# ---------------------------------------------------------------- arenas
W, H, K = 640, 480, 2


def sc(v):
    return int(round(v * K))


class Space:
    def __init__(self, seed, nebula):
        self.rng = random.Random(seed)
        self.img = Image.new("RGBA", (W * K, H * K), (6, 8, 18, 255))
        self.d = ImageDraw.Draw(self.img)
        self.obstacles = []
        g = Image.new("RGBA", self.img.size, (0, 0, 0, 0))
        gd = ImageDraw.Draw(g)
        for _ in range(7):
            x, y = self.rng.uniform(0, W), self.rng.uniform(0, H)
            col = self.rng.choice(nebula)
            gd.ellipse([sc(x - 170), sc(y - 110), sc(x + 170), sc(y + 110)], fill=col + (60,))
        g = g.filter(ImageFilter.GaussianBlur(sc(46)))
        self.img.alpha_composite(g)
        self.d = ImageDraw.Draw(self.img)
        for _ in range(900):
            x, y = self.rng.uniform(0, W), self.rng.uniform(0, H)
            b = self.rng.randint(120, 255)
            r = self.rng.choice((0.4, 0.5, 0.6, 0.9, 1.3))
            self.d.ellipse([sc(x - r), sc(y - r), sc(x + r), sc(y + r)], fill=(b, b, min(255, b + 20), 255))
        for _ in range(26):
            x, y = self.rng.uniform(0, W), self.rng.uniform(0, H)
            self.d.line([sc(x - 4), sc(y), sc(x + 4), sc(y)], fill=(210, 220, 255, 200), width=1)
            self.d.line([sc(x), sc(y - 4), sc(x), sc(y + 4)], fill=(210, 220, 255, 200), width=1)

    def planet(self, x, y, r, a, b):
        layer = Image.new("RGBA", self.img.size, (0, 0, 0, 0))
        ld = ImageDraw.Draw(layer)
        ld.ellipse([sc(x - r), sc(y - r), sc(x + r), sc(y + r)], fill=a + (255,))
        for i in range(8):
            ld.ellipse([sc(x - r + 8 + i * 4), sc(y - r + 10 + i * 9), sc(x + r - 8 - i * 3), sc(y - r + 20 + i * 9)], outline=b + (120,), width=sc(2))
        mask = Image.new("L", self.img.size, 0)
        ImageDraw.Draw(mask).ellipse([sc(x - r), sc(y - r), sc(x + r), sc(y + r)], fill=255)
        shade = Image.new("RGBA", self.img.size, (0, 0, 20, 0))
        sd = ImageDraw.Draw(shade)
        sd.ellipse([sc(x - r - 24), sc(y - r - 24), sc(x + r - 24), sc(y + r - 24)], fill=(0, 0, 0, 0))
        sh = Image.new("RGBA", self.img.size, (0, 0, 24, 170))
        inner = Image.new("L", self.img.size, 0)
        ImageDraw.Draw(inner).ellipse([sc(x - r - 18), sc(y - r - 18), sc(x + r - 18), sc(y + r - 18)], fill=255)
        dark = Image.new("L", self.img.size, 0)
        dark.paste(mask)
        dark = Image.composite(Image.new("L", self.img.size, 0), dark, inner)
        layer.paste(sh, (0, 0), dark)
        self.img.alpha_composite(layer)
        self.d = ImageDraw.Draw(self.img)

    def asteroid(self, x, y, r, solid=True):
        pts = []
        n = 11
        for i in range(n):
            a = 2 * math.pi * i / n
            rr = r * self.rng.uniform(0.78, 1.08)
            pts.append((x + math.cos(a) * rr, y + math.sin(a) * rr * 0.9))
        sh = Image.new("RGBA", self.img.size, (0, 0, 0, 0))
        ImageDraw.Draw(sh).polygon([(sc(px + 5), sc(py + 6)) for px, py in pts], fill=(0, 0, 0, 90))
        self.img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(sc(3))))
        self.d = ImageDraw.Draw(self.img)
        base = (96, 88, 96)
        self.d.polygon([(sc(px), sc(py)) for px, py in pts], fill=base + (255,), outline=(24, 22, 28, 255))
        self.d.line([(sc(px), sc(py)) for px, py in pts + [pts[0]]], fill=(24, 22, 28, 255), width=sc(1.6))
        hi = [(x + (px - x) * 0.7 - r * 0.1, y + (py - y) * 0.7 - r * 0.12) for px, py in pts[:7]]
        self.d.polygon([(sc(px), sc(py)) for px, py in hi], fill=(132, 124, 134, 255))
        for _ in range(4):
            cx = x + self.rng.uniform(-r * 0.5, r * 0.5)
            cy = y + self.rng.uniform(-r * 0.4, r * 0.4)
            cr = self.rng.uniform(r * 0.1, r * 0.22)
            self.d.ellipse([sc(cx - cr), sc(cy - cr * 0.8), sc(cx + cr), sc(cy + cr * 0.8)], fill=(66, 60, 68, 255), outline=(40, 36, 44, 255))
        if solid:
            self.obstacles.append([x - r * 0.75, y - r * 0.65, r * 1.5, r * 1.3])

    def ring(self, cx, cy, r, col):
        self.d.ellipse([sc(cx - r), sc(cy - r), sc(cx + r), sc(cy + r)], outline=col + (255,), width=sc(2))
        self.d.ellipse([sc(cx - r + 6), sc(cy - r + 6), sc(cx + r - 6), sc(cy + r - 6)], outline=col + (110,), width=sc(1))
        for a in range(0, 360, 30):
            x0, y0 = cx + math.cos(math.radians(a)) * (r - 6), cy + math.sin(math.radians(a)) * (r - 6)
            x1, y1 = cx + math.cos(math.radians(a)) * (r + 4), cy + math.sin(math.radians(a)) * (r + 4)
            self.d.line([sc(x0), sc(y0), sc(x1), sc(y1)], fill=col + (255,), width=sc(1.4))

    def vignette(self):
        v = Image.new("RGBA", self.img.size, (0, 0, 0, 0))
        vd = ImageDraw.Draw(v)
        for i in range(24):
            vd.rectangle([sc(i), sc(i), sc(W - i), sc(H - i)], outline=(0, 0, 0, int(110 * (1 - i / 24))))
        self.img.alpha_composite(v)

    def save(self, path):
        self.vignette()
        self.img.convert("RGB").save(path)


def space_field(out):
    p = Space(501, [(70, 90, 200), (150, 60, 190), (40, 140, 170)])
    p.planet(560, 120, 70, (60, 90, 150), (120, 150, 210))
    for x, y, r in ((120, 200, 34), (480, 260, 38), (250, 360, 30), (570, 400, 28), (60, 400, 26), (330, 180, 24)):
        p.asteroid(x, y, r)
    p.save(os.path.join(out, "arena_space_field.png"))
    return dict(id="space_field", img="arena_space_field.png", obstacles=p.obstacles, space=True,
                itemSpots=[[320, 290], [200, 290], [460, 360], [110, 300], [560, 300], [330, 430]],
                playerStart=[320, 436], spawns=[])


def space_trap(out):
    p = Space(502, [(60, 70, 180), (170, 60, 120), (40, 120, 160)])
    p.planet(90, 400, 60, (150, 90, 70), (210, 150, 110))
    p.ring(320, 320, 70, (90, 200, 255))
    for x, y, r in ((130, 190, 30), (520, 200, 34), (545, 420, 28), (240, 430, 22), (430, 140, 22)):
        p.asteroid(x, y, r)
    p.save(os.path.join(out, "arena_space_trap.png"))
    return dict(id="space_trap", img="arena_space_trap.png", obstacles=p.obstacles, space=True,
                itemSpots=[], playerStart=[320, 440], satellite=[320, 320],
                keySpots=[[60, 280], [590, 330], [200, 150], [400, 440], [560, 160], [90, 440]],
                spawns=[[40, 60], [600, 60], [320, 40], [30, 250], [610, 250], [30, 400], [610, 400], [200, 50], [440, 50]])


def space_boss(out):
    p = Space(503, [(120, 50, 170), (60, 60, 190), (170, 60, 80)])
    p.planet(580, 410, 80, (80, 60, 120), (150, 110, 200))
    p.ring(320, 330, 120, (255, 110, 110))
    p.asteroid(90, 330, 30)
    p.asteroid(560, 300, 32)
    p.save(os.path.join(out, "arena_space_boss.png"))
    return dict(id="space_boss", img="arena_space_boss.png", obstacles=p.obstacles, space=True,
                itemSpots=[], playerStart=[320, 440], spawns=[[320, 90]], bossSpawn=[320, 70])


ARENAS = (space_field, space_trap, space_boss)


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    sp = os.path.join(root, "assets", "sprites")
    os.makedirs(os.path.join(sp, "ships"), exist_ok=True)
    os.makedirs(os.path.join(sp, "space"), exist_ok=True)
    n = 0
    for cid, (hull, accent, canopy) in SHIPS.items():
        sheet(C(*hull), C(*accent), C(*canopy), C(110, 210, 255), "fighter").save(os.path.join(sp, "ships", cid + ".png"))
        n += 1
    for eid, (hull, accent, canopy, kind) in ENEMY_SHIPS.items():
        sheet(C(*hull), C(*accent), C(*canopy), C(255, 160, 70), kind).save(os.path.join(sp, "space", eid + ".png"))
        n += 1
    dreadnought().save(os.path.join(sp, "space", "dreadnought.png"))
    satellite().save(os.path.join(sp, "space", "satellite.png"))
    small_fx(os.path.join(sp, "space"))
    arenas = os.path.join(root, "assets", "arenas")
    os.makedirs(arenas, exist_ok=True)
    # preview
    prev = Image.new("RGBA", (F * 8 + 8, F * 9 + 8), (24, 28, 36, 255))
    row = 0
    for name in list(SHIPS)[:6]:
        sh = Image.open(os.path.join(sp, "ships", name + ".png"))
        for dd in range(8):
            prev.alpha_composite(sh.crop((0, dd * F, F, dd * F + F)), (dd * F + 4, row * F + 4))
        row += 1
    for name in ENEMY_SHIPS:
        sh = Image.open(os.path.join(sp, "space", name + ".png"))
        for dd in range(8):
            prev.alpha_composite(sh.crop((0, dd * F, F, dd * F + F)), (dd * F + 4, row * F + 4))
        row += 1
    prev.resize((prev.width * 2, prev.height * 2), Image.NEAREST).save(os.path.join(root, "tools", "_space_preview.png"))
    big = Image.new("RGBA", (320 * 2 + 96 * 3, 160), (24, 28, 36, 255))
    big.alpha_composite(Image.open(os.path.join(sp, "space", "dreadnought.png")), (0, 0))
    big.alpha_composite(Image.open(os.path.join(sp, "space", "satellite.png")), (640, 30))
    big.save(os.path.join(root, "tools", "_space_big.png"))
    print("space sprites written")


if __name__ == "__main__":
    main()
