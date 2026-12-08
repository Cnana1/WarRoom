#!/usr/bin/env python3
"""
War Room - level arenas for Levels 2-4 (step 7).

  Level 2 Toxic Sewers    sewer_yard / sewer_trap / sewer_boss
  Level 3 Ember Caverns   ember_yard / ember_trap / ember_boss
  Level 4 Frozen Citadel  frost_yard / frost_trap / frost_boss

Uses the Painter from make_arenas.py. Called from make_arenas.main() so
assets/arena_data.js always lists every arena.
"""
import math
import random
from PIL import Image, ImageDraw, ImageFilter
from make_arenas import Painter, sc, lerp, W, H, WALL_H, OUT


class ThemePainter(Painter):
    """Painter with themed props. Solid props register collision rectangles."""

    def glow(self, cx, cy, rx, ry, color, alpha=120, blur=6):
        layer = Image.new("RGBA", self.img.size, (0, 0, 0, 0))
        ImageDraw.Draw(layer).ellipse([sc(cx - rx), sc(cy - ry), sc(cx + rx), sc(cy + ry)], fill=color + (alpha,))
        layer = layer.filter(ImageFilter.GaussianBlur(sc(blur)))
        self.img.alpha_composite(layer)
        self.d = ImageDraw.Draw(self.img)

    def pool(self, x, y, w, h, deep, shallow, rim, solid=True, glow=None, bubbles=6):
        if glow:
            self.glow(x + w / 2, y + h / 2, w * 0.7, h * 0.7, glow, 110, 8)
        self.ellipse(x + w / 2, y + h / 2, w / 2 + 3, h / 2 + 3, rim + (255,), outline=OUT, ow=1.4)
        self.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, deep + (255,))
        self.ellipse(x + w / 2, y + h / 2 + 1, w / 2 - 6, h / 2 - 5, shallow + (255,))
        for _ in range(bubbles):
            bx = self.rng.uniform(x + w * 0.2, x + w * 0.8)
            by = self.rng.uniform(y + h * 0.25, y + h * 0.75)
            self.ellipse(bx, by, self.rng.uniform(1.5, 3.2), self.rng.uniform(1, 2), lerp(shallow, (255, 255, 255), 0.5) + (255,))
        if solid:
            self.obstacles.append([x + 4, y + h * 0.18, w - 8, h * 0.74])

    def rocks(self, x, y, w, h, base=(104, 84, 78), solid=True):
        self.shadow(x - 2, y + h - 8, w + 8, 14)
        for _ in range(7):
            rx = x + self.rng.uniform(0.15, 0.85) * w
            ry = y + self.rng.uniform(0.3, 0.9) * h
            rw = self.rng.uniform(0.28, 0.5) * w
            rh = self.rng.uniform(0.3, 0.5) * h
            col = lerp(base, (0, 0, 0), self.rng.uniform(0, 0.35))
            self.ellipse(rx, ry, rw / 2, rh / 2, col + (255,), outline=OUT, ow=1.3)
            self.ellipse(rx - rw * 0.1, ry - rh * 0.15, rw / 3, rh / 4, lerp(col, (255, 255, 255), 0.18) + (255,))
        if solid:
            self.obstacles.append([x + 2, y + h * 0.3, w - 4, h * 0.65])

    def crystal(self, x, y, col=(255, 140, 70), n=4, solid=False):
        self.glow(x, y, 16, 10, col, 90, 5)
        for i in range(n):
            ox = (i - (n - 1) / 2) * 7 + self.rng.uniform(-2, 2)
            hh = self.rng.uniform(14, 28)
            pts = [(x + ox - 4, y), (x + ox, y - hh), (x + ox + 4, y)]
            self.d.polygon([(sc(a), sc(b)) for a, b in pts], fill=OUT)
            pts2 = [(x + ox - 3, y - 0.5), (x + ox, y - hh + 2.5), (x + ox + 3, y - 0.5)]
            self.d.polygon([(sc(a), sc(b)) for a, b in pts2], fill=lerp(col, (255, 255, 255), 0.25) + (255,))
            self.d.polygon([(sc(a), sc(b)) for a, b in [(x + ox, y - hh + 2.5), (x + ox + 3, y - 0.5), (x + ox, y - 0.5)]], fill=lerp(col, (0, 0, 0), 0.25) + (255,))
        if solid:
            self.obstacles.append([x - n * 4, y - 8, n * 8, 12])

    def iceblock(self, x, y, w, h, solid=True):
        top_h = h * 0.4
        self.shadow(x - 2, y + h - 6, w + 6, 14)
        self.rect(x, y + top_h, w, h - top_h, (120, 170, 214, 255), outline=OUT)
        self.rect(x, y, w, top_h, (206, 234, 252, 255), outline=OUT)
        for _ in range(4):
            cx = self.rng.uniform(x + 4, x + w - 4)
            self.line(cx, y + top_h + 2, cx + self.rng.uniform(-5, 5), y + h - 3, (206, 234, 252, 255), 0.9)
        self.line(x + 3, y + 3, x + w * 0.45, y + top_h - 2, (255, 255, 255, 255), 1.0)
        if solid:
            self.obstacles.append([x, y + top_h * 0.3, w, h - top_h * 0.3])

    def snow(self, x, y, w, h, solid=False):
        self.shadow(x, y + h * 0.5, w, h * 0.5, alpha=40)
        for _ in range(6):
            rx = x + self.rng.uniform(0.15, 0.85) * w
            ry = y + self.rng.uniform(0.35, 0.8) * h
            self.ellipse(rx, ry, w * 0.28, h * 0.3, (236, 244, 252, 255), outline=(170, 196, 220, 255), ow=0.9)
        if solid:
            self.obstacles.append([x + 4, y + h * 0.3, w - 8, h * 0.6])

    def tpillar(self, x, y, size, top, side, solid=True):
        r = size / 2
        self.shadow(x - 4, y + size - 14, size + 10, 20)
        self.rect(x + 4, y + r, size - 8, size - r - 4, side + (255,), outline=OUT)
        for i in range(1, 4):
            xx = x + 4 + i * (size - 8) / 4
            self.line(xx, y + r, xx, y + size - 4, lerp(side, (0, 0, 0), 0.2) + (255,), 1)
        self.ellipse(x + r, y + size - 4, r - 4, 5, lerp(side, (0, 0, 0), 0.2) + (255,), outline=OUT, ow=1.2)
        self.ellipse(x + r, y + r, r, r * 0.85, top + (255,), outline=OUT, ow=1.5)
        self.ellipse(x + r, y + r, r * 0.55, r * 0.45, lerp(top, (0, 0, 0), 0.15) + (255,))
        if solid:
            self.obstacles.append([x + 3, y + r * 0.45, size - 6, size - r * 0.45])

    def pipes(self, y, col=(86, 110, 96), n=2):
        for i in range(n):
            yy = y + i * 9
            self.rect(0, yy, W, 6, col + (255,), outline=OUT, ow=1.0)
            self.line(0, yy + 1.5, W, yy + 1.5, lerp(col, (255, 255, 255), 0.25) + (255,), 1)
            for x in range(40, W, 120):
                self.rect(x, yy - 2, 6, 10, lerp(col, (0, 0, 0), 0.3) + (255,), outline=OUT, ow=0.8)

    def grate(self, x, y, w=36, h=22):
        self.rect(x, y, w, h, (30, 36, 32, 255), outline=OUT)
        for i in range(1, 6):
            self.line(x + i * w / 6, y + 1, x + i * w / 6, y + h - 1, (88, 96, 92, 255), 1.4)

    def toxic_barrel(self, x, y, solid=True):
        self.glow(x + 11, y + 20, 18, 8, (120, 255, 90), 70, 4)
        self.barrel(x, y, solid=solid, col=(76, 120, 60))
        self.ellipse(x + 11, y + 6, 6, 2.6, (150, 255, 100, 255))

    def cracks_glow(self, cx, cy, n=9, col=(255, 130, 40), r0=20, r1=130):
        for _ in range(n):
            a = self.rng.uniform(0, 2 * math.pi)
            x, y = cx + math.cos(a) * r0, cy + math.sin(a) * r0 * 0.8
            for _ in range(self.rng.randint(3, 5)):
                na = a + self.rng.uniform(-0.5, 0.5)
                step = self.rng.uniform(14, (r1 - r0) / 3)
                nx, ny = x + math.cos(na) * step, y + math.sin(na) * step * 0.8
                self.line(x, y, nx, ny, (60, 24, 20, 255), 3.2)
                self.line(x, y, nx, ny, col + (255,), 1.4)
                x, y = nx, ny

    def rune_circle(self, cx, cy, col=(150, 220, 255)):
        for rr, w in ((170, 3), (166, 1.2), (96, 2)):
            self.d.ellipse([sc(cx - rr), sc(cy - rr * 0.78), sc(cx + rr), sc(cy + rr * 0.78)], outline=col + (255,), width=sc(w))
        for a in range(0, 360, 30):
            x0 = cx + math.cos(math.radians(a)) * 96
            y0 = cy + math.sin(math.radians(a)) * 96 * 0.78
            x1 = cx + math.cos(math.radians(a)) * 166
            y1 = cy + math.sin(math.radians(a)) * 166 * 0.78
            self.line(x0, y0, x1, y1, lerp(col, (30, 50, 80), 0.5) + (255,), 1.2)
            self.ellipse((x0 + x1) / 2, (y0 + y1) / 2, 3, 2.4, col + (255,))


def spots(*pts):
    return [list(p) for p in pts]


# ---------------------------------------------------------------------- sewer
SEWER_FLOOR = ((74, 92, 80), (88, 108, 92))
SEWER_WALL = ((42, 60, 50), (56, 76, 62))


def sewer_yard(out):
    p = ThemePainter(101, SEWER_FLOOR[0], SEWER_FLOOR[1], SEWER_WALL[0], SEWER_WALL[1])
    p.pipes(30)
    p.pipes(64, n=1)
    p.debris(20)
    for x, y in ((90, 330), (380, 410), (520, 250)):
        p.grate(x, y)
    p.pool(60, 190, 130, 56, (36, 84, 44), (90, 170, 70), (92, 100, 90), glow=(120, 255, 90))
    p.pool(440, 330, 120, 52, (36, 84, 44), (90, 170, 70), (92, 100, 90), glow=(120, 255, 90))
    for x, y in ((250, 170), (330, 360)):
        p.crate(x, y, 60, 50, 1)
    for x, y in ((200, 300), (560, 160), (30, 400)):
        p.toxic_barrel(x, y)
    p.block(420, 190, 62, 50)
    p.finish(out + "/arena_sewer_yard.png")
    return dict(id="sewer_yard", img="arena_sewer_yard.png", obstacles=p.obstacles,
                itemSpots=spots((320, 270), (150, 410), (500, 430), (330, 150), (580, 330), (110, 290)),
                playerStart=[320, 436], spawns=[])


def sewer_trap(out):
    p = ThemePainter(102, SEWER_FLOOR[0], SEWER_FLOOR[1], SEWER_WALL[0], SEWER_WALL[1])
    p.pipes(30)
    p.debris(30)
    p.pool(240, 250, 160, 70, (36, 84, 44), (96, 180, 76), (92, 100, 90), glow=(120, 255, 90), bubbles=10)
    p.pool(70, 330, 100, 44, (36, 84, 44), (90, 170, 70), (92, 100, 90), glow=(120, 255, 90))
    p.pool(470, 180, 100, 44, (36, 84, 44), (90, 170, 70), (92, 100, 90), glow=(120, 255, 90))
    for x, y in ((120, 190), (500, 400), (300, 410)):
        p.grate(x, y)
    p.block(70, 190, 60, 50)
    p.block(510, 300, 60, 50)
    p.toxic_barrel(210, 360)
    p.toxic_barrel(420, 150)
    p.toxic_barrel(560, 420)
    for i in range(12):
        x = 40 + i * 50
        p.line(x, 446, x + 22, 470, (90, 190, 70, 255), 4)
    p.finish(out + "/arena_sewer_trap.png")
    return dict(id="sewer_trap", img="arena_sewer_trap.png", obstacles=p.obstacles,
                itemSpots=[], playerStart=[320, 436],
                keySpots=spots((60, 150), (580, 270), (330, 218), (90, 280), (560, 440), (200, 430)),
                spawns=spots((60, 150), (580, 150), (320, 146), (40, 330), (600, 330), (120, 440), (520, 440), (200, 150), (440, 150)))


def sewer_boss(out):
    p = ThemePainter(103, (70, 86, 76), (84, 100, 88), (38, 54, 46), (52, 70, 58))
    p.pipes(26)
    p.pipes(56, n=1)
    cx, cy = 320, 300
    p.glow(cx, cy, 190, 130, (110, 255, 90), 70, 12)
    for rr, col, w in ((176, (96, 190, 80), 3), (172, (30, 70, 36), 1.5), (96, (96, 190, 80), 2)):
        p.d.ellipse([sc(cx - rr), sc(cy - rr * 0.78), sc(cx + rr), sc(cy + rr * 0.78)], outline=col + (255,), width=sc(w))
    p.ellipse(cx, cy, 46, 34, (30, 70, 36, 255), outline=(92, 100, 90, 255), ow=3)
    p.ellipse(cx, cy, 36, 26, (96, 190, 76, 255))
    for a in range(0, 360, 45):
        x0 = cx + math.cos(math.radians(a)) * 48
        y0 = cy + math.sin(math.radians(a)) * 36
        p.line(cx, cy, x0, y0, (30, 70, 36, 255), 2)
    p.debris(18)
    for x, y in ((150, 210), (446, 210), (150, 350), (446, 350)):
        p.tpillar(x, y, 44, (140, 150, 140), (96, 108, 98))
    for x in (110, 300, 490):
        p.rect(x, 78, 40, 24, (36, 80, 44, 255), outline=OUT)
        p.glow(x + 20, 90, 20, 8, (120, 255, 90), 90, 4)
    for x, y in ((50, 150), (560, 150)):
        p.toxic_barrel(x, y)
    p.finish(out + "/arena_sewer_boss.png")
    return dict(id="sewer_boss", img="arena_sewer_boss.png", obstacles=p.obstacles,
                itemSpots=[], playerStart=[320, 436], spawns=[[320, 200]], bossSpawn=[320, 210])


# --------------------------------------------------------------------- embers
EMBER_FLOOR = ((74, 54, 50), (92, 66, 58))
EMBER_WALL = ((44, 32, 34), (62, 44, 44))


def ember_yard(out):
    p = ThemePainter(201, EMBER_FLOOR[0], EMBER_FLOOR[1], EMBER_WALL[0], EMBER_WALL[1])
    p.debris(24)
    p.cracks_glow(320, 330, n=8, r0=30, r1=260)
    p.pool(70, 200, 120, 54, (130, 36, 20), (255, 140, 40), (60, 40, 40), glow=(255, 120, 30), bubbles=8)
    p.pool(450, 340, 120, 54, (130, 36, 20), (255, 140, 40), (60, 40, 40), glow=(255, 120, 30), bubbles=8)
    p.rocks(260, 170, 90, 60)
    p.rocks(400, 210, 80, 54)
    p.rocks(150, 360, 90, 60)
    for x, y in ((40, 140), (580, 140), (330, 420), (560, 260), (100, 440)):
        p.crystal(x, y, (255, 150, 70), 4)
    p.finish(out + "/arena_ember_yard.png")
    return dict(id="ember_yard", img="arena_ember_yard.png", obstacles=p.obstacles,
                itemSpots=spots((320, 290), (200, 300), (500, 260), (90, 420), (570, 430), (330, 430)),
                playerStart=[320, 436], spawns=[])


def ember_trap(out):
    p = ThemePainter(202, EMBER_FLOOR[0], EMBER_FLOOR[1], EMBER_WALL[0], EMBER_WALL[1])
    p.debris(30)
    p.cracks_glow(320, 300, n=10, r0=30, r1=280)
    p.pool(250, 230, 140, 64, (130, 36, 20), (255, 150, 44), (60, 40, 40), glow=(255, 120, 30), bubbles=10)
    p.pool(50, 330, 100, 46, (130, 36, 20), (255, 140, 40), (60, 40, 40), glow=(255, 120, 30))
    p.pool(490, 170, 100, 46, (130, 36, 20), (255, 140, 40), (60, 40, 40), glow=(255, 120, 30))
    p.rocks(110, 190, 80, 56)
    p.rocks(450, 330, 90, 60)
    p.rocks(290, 380, 70, 48)
    for x, y in ((40, 140), (590, 150), (330, 160), (560, 440), (60, 440), (210, 300)):
        p.crystal(x, y, (255, 150, 70), 3)
    p.finish(out + "/arena_ember_trap.png")
    return dict(id="ember_trap", img="arena_ember_trap.png", obstacles=p.obstacles,
                itemSpots=[], playerStart=[320, 436],
                keySpots=spots((46, 250), (590, 250), (330, 330), (210, 440), (560, 400), (330, 150)),
                spawns=spots((60, 150), (580, 150), (320, 146), (40, 330), (600, 330), (120, 440), (520, 440), (200, 150), (440, 150)))


def ember_boss(out):
    p = ThemePainter(203, (66, 48, 46), (84, 60, 54), (40, 28, 30), (58, 40, 40))
    cx, cy = 320, 300
    p.glow(cx, cy, 200, 140, (255, 110, 30), 70, 14)
    p.cracks_glow(cx, cy, n=14, r0=30, r1=200)
    for rr, col, w in ((176, (230, 100, 40), 3), (172, (80, 28, 22), 1.5)):
        p.d.ellipse([sc(cx - rr), sc(cy - rr * 0.78), sc(cx + rr), sc(cy + rr * 0.78)], outline=col + (255,), width=sc(w))
    p.debris(22)
    for x, y in ((150, 210), (446, 210), (150, 350), (446, 350)):
        p.tpillar(x, y, 44, (140, 110, 100), (84, 62, 58))
    p.pool(20, 380, 90, 44, (130, 36, 20), (255, 150, 44), (60, 40, 40), glow=(255, 120, 30))
    p.pool(530, 380, 90, 44, (130, 36, 20), (255, 150, 44), (60, 40, 40), glow=(255, 120, 30))
    for bx in (110, 300, 490):
        p.rect(bx, 14, 40, 70, (110, 28, 26, 255), outline=OUT)
        p.ellipse(bx + 20, 38, 8, 10, (255, 170, 60, 255), outline=OUT, ow=1.2)
    for x, y in ((50, 150), (560, 150)):
        p.crystal(x + 10, y + 20, (255, 150, 70), 5)
    p.finish(out + "/arena_ember_boss.png")
    return dict(id="ember_boss", img="arena_ember_boss.png", obstacles=p.obstacles,
                itemSpots=[], playerStart=[320, 436], spawns=[[320, 200]], bossSpawn=[320, 210])


# ---------------------------------------------------------------------- frost
FROST_FLOOR = ((152, 178, 202), (172, 198, 220))
FROST_WALL = ((86, 108, 142), (106, 128, 164))


def frost_yard(out):
    p = ThemePainter(301, FROST_FLOOR[0], FROST_FLOOR[1], FROST_WALL[0], FROST_WALL[1])
    p.debris(14)
    p.snow(40, 190, 110, 54)
    p.snow(470, 330, 120, 56)
    p.snow(250, 400, 100, 44)
    p.iceblock(250, 170, 64, 52)
    p.iceblock(430, 200, 64, 52)
    p.iceblock(90, 330, 64, 52)
    p.iceblock(350, 330, 64, 52)
    for x, y in ((40, 140), (580, 140), (560, 260), (200, 440)):
        p.crystal(x, y, (140, 220, 255), 4)
    p.finish(out + "/arena_frost_yard.png")
    return dict(id="frost_yard", img="arena_frost_yard.png", obstacles=p.obstacles,
                itemSpots=spots((320, 280), (190, 270), (510, 270), (100, 430), (570, 440), (330, 430)),
                playerStart=[320, 436], spawns=[])


def frost_trap(out):
    p = ThemePainter(302, FROST_FLOOR[0], FROST_FLOOR[1], FROST_WALL[0], FROST_WALL[1])
    p.debris(18)
    p.snow(40, 330, 110, 56)
    p.snow(480, 190, 110, 54)
    p.iceblock(110, 190, 64, 52)
    p.iceblock(466, 330, 64, 52)
    p.tpillar(288, 250, 56, (216, 238, 252), (130, 176, 214))
    p.tpillar(150, 380, 44, (216, 238, 252), (130, 176, 214))
    p.tpillar(446, 150, 44, (216, 238, 252), (130, 176, 214))
    for x, y in ((40, 140), (590, 150), (330, 160), (560, 440), (60, 440), (230, 330)):
        p.crystal(x, y, (140, 220, 255), 3)
    p.finish(out + "/arena_frost_trap.png")
    return dict(id="frost_trap", img="arena_frost_trap.png", obstacles=p.obstacles,
                itemSpots=[], playerStart=[320, 436],
                keySpots=spots((50, 250), (590, 280), (330, 190), (210, 440), (560, 420), (110, 430)),
                spawns=spots((60, 150), (580, 150), (320, 146), (40, 330), (600, 330), (120, 440), (520, 440), (200, 150), (440, 150)))


def frost_boss(out):
    p = ThemePainter(303, (140, 168, 196), (160, 188, 214), (80, 100, 134), (100, 122, 158))
    cx, cy = 320, 300
    p.glow(cx, cy, 200, 140, (150, 220, 255), 60, 14)
    p.rune_circle(cx, cy)
    p.debris(14)
    for x, y in ((150, 210), (446, 210), (150, 350), (446, 350)):
        p.tpillar(x, y, 44, (216, 238, 252), (130, 176, 214))
    # throne dais on the back wall
    p.rect(250, 30, 140, 70, (150, 190, 226, 255), outline=OUT)
    p.rect(278, 14, 84, 70, (206, 232, 252, 255), outline=OUT)
    p.glow(320, 50, 40, 24, (150, 230, 255), 100, 6)
    for bx in (90, 480):
        p.rect(bx, 14, 40, 76, (60, 90, 170, 255), outline=OUT)
        p.ellipse(bx + 20, 40, 8, 10, (200, 240, 255, 255), outline=OUT, ow=1.2)
    for x, y in ((50, 150), (560, 150)):
        p.crystal(x + 10, y + 20, (140, 220, 255), 5)
    p.finish(out + "/arena_frost_boss.png")
    return dict(id="frost_boss", img="arena_frost_boss.png", obstacles=p.obstacles,
                itemSpots=[], playerStart=[320, 436], spawns=[[320, 200]], bossSpawn=[320, 210])


ALL = (sewer_yard, sewer_trap, sewer_boss, ember_yard, ember_trap, ember_boss, frost_yard, frost_trap, frost_boss)
