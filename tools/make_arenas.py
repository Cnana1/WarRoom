#!/usr/bin/env python3
"""
War Room - arena generator (step 3, Level 1: Ruined Outpost).

Paints three 640x480 arena backgrounds with Pillow and writes
assets/arena_data.js with the matching collision rectangles and spawn points,
so the art and the gameplay can never drift apart.

  crate_yard    Power-Up room (supply crate yard)
  outpost_yard  Trap room (wave survival)
  rook_arena    War Room (Captain Rook duel)

Usage:  python3 tools/make_arenas.py        (needs Pillow)
"""
import json
import math
import os
import random
from PIL import Image, ImageDraw, ImageFilter

W, H, K = 640, 480, 2          # canvas size, supersample
WALL_H = 118                   # height of the back wall band
OUT = (24, 22, 24, 255)


def sc(v):
    return int(round(v * K))


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(len(a)))


class Painter:
    def __init__(self, seed, floor_a, floor_b, wall_a, wall_b):
        self.rng = random.Random(seed)
        self.img = Image.new("RGBA", (W * K, H * K), (0, 0, 0, 255))
        self.d = ImageDraw.Draw(self.img)
        self.obstacles = []
        self.floor(floor_a, floor_b)
        self.wall(wall_a, wall_b)

    # ---- shapes in 640x480 space ------------------------------------
    def rect(self, x, y, w, h, fill, outline=None, ow=1.5):
        if outline:
            self.d.rectangle([sc(x - ow), sc(y - ow), sc(x + w + ow), sc(y + h + ow)], fill=outline)
        self.d.rectangle([sc(x), sc(y), sc(x + w), sc(y + h)], fill=fill)

    def ellipse(self, cx, cy, rx, ry, fill, outline=None, ow=1.5):
        if outline:
            self.d.ellipse([sc(cx - rx - ow), sc(cy - ry - ow), sc(cx + rx + ow), sc(cy + ry + ow)], fill=outline)
        self.d.ellipse([sc(cx - rx), sc(cy - ry), sc(cx + rx), sc(cy + ry)], fill=fill)

    def line(self, x0, y0, x1, y1, fill, w=1.0):
        self.d.line([sc(x0), sc(y0), sc(x1), sc(y1)], fill=fill, width=max(1, sc(w)))

    def shadow(self, x, y, w, h, alpha=70):
        layer = Image.new("RGBA", self.img.size, (0, 0, 0, 0))
        ImageDraw.Draw(layer).ellipse([sc(x), sc(y), sc(x + w), sc(y + h)], fill=(0, 0, 0, alpha))
        layer = layer.filter(ImageFilter.GaussianBlur(sc(2.5)))
        self.img.alpha_composite(layer)
        self.d = ImageDraw.Draw(self.img)

    # ---- base layers --------------------------------------------------
    def floor(self, a, b):
        # concrete slabs with speckle, cracks and stains
        for ty in range(WALL_H, H, 40):
            for tx in range(0, W, 40):
                t = self.rng.random()
                col = lerp(a, b, t)
                self.rect(tx, ty, 40, 40, col + (255,))
                self.line(tx, ty, tx + 40, ty, lerp(a, (0, 0, 0), 0.35) + (255,), 1)
                self.line(tx, ty, tx, ty + 40, lerp(a, (0, 0, 0), 0.35) + (255,), 1)
        for _ in range(900):
            x = self.rng.uniform(0, W)
            y = self.rng.uniform(WALL_H, H)
            v = self.rng.randint(-14, 14)
            c = (min(255, max(0, a[0] + v)), min(255, max(0, a[1] + v)), min(255, max(0, a[2] + v)), 255)
            self.rect(x, y, 1.2, 1.2, c)
        for _ in range(14):  # cracks
            x, y = self.rng.uniform(20, W - 20), self.rng.uniform(WALL_H + 10, H - 10)
            for _ in range(self.rng.randint(3, 6)):
                nx = x + self.rng.uniform(-18, 18)
                ny = y + self.rng.uniform(-12, 12)
                self.line(x, y, nx, ny, lerp(a, (0, 0, 0), 0.55) + (255,), 0.8)
                x, y = nx, ny
        for _ in range(8):  # oil / scorch stains
            x, y = self.rng.uniform(40, W - 40), self.rng.uniform(WALL_H + 30, H - 20)
            self.shadow(x, y, self.rng.uniform(30, 70), self.rng.uniform(16, 36), alpha=60)

    def wall(self, a, b):
        self.rect(0, 0, W, WALL_H, a + (255,))
        for row, y in enumerate(range(0, WALL_H - 14, 14)):
            off = 0 if row % 2 == 0 else 20
            for x in range(-off, W, 40):
                col = lerp(a, b, self.rng.random())
                self.rect(x + 1, y + 1, 38, 12, col + (255,))
        # rubble holes in the wall
        for _ in range(3):
            x = self.rng.uniform(60, W - 120)
            y = self.rng.uniform(10, 60)
            self.rect(x, y, self.rng.uniform(24, 46), self.rng.uniform(16, 30), (18, 16, 20, 255), outline=(60, 56, 60, 255), ow=1.5)
        # base trim + shadow cast on the floor
        self.rect(0, WALL_H - 10, W, 10, lerp(a, (0, 0, 0), 0.35) + (255,))
        for i in range(12):
            alpha = int(120 * (1 - i / 12.0))
            layer = Image.new("RGBA", self.img.size, (0, 0, 0, 0))
            ImageDraw.Draw(layer).rectangle([0, sc(WALL_H + i), sc(W), sc(WALL_H + i + 1)], fill=(0, 0, 0, alpha))
            self.img.alpha_composite(layer)
        self.d = ImageDraw.Draw(self.img)
        # side walls
        self.rect(0, WALL_H, 10, H - WALL_H, lerp(a, (0, 0, 0), 0.5) + (255,))
        self.rect(W - 10, WALL_H, 10, H - WALL_H, lerp(a, (0, 0, 0), 0.5) + (255,))

    # ---- props (solid ones are registered as obstacles) ----------------
    def crate(self, x, y, w=60, h=50, tone=0, solid=True):
        top_h = h * 0.45
        wood = [(150, 112, 70), (134, 98, 60), (160, 126, 84)][tone % 3]
        dark = lerp(wood, (0, 0, 0), 0.35)
        self.shadow(x - 2, y + h - 8, w + 8, 16)
        self.rect(x, y + top_h, w, h - top_h, dark + (255,), outline=OUT)          # front face
        self.rect(x, y, w, top_h, wood + (255,), outline=OUT)                       # top face
        for i in range(1, 4):
            self.line(x + 2, y + top_h + i * (h - top_h) / 4, x + w - 2, y + top_h + i * (h - top_h) / 4, lerp(dark, (0, 0, 0), 0.3) + (255,), 1)
        self.line(x + 2, y + 2, x + w - 2, y + top_h - 2, lerp(wood, (0, 0, 0), 0.25) + (255,), 1.2)
        self.line(x + w - 2, y + 2, x + 2, y + top_h - 2, lerp(wood, (0, 0, 0), 0.25) + (255,), 1.2)
        if solid:
            self.obstacles.append([x, y + top_h * 0.35, w, h - top_h * 0.35])

    def sandbags(self, x, y, w, rows=2, solid=True):
        bag_w, bag_h = 22, 12
        n = int(w // bag_w)
        for r in range(rows):
            for i in range(n):
                off = (bag_w / 2) if r % 2 else 0
                bx = x + i * bag_w + off
                by = y + (rows - 1 - r) * (bag_h - 3)
                col = lerp((176, 152, 108), (150, 126, 88), self.rng.random()) + (255,)
                self.ellipse(bx + bag_w / 2, by + bag_h / 2, bag_w / 2 + 1, bag_h / 2 + 1, col, outline=OUT, ow=1.2)
                self.line(bx + 5, by + bag_h / 2, bx + bag_w - 5, by + bag_h / 2 - 1, lerp(col[:3], (0, 0, 0), 0.25) + (255,), 0.8)
        total_h = rows * (bag_h - 3) + 3
        if solid:
            self.obstacles.append([x, y + 2, n * bag_w, total_h])

    def barrel(self, x, y, solid=True, col=(150, 70, 46)):
        self.shadow(x - 2, y + 14, 26, 10)
        self.rect(x, y + 6, 22, 18, col + (255,), outline=OUT)
        for i in (10, 16):
            self.line(x, y + i, x + 22, y + i, lerp(col, (0, 0, 0), 0.4) + (255,), 1.2)
        self.ellipse(x + 11, y + 6, 11, 5, lerp(col, (255, 255, 255), 0.2) + (255,), outline=OUT, ow=1.2)
        self.ellipse(x + 11, y + 6, 6, 2.6, lerp(col, (0, 0, 0), 0.55) + (255,))
        if solid:
            self.obstacles.append([x, y + 4, 22, 20])

    def block(self, x, y, w, h, solid=True):
        top_h = h * 0.4
        self.shadow(x - 2, y + h - 6, w + 6, 14)
        self.rect(x, y + top_h, w, h - top_h, (96, 96, 102, 255), outline=OUT)
        self.rect(x, y, w, top_h, (140, 140, 146, 255), outline=OUT)
        for _ in range(5):
            cx = self.rng.uniform(x + 3, x + w - 3)
            cy = self.rng.uniform(y + 3, y + h - 3)
            self.line(cx, cy, cx + self.rng.uniform(-6, 6), cy + self.rng.uniform(-5, 5), (70, 70, 76, 255), 0.8)
        if solid:
            self.obstacles.append([x, y + top_h * 0.3, w, h - top_h * 0.3])

    def pillar(self, x, y, size=44, solid=True):
        r = size / 2
        self.shadow(x - 4, y + size - 14, size + 10, 20)
        self.rect(x + 4, y + r, size - 8, size - r - 4, (104, 100, 108, 255), outline=OUT)
        for i in range(1, 4):
            xx = x + 4 + i * (size - 8) / 4
            self.line(xx, y + r, xx, y + size - 4, (88, 84, 92, 255), 1)
        self.ellipse(x + r, y + size - 4, r - 4, 5, (88, 84, 92, 255), outline=OUT, ow=1.2)
        self.ellipse(x + r, y + r, r, r * 0.85, (150, 146, 154, 255), outline=OUT, ow=1.5)
        self.ellipse(x + r, y + r, r * 0.55, r * 0.45, (126, 122, 130, 255))
        if solid:
            self.obstacles.append([x + 3, y + r * 0.45, size - 6, size - r * 0.45])

    def pallet(self, x, y, w=54, h=30):
        self.shadow(x, y + h - 6, w, 12, alpha=50)
        for i in range(4):
            self.rect(x, y + i * (h / 4), w, h / 5, (170, 134, 90, 255), outline=OUT, ow=1.0)

    def debris(self, n):
        for _ in range(n):
            x, y = self.rng.uniform(24, W - 24), self.rng.uniform(WALL_H + 14, H - 14)
            kind = self.rng.random()
            if kind < 0.6:
                self.ellipse(x, y, self.rng.uniform(2, 5), self.rng.uniform(1.5, 3), (96, 92, 90, 255), outline=(40, 38, 40, 255), ow=0.8)
            else:
                self.line(x, y, x + self.rng.uniform(-9, 9), y + self.rng.uniform(-4, 4), (60, 52, 46, 255), 1.4)

    def finish(self, path):
        # saved at 2x (1280x960) so the enlarged game screen stays sharp
        self.img.convert("RGB").save(path)


FLOOR = ((118, 112, 102), (132, 125, 112))
WALL = ((70, 66, 74), (86, 80, 88))


def crate_yard(out_dir):
    p = Painter(11, FLOOR[0], FLOOR[1], WALL[0], WALL[1])
    p.pallet(300, 280)
    p.pallet(140, 410)
    p.debris(24)
    layout = [(70, 190, 0), (230, 158, 1), (420, 196, 2), (540, 330, 0), (150, 340, 1)]
    for x, y, t in layout:
        p.crate(x, y, 62, 52, t)
    p.crate(390, 340, 62, 52, 2)
    p.crate(452, 340, 62, 52, 0)       # long double stack
    p.crate(236, 164 + 40, 40, 34, 1, solid=False)
    for x, y in ((40, 150), (560, 150)):
        p.barrel(x, y)
    # supply tarp + stencil on the wall
    p.rect(250, 38, 140, 52, (62, 74, 60, 255), outline=OUT)
    for i in range(5):
        p.line(250 + i * 28, 38, 250 + i * 28 + 6, 90, (48, 58, 46, 255), 1.5)
    p.finish(os.path.join(out_dir, "arena_crate_yard.png"))
    return dict(
        id="crate_yard", img="arena_crate_yard.png", obstacles=p.obstacles,
        # altars sit in the middle band of the yard, well away from the spawn
        # point at the bottom (v3 fix: the old list put an altar on the spawn)
        itemSpots=[[200, 282], [320, 252], [470, 270], [110, 300], [560, 262]],
        playerStart=[320, 436], spawns=[])


def outpost_yard(out_dir):
    p = Painter(23, FLOOR[0], FLOOR[1], WALL[0], WALL[1])
    p.debris(40)
    p.sandbags(50, 252, 110, rows=2)
    p.sandbags(480, 252, 110, rows=2)
    p.sandbags(264, 170, 112, rows=1)
    p.block(290, 306, 60, 52)
    p.barrel(188, 214)
    p.barrel(430, 380)
    p.barrel(112, 380, col=(120, 124, 60))
    # hazard stripes + painted lane
    for i in range(12):
        x = 40 + i * 50
        p.line(x, 440, x + 22, 466, (206, 178, 44, 255), 4)
    p.finish(os.path.join(out_dir, "arena_outpost_yard.png"))
    return dict(
        id="outpost_yard", img="arena_outpost_yard.png", obstacles=p.obstacles,
        itemSpots=[], playerStart=[320, 436],
        keySpots=[[60, 236], [585, 236], [200, 200], [455, 430], [575, 170], [90, 430]],
        spawns=[[60, 150], [580, 150], [320, 146], [40, 330], [600, 330], [120, 440], [520, 440], [200, 150], [440, 150]])


def rook_arena(out_dir):
    p = Painter(37, (96, 92, 98), (112, 106, 114), (58, 54, 66), (76, 70, 86))
    # duel circle painted on the floor
    cx, cy = 320, 300
    for rr, col, w in ((176, (148, 56, 56, 255), 3), (172, (60, 22, 26, 255), 1.5), (96, (148, 56, 56, 255), 2)):
        p.d.ellipse([sc(cx - rr), sc(cy - rr * 0.78), sc(cx + rr), sc(cy + rr * 0.78)], outline=col, width=sc(w))
    for a in range(0, 360, 45):
        x0 = cx + math.cos(math.radians(a)) * 96
        y0 = cy + math.sin(math.radians(a)) * 96 * 0.78
        x1 = cx + math.cos(math.radians(a)) * 172
        y1 = cy + math.sin(math.radians(a)) * 172 * 0.78
        p.line(x0, y0, x1, y1, (110, 44, 48, 255), 1.2)
    p.debris(22)
    for x, y in ((150, 210), (446, 210), (150, 350), (446, 350)):
        p.pillar(x, y, 44)
    # banners on the wall + braziers
    for bx in (110, 300, 490):
        p.rect(bx, 14, 40, 78, (150, 36, 44, 255), outline=OUT)
        p.d.polygon([(sc(bx), sc(92)), (sc(bx + 20), sc(78)), (sc(bx + 40), sc(92))], fill=(150, 36, 44, 255), outline=OUT)
        p.ellipse(bx + 20, 40, 8, 10, (230, 190, 70, 255), outline=OUT, ow=1.2)
    for bx in (60, 560):
        p.barrel(bx, 142, solid=True, col=(70, 70, 76))
        p.ellipse(bx + 11, 150, 7, 5, (255, 170, 50, 255))
        p.ellipse(bx + 11, 148, 4, 3, (255, 236, 150, 255))
    p.finish(os.path.join(out_dir, "arena_rook_arena.png"))
    return dict(
        id="rook_arena", img="arena_rook_arena.png", obstacles=p.obstacles,
        itemSpots=[], playerStart=[320, 436], spawns=[[320, 200]], bossSpawn=[320, 210])


def clear_of_obstacles(spots, obstacles, pad=12):
    out = []
    for sx, sy in spots:
        hit = any(o[0] - pad < sx < o[0] + o[2] + pad and o[1] - pad < sy < o[1] + o[3] + pad for o in obstacles)
        if not hit:
            out.append([sx, sy])
    return out


def main():
    import sys
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import make_levels
    try:
        import make_space
        space = list(make_space.ARENAS)
    except ImportError:
        space = []
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out_dir = os.path.join(root, "assets", "arenas")
    os.makedirs(out_dir, exist_ok=True)
    arenas = {}
    try:
        import make_act2_arenas
        act2 = list(make_act2_arenas.ALL)
    except ImportError:
        act2 = []
    for fn in [crate_yard, outpost_yard, rook_arena] + list(make_levels.ALL) + space + act2:
        a = fn(out_dir)
        a["obstacles"] = [[int(round(v)) for v in o] for o in a["obstacles"]]
        for key in ("keySpots", "itemSpots"):
            if a.get(key):
                a[key] = clear_of_obstacles(a[key], a["obstacles"])
                if key == "keySpots" and len(a[key]) < 3:
                    raise SystemExit("arena %s: too few free key spots" % a["id"])
        arenas[a["id"]] = a
    js = ("// GENERATED by tools/make_arenas.py - do not edit by hand.\n"
          "// Collision rectangles [x, y, w, h] and spawn points that match the arena PNGs.\n"
          "var ARENA_DATA = " + json.dumps(arenas, indent=1) + ";\n")
    with open(os.path.join(root, "assets", "arena_data.js"), "w") as f:
        f.write(js)
    print("arenas:", ", ".join(arenas), "| obstacles:", {k: len(v["obstacles"]) for k, v in arenas.items()})


if __name__ == "__main__":
    main()
