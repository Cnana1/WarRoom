#!/usr/bin/env python3
"""
War Room - arenas for Act II (Levels 6-8), painted with the same Painter
as Levels 1-5 and registered through make_arenas.main().

  Level 6 Verdant Ruins   jungle_clearing / jungle_ruins / golem_temple
  Level 7 Drowned Fleet   fleet_dock / sub_hold / flagship_deck
  Level 8 Dragon Spire    spire_bridge / spire_ruins / dragon_roost

Extra arena fields:  slowZones [[x, y, rx, ry]] (quicksand, slows),
seaLanes [[x0, x1]] (water on the deck sides; the Leviathan surfaces there).
"""
import math
from PIL import Image, ImageDraw, ImageFilter
from make_arenas import sc, lerp, W, H, WALL_H, OUT
from make_levels import ThemePainter, spots


class ActPainter(ThemePainter):
    def __init__(self, seed, style, floor_a, floor_b, wall_a, wall_b, harbor=False):
        self.style = style
        self.harbor = harbor
        self.slow_zones = []
        self.sea_lanes = []
        ThemePainter.__init__(self, seed, floor_a, floor_b, wall_a, wall_b)

    # ---------------------------------------------------------- floors
    def floor(self, a, b):
        st = self.style
        if st == "grass":
            self.rect(0, WALL_H, W, H - WALL_H, a + (255,))
            for _ in range(70):
                x, y = self.rng.uniform(0, W), self.rng.uniform(WALL_H, H)
                self.ellipse(x, y, self.rng.uniform(16, 46), self.rng.uniform(10, 26), lerp(a, b, self.rng.random()) + (255,))
            for _ in range(10):        # dirt patches
                x, y = self.rng.uniform(30, W - 30), self.rng.uniform(WALL_H + 20, H - 20)
                self.ellipse(x, y, self.rng.uniform(20, 40), self.rng.uniform(10, 20), (104, 86, 60, 255))
            for _ in range(900):       # grass blades
                x, y = self.rng.uniform(0, W), self.rng.uniform(WALL_H, H)
                c = lerp(b, (190, 230, 120), self.rng.uniform(0, 0.4))
                self.line(x, y, x + self.rng.uniform(-2, 2), y - self.rng.uniform(3, 6), c + (255,), 0.8)
        elif st == "stone":
            for ty in range(WALL_H, H, 34):
                off = 0 if ((ty - WALL_H) // 34) % 2 == 0 else 26
                for tx in range(-off, W, 52):
                    col = lerp(a, b, self.rng.random())
                    self.rect(tx + 1, ty + 1, 50, 32, col + (255,), outline=lerp(a, (0, 0, 0), 0.4) + (255,), ow=1)
            for _ in range(160):       # moss
                x, y = self.rng.uniform(0, W), self.rng.uniform(WALL_H, H)
                self.ellipse(x, y, self.rng.uniform(2, 7), self.rng.uniform(1.5, 4), (86, 130, 64, 255))
        elif st == "planks":
            for ty in range(WALL_H, H, 18):
                col = lerp(a, b, self.rng.random())
                self.rect(0, ty, W, 18, col + (255,))
                self.line(0, ty, W, ty, lerp(a, (0, 0, 0), 0.45) + (255,), 1.2)
                x = self.rng.uniform(-60, 0)
                while x < W:
                    x += self.rng.uniform(70, 150)
                    self.line(x, ty, x, ty + 18, lerp(a, (0, 0, 0), 0.4) + (255,), 1)
                    self.ellipse(x - 5, ty + 9, 1.2, 1.2, (60, 50, 40, 255))
        elif st == "metal":
            for ty in range(WALL_H, H, 40):
                for tx in range(0, W, 60):
                    col = lerp(a, b, self.rng.random())
                    self.rect(tx + 1, ty + 1, 58, 38, col + (255,), outline=lerp(a, (0, 0, 0), 0.45) + (255,), ow=1)
                    for (bx, by) in ((tx + 5, ty + 5), (tx + 54, ty + 5), (tx + 5, ty + 34), (tx + 54, ty + 34)):
                        self.ellipse(bx, by, 1.4, 1.4, lerp(b, (255, 255, 255), 0.3) + (255,))
        elif st == "darkstone":
            for ty in range(WALL_H, H, 30):
                off = 0 if ((ty - WALL_H) // 30) % 2 == 0 else 22
                for tx in range(-off, W, 44):
                    col = lerp(a, b, self.rng.random())
                    self.rect(tx + 1, ty + 1, 42, 28, col + (255,), outline=lerp(a, (0, 0, 0), 0.5) + (255,), ow=1)
            for _ in range(10):        # glowing cracks
                x, y = self.rng.uniform(40, W - 40), self.rng.uniform(WALL_H + 20, H - 20)
                for _ in range(4):
                    nx, ny = x + self.rng.uniform(-22, 22), y + self.rng.uniform(-12, 12)
                    self.line(x, y, nx, ny, (40, 16, 12, 255), 2.4)
                    self.line(x, y, nx, ny, (255, 120, 40, 255), 0.9)
                    x, y = nx, ny
        else:
            ThemePainter.floor(self, a, b)

    # ---------------------------------------------------------- walls
    def wall(self, a, b):
        st = self.style
        if st in ("grass", "stone"):         # jungle wall: temple stones swallowed by foliage
            self.rect(0, 0, W, WALL_H, a + (255,))
            for row, y in enumerate(range(0, WALL_H - 10, 22)):
                off = 0 if row % 2 == 0 else 30
                for x in range(-off, W, 60):
                    self.rect(x + 1, y + 1, 58, 20, lerp(a, b, self.rng.random()) + (255,), outline=lerp(a, (0, 0, 0), 0.4) + (255,), ow=1)
            for _ in range(46):
                x, y = self.rng.uniform(-20, W + 20), self.rng.uniform(-10, WALL_H - 6)
                self.ellipse(x, y, self.rng.uniform(16, 34), self.rng.uniform(10, 20), lerp((34, 84, 40), (70, 140, 60), self.rng.random()) + (255,), outline=(16, 40, 20, 255), ow=1)
            for _ in range(16):
                x = self.rng.uniform(0, W)
                self.line(x, 0, x + self.rng.uniform(-6, 6), self.rng.uniform(40, WALL_H + 6), (40, 100, 40, 255), 2)
        elif st == "planks" and self.harbor:   # harbour wall + sea view over the rail
            self.rect(0, 0, W, 60, (40, 70, 100, 255))
            for k in range(8):
                y = 8 + k * 7
                pts = [(x, y + math.sin(x * 0.05 + k) * 2) for x in range(0, W + 8, 8)]
                self.d.line([(sc(px), sc(py)) for px, py in pts], fill=(110, 160, 200, 255), width=sc(1.2))
            self.rect(0, 60, W, WALL_H - 60, (96, 70, 46, 255))
            for x in range(0, W, 32):
                self.rect(x, 60, 6, WALL_H - 60, (70, 50, 34, 255))
            self.rect(0, 56, W, 8, (130, 96, 60, 255), outline=OUT, ow=1)
            for x in (80, 320, 560):
                self.glow(x, 82, 16, 12, (255, 200, 120), 110, 4)
                self.ellipse(x, 82, 5, 7, (255, 220, 140, 255), outline=OUT, ow=1)
        elif st == "planks":                   # ship's bulwark
            self.rect(0, 0, W, WALL_H, (30, 50, 72, 255))
            self.rect(0, 70, W, WALL_H - 70, (110, 78, 50, 255))
            for x in range(0, W, 40):
                self.rect(x, 70, 8, WALL_H - 70, (80, 56, 36, 255))
            self.rect(0, 64, W, 10, (150, 110, 66, 255), outline=OUT, ow=1)
            for x in range(60, W, 140):       # rigging
                self.line(x, 0, x + 40, 64, (60, 46, 34, 255), 2)
                self.line(x + 80, 0, x + 40, 64, (60, 46, 34, 255), 2)
        elif st == "metal":                    # submarine hull with portholes and pipes
            self.rect(0, 0, W, WALL_H, a + (255,))
            for y in (14, 30):
                self.rect(0, y, W, 8, (90, 100, 110, 255), outline=OUT, ow=1)
            for x in range(60, W, 130):
                self.ellipse(x, 70, 18, 18, (150, 120, 60, 255), outline=OUT, ow=1.5)
                self.ellipse(x, 70, 12, 12, (30, 70, 100, 255))
                self.d.arc([sc(x - 12), sc(58), sc(x + 12), sc(82)], 200, 320, fill=(150, 210, 240, 255), width=sc(2))
            for x in range(0, W, 26):
                self.ellipse(x, 104, 1.6, 1.6, (150, 160, 170, 255))
        elif st == "darkstone":                # dragon castle wall, banners and torches
            self.rect(0, 0, W, WALL_H, a + (255,))
            for row, y in enumerate(range(0, WALL_H - 10, 18)):
                off = 0 if row % 2 == 0 else 22
                for x in range(-off, W, 44):
                    self.rect(x + 1, y + 1, 42, 16, lerp(a, b, self.rng.random()) + (255,), outline=lerp(a, (0, 0, 0), 0.5) + (255,), ow=1)
            for x in (100, 300, 500):
                self.rect(x, 8, 40, 76, (130, 26, 26, 255), outline=OUT)
                self.d.polygon([(sc(x), sc(84)), (sc(x + 20), sc(70)), (sc(x + 40), sc(84))], fill=(130, 26, 26, 255), outline=OUT)
                self.ellipse(x + 20, 36, 9, 9, (230, 170, 60, 255), outline=OUT, ow=1)
            for x in (40, 200, 400, 600):
                self.glow(x, 50, 18, 14, (255, 140, 60), 130, 4)
                self.ellipse(x, 50, 4, 7, (255, 200, 90, 255))
        else:
            ThemePainter.wall(self, a, b)
        # base shadow so the floor tucks under the wall (as in Painter.wall)
        self.rect(0, WALL_H - 8, W, 8, lerp(a, (0, 0, 0), 0.35) + (255,))
        for i in range(12):
            alpha = int(110 * (1 - i / 12.0))
            layer = Image.new("RGBA", self.img.size, (0, 0, 0, 0))
            ImageDraw.Draw(layer).rectangle([0, sc(WALL_H + i), sc(W), sc(WALL_H + i + 1)], fill=(0, 0, 0, alpha))
            self.img.alpha_composite(layer)
        self.d = ImageDraw.Draw(self.img)

    # ---------------------------------------------------------- props
    def tree(self, x, y, r=30, solid=True):
        self.shadow(x - r, y + 6, r * 2, r * 0.8, alpha=80)
        self.ellipse(x, y + 4, 7, 5, (70, 50, 32, 255), outline=OUT, ow=1.2)
        self.rect(x - 5, y - 14, 10, 18, (96, 70, 44, 255), outline=OUT, ow=1.2)
        for k in range(5):
            a = k * 2 * math.pi / 5 + self.rng.uniform(0, 0.6)
            self.ellipse(x + math.cos(a) * r * 0.45, y - 22 + math.sin(a) * r * 0.3, r * 0.6, r * 0.45,
                         lerp((40, 100, 46), (70, 150, 60), self.rng.random()) + (255,), outline=OUT, ow=1.2)
        self.ellipse(x, y - 24, r * 0.55, r * 0.4, (90, 170, 70, 255))
        if solid:
            self.obstacles.append([x - 9, y - 10, 18, 16])

    def fern(self, x, y):
        for k in range(7):
            a = -math.pi / 2 + (k - 3) * 0.4
            self.line(x, y, x + math.cos(a) * 14, y + math.sin(a) * 9, (60, 140, 60, 255), 2.4)

    def ruin(self, x, y, w, h, solid=True, carved=True):
        top = h * 0.4
        self.shadow(x - 2, y + h - 8, w + 8, 14)
        self.rect(x, y + top, w, h - top, (96, 104, 90, 255), outline=OUT)
        self.rect(x, y, w, top, (140, 150, 130, 255), outline=OUT)
        if carved:
            self.ellipse(x + w / 2, y + top + (h - top) / 2, 6, 5, (70, 78, 66, 255))
        for _ in range(3):
            self.ellipse(x + self.rng.uniform(4, w - 4), y + self.rng.uniform(2, top - 2), 4, 2.5, (86, 150, 64, 255))
        if solid:
            self.obstacles.append([x, y + top * 0.3, w, h - top * 0.3])

    def quicksand(self, x, y, rx, ry):
        self.ellipse(x, y, rx + 3, ry + 3, (100, 80, 50, 255))
        self.ellipse(x, y, rx, ry, (176, 146, 92, 255))
        for k in range(4):
            self.d.ellipse([sc(x - rx * (0.8 - k * 0.18)), sc(y - ry * (0.8 - k * 0.18)), sc(x + rx * (0.8 - k * 0.18)), sc(y + ry * (0.8 - k * 0.18))],
                           outline=(150, 120, 74, 255), width=sc(1.2))
        self.slow_zones.append([x, y, rx, ry])

    def water_strip(self, x0, x1):
        self.rect(x0, WALL_H, x1 - x0, H - WALL_H, (30, 70, 100, 255))
        for k in range(26):
            yy = WALL_H + 6 + k * 14
            pts = [(xx, yy + math.sin(xx * 0.2 + k) * 2) for xx in range(int(x0), int(x1) + 4, 4)]
            self.d.line([(sc(px), sc(py)) for px, py in pts], fill=(90, 150, 190, 255), width=sc(1.2))
        edge = x1 if x0 == 0 else x0
        self.rect(edge - 4, WALL_H, 8, H - WALL_H, (140, 104, 64, 255), outline=OUT, ow=1)   # deck edge beam
        self.obstacles.append([x0, WALL_H, x1 - x0, H - WALL_H])
        self.sea_lanes.append([x0, x1])

    def post(self, x, y):
        self.shadow(x - 8, y + 6, 18, 8)
        self.ellipse(x, y, 7, 6, (110, 80, 50, 255), outline=OUT, ow=1.2)
        self.ellipse(x, y - 1, 4, 3, (150, 112, 70, 255))
        self.obstacles.append([x - 7, y - 6, 14, 12])

    def rope(self, x, y):
        for rr in (9, 6, 3):
            self.d.ellipse([sc(x - rr), sc(y - rr * 0.7), sc(x + rr), sc(y + rr * 0.7)], outline=(190, 160, 110, 255), width=sc(2))

    def mast(self, x, y):
        self.shadow(x - 18, y + 8, 40, 14)
        self.ellipse(x, y, 14, 11, (110, 80, 50, 255), outline=OUT, ow=1.5)
        self.ellipse(x, y - 2, 9, 7, (150, 110, 70, 255))
        self.line(x - 60, y - 20, x + 60, y - 20, (90, 66, 44, 255), 3)
        self.obstacles.append([x - 13, y - 10, 26, 20])

    def cannon(self, x, y, facing):
        self.shadow(x - 14, y + 6, 32, 10)
        self.rect(x - 12, y - 6, 24, 14, (90, 66, 44, 255), outline=OUT, ow=1)
        self.line(x, y, x + facing * 20, y - 2, (40, 42, 48, 255), 7)
        self.ellipse(x - 8, y + 8, 4, 4, (60, 46, 34, 255), outline=OUT, ow=1)
        self.ellipse(x + 8, y + 8, 4, 4, (60, 46, 34, 255), outline=OUT, ow=1)
        self.obstacles.append([x - 12, y - 6, 24, 14])

    def torpedo_rack(self, x, y, w=90):
        self.shadow(x - 2, y + 22, w + 6, 10)
        self.rect(x, y, w, 26, (70, 78, 88, 255), outline=OUT)
        for k in range(3):
            self.rect(x + 6, y + 4 + k * 7, w - 20, 5, (150, 156, 160, 255))
            self.ellipse(x + w - 12, y + 6.5 + k * 7, 4, 2.5, (220, 70, 50, 255))
        self.obstacles.append([x, y + 4, w, 22])

    def console(self, x, y):
        self.shadow(x - 2, y + 24, 46, 10)
        self.rect(x, y, 42, 28, (60, 66, 76, 255), outline=OUT)
        self.rect(x + 4, y + 4, 34, 10, (40, 120, 110, 255))
        for k in range(4):
            self.ellipse(x + 8 + k * 9, y + 20, 2, 2, [(255, 80, 60), (255, 220, 80), (80, 255, 140), (80, 160, 255)][k] + (255,))
        self.obstacles.append([x, y + 6, 42, 22])

    def puddle(self, x, y, rx, ry):
        self.ellipse(x, y, rx, ry, (50, 90, 120, 150))
        self.d.arc([sc(x - rx * 0.6), sc(y - ry * 0.6), sc(x + rx * 0.4), sc(y + ry * 0.3)], 200, 300, fill=(170, 210, 240, 255), width=sc(1))

    def cliff(self, x0, x1):
        self.rect(x0, WALL_H, x1 - x0, H - WALL_H, (14, 10, 16, 255))
        for _ in range(16):
            cx, cy = self.rng.uniform(x0, x1), self.rng.uniform(WALL_H, H)
            self.ellipse(cx, cy, self.rng.uniform(14, 30), self.rng.uniform(6, 12), (90, 70, 80, 120))
        edge = x1 if x0 == 0 else x0
        for y in range(WALL_H, H, 12):
            self.ellipse(edge + self.rng.uniform(-3, 3), y + 6, 7, 7, (70, 58, 62, 255), outline=OUT, ow=1)
        self.obstacles.append([x0, WALL_H, x1 - x0, H - WALL_H])

    def brazier(self, x, y):
        self.glow(x, y - 8, 20, 14, (255, 140, 50), 120, 5)
        self.shadow(x - 10, y + 4, 22, 8)
        self.rect(x - 8, y - 6, 16, 12, (60, 50, 50, 255), outline=OUT, ow=1)
        self.ellipse(x, y - 8, 7, 4, (255, 150, 50, 255))
        self.ellipse(x, y - 10, 4, 2.5, (255, 230, 140, 255))
        self.obstacles.append([x - 8, y - 6, 16, 12])

    def bones(self, x, y, big=False):
        k = 1.6 if big else 1.0
        for i in range(5):
            yy = y + i * 6 * k
            self.d.arc([sc(x - 18 * k), sc(yy - 6 * k), sc(x + 18 * k), sc(yy + 10 * k)], 200, 340, fill=(220, 210, 190, 255), width=sc(2.4 * k))
        self.line(x, y - 4 * k, x, y + 30 * k, (220, 210, 190, 255), 2.6 * k)
        if big:
            self.obstacles.append([x - 18 * k, y, 36 * k, 30 * k])

    def statue(self, x, y):
        self.shadow(x - 16, y + 18, 34, 10)
        self.rect(x - 14, y + 4, 28, 18, (70, 64, 70, 255), outline=OUT)
        self.ellipse(x, y - 6, 11, 13, (96, 90, 98, 255), outline=OUT, ow=1.2)
        self.d.polygon([(sc(x - 10), sc(y - 14)), (sc(x - 22), sc(y - 30)), (sc(x - 4), sc(y - 18))], fill=(96, 90, 98, 255), outline=OUT)
        self.d.polygon([(sc(x + 10), sc(y - 14)), (sc(x + 22), sc(y - 30)), (sc(x + 4), sc(y - 18))], fill=(96, 90, 98, 255), outline=OUT)
        self.obstacles.append([x - 14, y - 4, 28, 26])

    def data(self, **kw):
        d = dict(obstacles=self.obstacles, playerStart=[320, 436], spawns=[], itemSpots=[])
        if self.slow_zones:
            d["slowZones"] = [[round(v) for v in z] for z in self.slow_zones]
        if self.sea_lanes:
            d["seaLanes"] = self.sea_lanes
        d.update(kw)
        return d


# ---------------------------------------------------------------- Level 6
JUNGLE = ((60, 110, 54), (84, 140, 66), (60, 74, 56), (80, 96, 72))
TEMPLE = ((104, 112, 96), (120, 128, 110), (60, 74, 56), (80, 96, 72))


def jungle_clearing(out):
    p = ActPainter(601, "grass", *JUNGLE)
    for x, y in ((60, 180), (590, 190), (140, 400), (510, 410), (40, 300), (610, 330)):
        p.tree(x, y, 28)
    p.ruin(250, 150, 60, 48)
    p.ruin(400, 170, 52, 44)
    p.ruin(90, 250, 46, 40)
    p.ruin(500, 270, 46, 40)
    for x, y in ((200, 210), (440, 330), (300, 370), (560, 240), (120, 340)):
        p.fern(x, y)
    for k in range(7):                 # stone path up the middle
        p.ellipse(320 + p.rng.uniform(-8, 8), 440 - k * 40, 14, 8, (150, 150, 136, 255), outline=OUT, ow=1)
    p.finish(out + "/arena_jungle_clearing.png")
    return p.data(id="jungle_clearing", img="arena_jungle_clearing.png",
                  itemSpots=spots((190, 290), (320, 250), (460, 300), (130, 200), (520, 200)))


def jungle_ruins(out):
    p = ActPainter(602, "stone", *TEMPLE)
    p.quicksand(170, 300, 54, 30)
    p.quicksand(470, 230, 50, 28)
    p.quicksand(400, 400, 44, 24)
    for x, y in ((80, 190), (560, 330), (250, 200), (330, 330)):
        p.ruin(x, y, 54, 46)
    p.tree(40, 420, 26)
    p.tree(600, 160, 26)
    p.tpillar(110, 360, 40, (150, 156, 136), (110, 118, 98))
    p.tpillar(520, 150, 40, (150, 156, 136), (110, 118, 98))
    for x, y in ((210, 420), (300, 160), (590, 420), (60, 300)):
        p.fern(x, y)
    p.finish(out + "/arena_jungle_ruins.png")
    return p.data(id="jungle_ruins", img="arena_jungle_ruins.png",
                  keySpots=spots((60, 150), (585, 250), (330, 260), (200, 420), (560, 440), (420, 160), (120, 270)),
                  spawns=spots((60, 150), (580, 150), (320, 146), (40, 330), (600, 330), (120, 440), (520, 440), (200, 150), (440, 150)))


def golem_temple(out):
    p = ActPainter(603, "stone", (110, 116, 100), (126, 132, 114), (60, 74, 56), (80, 96, 72))
    p.rune_circle(320, 300, (120, 255, 220))
    p.glow(320, 300, 180, 120, (110, 255, 220), 50, 12)
    for x, y in ((140, 200), (456, 200), (140, 360), (456, 360)):
        p.tpillar(x, y, 44, (150, 156, 136), (110, 118, 98))
    for x, y in ((40, 160), (600, 160), (40, 440), (600, 440)):
        p.tree(x, y, 22)
    p.finish(out + "/arena_golem_temple.png")
    return p.data(id="golem_temple", img="arena_golem_temple.png", spawns=[[320, 200]], bossSpawn=[320, 220])


# ---------------------------------------------------------------- Level 7
PLANK = ((140, 104, 66), (160, 120, 78), (70, 60, 56), (90, 80, 70))
STEEL = ((86, 96, 106), (100, 110, 120), (60, 70, 80), (76, 86, 96))


def fleet_dock(out):
    p = ActPainter(701, "planks", *PLANK, harbor=True)
    p.water_strip(0, 66)
    p.water_strip(574, 640)
    for y in (170, 270, 370, 450):
        p.post(84, y)
        p.post(556, y)
    p.crate(140, 160, 56, 46, 0)
    p.crate(440, 200, 56, 46, 1)
    p.crate(400, 360, 56, 46, 2)
    p.barrel(220, 340)
    p.barrel(250, 340, col=(80, 100, 120))
    for x, y in ((300, 200), (500, 300), (170, 420)):
        p.rope(x, y)
    p.finish(out + "/arena_fleet_dock.png")
    return p.data(id="fleet_dock", img="arena_fleet_dock.png",
                  itemSpots=spots((180, 290), (320, 250), (460, 300), (300, 160), (480, 420)))


def sub_hold(out):
    p = ActPainter(702, "metal", *STEEL)
    p.torpedo_rack(70, 180)
    p.torpedo_rack(480, 330)
    p.console(260, 170)
    p.console(340, 170)
    p.console(120, 360)
    p.block(470, 180, 56, 46)
    for x, y in ((220, 300, ), (420, 420), (560, 240), (90, 280)):
        p.puddle(x, y, 26, 12)
    p.pipes(118, col=(80, 96, 100), n=1)
    p.finish(out + "/arena_sub_hold.png")
    return p.data(id="sub_hold", img="arena_sub_hold.png",
                  keySpots=spots((60, 150), (585, 260), (330, 260), (200, 430), (560, 440), (430, 150), (60, 430)),
                  spawns=spots((60, 150), (580, 150), (320, 146), (40, 330), (600, 330), (120, 440), (520, 440), (200, 150), (440, 150)))


def flagship_deck(out):
    p = ActPainter(703, "planks", (150, 112, 72), (168, 128, 84), (70, 60, 56), (90, 80, 70))
    p.water_strip(0, 58)
    p.water_strip(582, 640)
    p.mast(320, 230)
    p.mast(320, 390)
    for y in (170, 300, 430):
        p.cannon(82, y, -1)
        p.cannon(558, y, 1)
    p.rect(250, 300, 34, 26, (90, 66, 44, 255), outline=OUT)   # hatch (not solid)
    for x, y in ((200, 160), (440, 450)):
        p.rope(x, y)
    p.finish(out + "/arena_flagship_deck.png")
    return p.data(id="flagship_deck", img="arena_flagship_deck.png", spawns=[[100, 240], [540, 240], [100, 400], [540, 400]], bossSpawn=[620, 300])


# ---------------------------------------------------------------- Level 8
SPIRE = ((58, 48, 54), (72, 60, 66), (40, 30, 36), (54, 42, 48))


def spire_bridge(out):
    p = ActPainter(801, "darkstone", *SPIRE)
    p.cliff(0, 60)
    p.cliff(580, 640)
    for x, y in ((100, 170), (540, 170), (100, 440), (540, 440)):
        p.brazier(x, y)
    p.statue(200, 200)
    p.statue(440, 200)
    p.ruin(300, 340, 44, 38, carved=False)
    p.finish(out + "/arena_spire_bridge.png")
    return p.data(id="spire_bridge", img="arena_spire_bridge.png",
                  itemSpots=spots((180, 300), (320, 250), (460, 300), (320, 180), (180, 400)))


def spire_ruins(out):
    p = ActPainter(802, "darkstone", (66, 54, 60), (80, 66, 72), (40, 30, 36), (54, 42, 48))
    for x, y in ((120, 190), (470, 190), (120, 350), (470, 350)):
        p.tpillar(x, y, 40, (110, 100, 106), (80, 72, 78))
    p.bones(320, 180, big=True)
    p.rocks(250, 380, 60, 40, base=(80, 70, 76))
    p.rocks(560, 260, 50, 36, base=(80, 70, 76))
    for x, y in ((60, 150), (590, 150)):
        p.brazier(x, y)
    p.finish(out + "/arena_spire_ruins.png")
    return p.data(id="spire_ruins", img="arena_spire_ruins.png",
                  keySpots=spots((60, 260), (585, 360), (330, 300), (200, 430), (560, 440), (430, 150), (60, 430)),
                  spawns=spots((60, 150), (580, 150), (320, 146), (40, 330), (600, 330), (120, 440), (520, 440), (200, 150), (440, 150)))


def dragon_roost(out):
    p = ActPainter(803, "darkstone", (70, 50, 50), (86, 60, 58), (40, 30, 36), (54, 42, 48))
    p.glow(320, 300, 230, 150, (255, 110, 50), 50, 14)
    p.cracks_glow(320, 300, 14, (255, 120, 40), 30, 210)
    for a in range(0, 360, 30):            # nest rim of rocks
        x = 320 + math.cos(math.radians(a)) * 285
        y = 300 + math.sin(math.radians(a)) * 175
        if WALL_H + 10 < y < H - 8 and 10 < x < W - 10:
            p.ellipse(x, y, 14, 9, (70, 60, 64, 255), outline=OUT, ow=1.2)
    p.bones(140, 380)
    p.bones(500, 200)
    p.brazier(60, 160)
    p.brazier(580, 160)
    p.finish(out + "/arena_dragon_roost.png")
    return p.data(id="dragon_roost", img="arena_dragon_roost.png", spawns=[[320, 200]], bossSpawn=[320, 210])


ALL = (jungle_clearing, jungle_ruins, golem_temple, fleet_dock, sub_hold, flagship_deck, spire_bridge, spire_ruins, dragon_roost)
