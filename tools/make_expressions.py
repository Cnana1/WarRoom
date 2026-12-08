#!/usr/bin/env python3
"""
War Room - Step 30: cutscene expression portraits (busts), detailed style.

Every speaker has their OWN face: head shape, skin tone, eyes, brows, nose,
hair, facial hair, scars / freckles / paint, headgear and collar details.
Four expressions each - calm, angry, hurt, happy - drive the lids, irises,
brows, mouth (teeth, tongue), creases, sweat, blush and injuries.
Shapes are painted with a top-left key light (3-tone volume), soft
occlusion, an outline and a warm rim light.

  python3 tools/make_expressions.py [ids...]  -> assets/sprites/portraits/<id>_<expr>.png  (320 px)
                                                 tools/_portraits_preview.png
"""
import math
import os
import random
import sys

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

SS = 3
W = 400
OUT_PX = 320
EXPRS = ("calm", "angry", "hurt", "happy")
INK = (24, 20, 22)


# ----------------------------------------------------------------------
# colour helpers
# ----------------------------------------------------------------------
def sh(c, k):
    c = tuple(int(v) for v in c[:3])
    return tuple(max(0, int(v * (1 + k)))) if False else (tuple(int(v * (1 + k)) for v in c) if k < 0 else tuple(int(v + (255 - v) * k) for v in c))


def mix(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


# ----------------------------------------------------------------------
# canvas with painted shapes
# ----------------------------------------------------------------------
class Canvas:
    def __init__(self):
        self.N = W * SS
        self.img = Image.new("RGBA", (self.N, self.N), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.img)
        yy, xx = np.mgrid[0:self.N, 0:self.N].astype(np.float32)
        self.xx, self.yy = xx / SS, yy / SS

    # masks ------------------------------------------------------------
    def m_new(self):
        return Image.new("L", (self.N, self.N), 0)

    def m_poly(self, pts, m=None):
        m = m or self.m_new()
        ImageDraw.Draw(m).polygon([(x * SS, y * SS) for x, y in pts], fill=255)
        return m

    def m_ell(self, cx, cy, rx, ry, m=None):
        m = m or self.m_new()
        ImageDraw.Draw(m).ellipse([(cx - rx) * SS, (cy - ry) * SS, (cx + rx) * SS, (cy + ry) * SS], fill=255)
        return m

    def m_line(self, pts, w, m=None):
        m = m or self.m_new()
        ImageDraw.Draw(m).line([(x * SS, y * SS) for x, y in pts], fill=255, width=max(1, int(w * SS)), joint="curve")
        return m

    # painting ----------------------------------------------------------
    def paint(self, m, base, hi=0.28, lo=-0.42, light=(-0.6, -0.8), clip=None, outline=2.2, spec=0.0):
        """fill mask m with base colour lit from `light` (3-tone volume)"""
        if clip is not None:
            m = ImageChops.multiply(m, clip)
        bb = m.getbbox()
        if not bb:
            return m
        x0, y0, x1, y1 = [v / SS for v in bb]
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        rx, ry = max(1, (x1 - x0) / 2), max(1, (y1 - y0) / 2)
        lx, ly = light
        t = ((self.xx - cx) / rx * lx + (self.yy - cy) / ry * ly) / 1.4      # -1 shadow .. +1 lit
        t = np.clip(t, -1, 1)
        b = np.array(base[:3], np.float32)
        lit = b + (255 - b) * hi
        dark = b * (1 + lo)
        col = np.where(t[..., None] > 0, b + (lit - b) * t[..., None] ** 1.3, b + (dark - b) * (-t[..., None]) ** 1.1)
        if spec > 0:
            g = np.exp(-(((self.xx - (cx + lx * rx * 0.45)) / (rx * 0.35)) ** 2 + ((self.yy - (cy + ly * ry * 0.45)) / (ry * 0.3)) ** 2))
            col = col + (255 - col) * (g[..., None] * spec)
        layer = Image.fromarray(np.clip(col, 0, 255).astype(np.uint8), "RGB").convert("RGBA")
        if outline:
            ring = ImageChops.subtract(m.filter(ImageFilter.MaxFilter(int(outline * SS) | 1)), m)
            if clip is not None:
                ring = ImageChops.multiply(ring, clip)
            self.img.paste(Image.new("RGBA", self.img.size, INK + (255,)), (0, 0), ring)
        self.img.paste(layer, (0, 0), m)
        return m

    def flat(self, m, col, alpha=255, blur=0, clip=None):
        if blur:
            m = m.filter(ImageFilter.GaussianBlur(blur * SS))
        if clip is not None:
            m = ImageChops.multiply(m, clip)
        if alpha < 255:
            m = m.point(lambda v: v * alpha // 255)
        self.img.paste(Image.new("RGBA", self.img.size, tuple(col[:3]) + (255,)), (0, 0), m)

    def stroke(self, pts, w, col, alpha=255, clip=None, blur=0):
        self.flat(self.m_line(pts, w), col, alpha, blur, clip)

    def dot(self, x, y, r, col, alpha=255, clip=None):
        self.flat(self.m_ell(x, y, r, r), col, alpha, 0, clip)


def arc(cx, cy, rx, ry, a0, a1, n=24):
    return [(cx + rx * math.cos(a0 + (a1 - a0) * i / n), cy + ry * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


def chaikin(pts, it=3, closed=True):
    for _ in range(it):
        out = []
        n = len(pts)
        rng = range(n) if closed else range(n - 1)
        for i in rng:
            a, b = pts[i], pts[(i + 1) % n]
            out += [(a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25), (a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75)]
        if not closed:
            out = [pts[0]] + out + [pts[-1]]
        pts = out
    return pts


def curve(p0, p1, bulge, n=16):
    """quadratic curve from p0 to p1, control point pushed by `bulge` (up = negative)"""
    mx, my = (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2 + bulge
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * mx + t * t * p1[0],
             (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * my + t * t * p1[1]) for t in [i / n for i in range(n + 1)]]


# ----------------------------------------------------------------------
# the cast
# ----------------------------------------------------------------------
CAST = {
    "soldier": dict(skin=(226, 182, 142), eye=(84, 112, 140), hair=(92, 66, 44), brow=5.5, hw=66, jw=60, cw=30, chin=6, nose="straight",
                    hairstyle="sides_short", facial="stubble", marks=["scar_chin"], fem=False, age=1, smirk=0.0,
                    head="helmet", helm=(98, 116, 100), outfit="fatigues", cloth=(78, 118, 84), strap=(96, 72, 44), acc=["dogtags"]),
    "ranger": dict(skin=(200, 150, 112), eye=(76, 128, 70), hair=(150, 72, 40), brow=4.2, hw=60, jw=50, cw=22, chin=4, nose="small",
                   hairstyle="braid", facial=None, marks=["warpaint", "freckles"], fem=True, age=0, smirk=0.25,
                   head="hood", helm=(120, 96, 62), outfit="leather", cloth=(126, 98, 62), strap=(80, 58, 36), acc=["feather_pin"]),
    "phantom": dict(skin=(206, 188, 184), eye=(60, 210, 240), hair=(30, 26, 36), brow=4.5, hw=62, jw=54, cw=24, chin=6, nose="straight",
                    hairstyle=None, facial=None, marks=["scar_brow"], fem=False, age=1, smirk=0.0, glow=(90, 230, 255),
                    head="mask", helm=(52, 46, 74), outfit="shadow", cloth=(58, 52, 84), strap=(36, 32, 52), acc=[]),
    "crimson": dict(skin=(152, 104, 78), eye=(86, 56, 36), hair=(34, 24, 20), brow=7.5, hw=72, jw=70, cw=38, chin=8, nose="broad",
                    hairstyle=None, facial="short_beard", marks=["scar_nose"], fem=False, age=1, smirk=-0.2,
                    head="horns", helm=(150, 150, 164), outfit="armor_red", cloth=(170, 52, 56), strap=(70, 60, 60), acc=["rivets"]),
    "arctic": dict(skin=(234, 200, 182), eye=(120, 140, 160), hair=(226, 230, 236), brow=7.0, hw=68, jw=62, cw=32, chin=5, nose="long",
                   hairstyle=None, facial="beard_full", marks=["cold_cheeks", "frost"], fem=False, age=2, smirk=0.1,
                   head="furhood", helm=(240, 244, 250), outfit="parka", cloth=(128, 160, 204), strap=(70, 90, 130), acc=["scarf_low"]),
    "engineer": dict(skin=(236, 194, 156), eye=(120, 100, 50), hair=(206, 112, 52), brow=4.8, hw=64, jw=56, cw=30, chin=2, nose="button",
                     hairstyle="tuft", facial=None, marks=["freckles", "smudge"], fem=False, age=0, smirk=0.35,
                     head="hardhat", helm=(236, 192, 40), outfit="hivis", cloth=(232, 142, 40), strap=(120, 80, 30), acc=["goggles_neck"], gap=True),
    "corsair": dict(skin=(188, 138, 100), eye=(70, 60, 50), hair=(40, 30, 28), brow=6.5, hw=66, jw=60, cw=30, chin=6, nose="hooked",
                    hairstyle="long", facial="beard_braid", marks=["scar_cheek"], fem=False, age=1, smirk=0.4,
                    head="tricorn", helm=(40, 34, 42), outfit="coat", cloth=(160, 36, 44), strap=(226, 186, 80), acc=["earring"], goldtooth=True),
    "dragoon": dict(skin=(206, 160, 122), eye=(220, 150, 50), hair=(26, 22, 24), brow=4.6, hw=60, jw=50, cw=22, chin=7, nose="straight",
                    hairstyle="ponytail", facial=None, marks=["ember_mark"], fem=True, age=0, smirk=0.15, glow=(255, 150, 60),
                    head="dragonhelm", helm=(176, 128, 74), outfit="scale", cloth=(150, 54, 46), strap=(196, 150, 80), acc=[]),
    # neutral characters (intermissions)
    "mags": dict(skin=(196, 150, 114), eye=(90, 110, 130), hair=(222, 222, 216), brow=4.0, hw=62, jw=54, cw=26, chin=4, nose="long",
                 hairstyle="sides_white", facial=None, marks=["wrinkles"], fem=True, age=3, smirk=0.45,
                 head="bandana", helm=(168, 58, 44), outfit="scav", cloth=(110, 100, 84), strap=(70, 56, 40), acc=["earrings", "goggles_head"], gap=True),
    "wren": dict(skin=(238, 204, 176), eye=(70, 120, 76), hair=(120, 74, 44), brow=3.6, hw=58, jw=48, cw=22, chin=3, nose="small",
                 hairstyle="bun", facial=None, marks=["freckles", "plaster"], fem=True, age=0, smirk=0.2,
                 head="nurse", helm=(246, 246, 248), outfit="medic", cloth=(150, 170, 178), strap=(170, 44, 44), acc=[]),
    "tobin": dict(skin=(214, 180, 150), eye=(100, 84, 64), hair=(70, 54, 40), brow=4.6, hw=58, jw=52, cw=24, chin=5, nose="long",
                  hairstyle="sides_short", facial="stubble", marks=["dark_circles"], fem=False, age=1, smirk=-0.3,
                  head="cap", helm=(104, 108, 120), outfit="crown_grey", cloth=(92, 96, 108), strap=(46, 46, 52), acc=["torn_badge"]),
    "kestrel": dict(skin=(124, 84, 62), eye=(110, 76, 40), hair=(30, 22, 18), brow=5.0, hw=62, jw=54, cw=26, chin=5, nose="broad",
                    hairstyle="braids2", facial=None, marks=["cheek_dots"], fem=True, age=1, smirk=0.3,
                    head="furhat", helm=(150, 116, 80), outfit="hide", cloth=(110, 128, 84), strap=(96, 72, 44), acc=["claw_necklace"]),
    # step 61: room characters
    "pell": dict(skin=(210, 170, 140), eye=(96, 96, 84), hair=(72, 60, 50), brow=4.2, hw=58, jw=50, cw=24, chin=4, nose="long",
                 hairstyle="long", facial="stubble", marks=["dark_circles", "smudge", "plaster"], fem=False, age=1, smirk=-0.25,
                 head="hood", helm=(92, 86, 78), outfit="scav", cloth=(96, 88, 76), strap=(60, 52, 44), acc=[]),
    "vey": dict(skin=(180, 130, 98), eye=(60, 100, 140), hair=(40, 30, 26), brow=4.4, hw=60, jw=50, cw=22, chin=6, nose="straight",
                hairstyle="ponytail", facial=None, marks=["scar_brow"], fem=True, age=1, smirk=0.2,
                head="cap", helm=(76, 98, 74), outfit="fatigues", cloth=(72, 104, 74), strap=(90, 70, 44), acc=["dogtags"]),
    "sefa": dict(skin=(150, 108, 82), eye=(120, 96, 60), hair=(232, 232, 226), brow=3.8, hw=60, jw=52, cw=24, chin=3, nose="broad",
                 hairstyle="bun", facial=None, marks=["wrinkles", "cheek_dots"], fem=True, age=3, smirk=0.4,
                 head="hood", helm=(120, 76, 150), outfit="leather", cloth=(112, 72, 132), strap=(200, 170, 90), acc=["earrings"])
}

CX, EY = 200, 192


def lip_col(p):
    return mix(p["skin"], (176, 70, 70), 0.42 if p["fem"] else 0.26)


# ----------------------------------------------------------------------
# body parts
# ----------------------------------------------------------------------
def head_points(p):
    hw, jw, cw = p["hw"], p["jw"], p["cw"]
    chin_y = 296 + p["chin"]
    right = arc(CX, 196, hw + 2, 108, -math.pi / 2, 0, 10)[1:] + [(CX + hw, 222), (CX + jw, 258), (CX + cw, chin_y - 10), (CX + cw * 0.4, chin_y)]
    left = [(2 * CX - x, y) for x, y in reversed(right)]
    return chaikin([(CX, 88)] + right + left[1:], 3)


def draw_torso(c, p, e):
    col = p["cloth"]
    shoulders = [(40, 400), (52, 342), (104, 306), (164, 294), (236, 294), (296, 306), (348, 342), (360, 400)]
    c.paint(c.m_poly(chaikin(shoulders + [(360, 410), (40, 410)], 2)), col, hi=0.22, lo=-0.5)
    o = p["outfit"]
    if o == "fatigues":
        c.paint(c.m_poly([(150, 300), (200, 352), (250, 300), (236, 292), (200, 326), (164, 292)]), sh(col, -0.15))          # open collar
        for sx in (-1, 1):
            c.paint(c.m_poly([(CX + sx * 70, 316), (CX + sx * 140, 340), (CX + sx * 150, 372), (CX + sx * 78, 352)]), sh(col, 0.08))  # pocket flaps
            c.stroke([(CX + sx * 92, 344), (CX + sx * 92, 350)], 2, INK)
    elif o == "leather":
        c.paint(c.m_poly([(120, 300), (200, 360), (280, 300), (300, 330), (200, 390), (100, 330)]), sh(col, -0.1))
        for k in range(6):
            c.stroke([(132 + k * 8, 316 + k * 5), (138 + k * 8, 312 + k * 5)], 1.4, sh(col, 0.35))                      # stitching
        c.paint(c.m_poly(chaikin([(140, 292), (260, 292), (270, 312), (200, 330), (130, 312)], 2)), (96, 110, 70))      # scarf
    elif o == "shadow":
        c.paint(c.m_poly(chaikin([(110, 296), (290, 296), (320, 360), (200, 410), (80, 360)], 2)), sh(col, -0.2))
        c.stroke([(200, 330), (200, 400)], 2, p["glow"], 180)
    elif o == "armor_red":
        for sx in (-1, 1):
            c.paint(c.m_ell(CX + sx * 118, 330, 62, 40), (140, 140, 152), spec=0.4)
            for k in (-22, 0, 22):
                c.dot(CX + sx * 118 + k, 318, 3, (220, 222, 228))
        c.paint(c.m_poly([(150, 296), (250, 296), (262, 340), (200, 360), (138, 340)]), sh(col, -0.05))
        c.stroke([(176, 312), (190, 330)], 2, INK, 140)                                                             # dent
    elif o == "parka":
        c.paint(c.m_poly(chaikin([(96, 300), (304, 300), (330, 350), (200, 380), (70, 350)], 2)), (238, 242, 248), hi=0.3, lo=-0.3)  # fur ruff
        for k in range(18):
            x = 90 + k * 13
            c.stroke([(x, 336 + (k % 3) * 3), (x + 4, 352 + (k % 2) * 4)], 2, (196, 204, 216), 160)
    elif o == "hivis":
        for y in (338, 366):
            c.paint(c.m_poly([(44, y), (356, y), (358, y + 12), (42, y + 12)]), (214, 226, 220), spec=0.3)
        c.paint(c.m_poly([(160, 294), (240, 294), (232, 318), (168, 318)]), (70, 80, 90))
    elif o == "coat":
        for sx in (-1, 1):
            lap = [(CX + sx * 10, 300), (CX + sx * 80, 300), (CX + sx * 120, 400), (CX + sx * 30, 400)]
            c.paint(c.m_poly(lap), sh(col, -0.1))
            c.stroke([(CX + sx * 80, 300), (CX + sx * 120, 400)], 4, p["strap"])
        c.paint(c.m_poly(chaikin([(170, 296), (230, 296), (240, 330), (200, 350), (160, 330)], 2)), (236, 226, 206))     # shirt / cravat
    elif o == "scale":
        for row in range(4):
            for k in range(-6, 7):
                x, y = CX + k * 22 + (row % 2) * 11, 312 + row * 20
                if abs(x - CX) < 150:
                    c.paint(c.m_poly(arc(x, y, 12, 13, 0, math.pi, 8)), mix(p["strap"], col, row / 4), outline=1.2)
    elif o == "scav":
        c.paint(c.m_poly(chaikin([(120, 296), (280, 296), (300, 340), (200, 360), (100, 340)], 2)), (150, 120, 90))
        for k in range(5):
            c.paint(c.m_poly([(110 + k * 40, 330), (140 + k * 40, 330), (136 + k * 40, 352), (114 + k * 40, 352)]), sh((150, 120, 90), -0.2 + k * 0.08), outline=1.4)  # patches
    elif o == "medic":
        c.paint(c.m_poly([(160, 294), (240, 294), (226, 336), (174, 336)]), (236, 238, 240))
        cross = [(192, 340), (208, 340), (208, 352), (220, 352), (220, 366), (208, 366), (208, 378), (192, 378), (192, 366), (180, 366), (180, 352), (192, 352)]
        c.paint(c.m_poly([(x + 70, y) for x, y in cross]), (200, 44, 44), outline=1.2)
    elif o == "crown_grey":
        c.paint(c.m_poly([(150, 290), (250, 290), (254, 330), (146, 330)]), sh(col, -0.1))                                   # high collar
        for sx in (-1, 1):
            c.stroke([(CX + sx * 20, 300), (CX + sx * 44, 300)], 3, (180, 160, 90))
        for k in range(3):
            c.dot(CX, 344 + k * 18, 4, (170, 170, 180))
    elif o == "hide":
        c.paint(c.m_poly(chaikin([(110, 300), (290, 300), (300, 346), (200, 366), (100, 346)], 2)), (150, 116, 80))
        for k in range(12):
            c.stroke([(112 + k * 15, 344), (116 + k * 15, 362)], 2, (110, 84, 56), 180)
    # straps / bandolier
    if o in ("fatigues", "leather", "armor_red", "hivis", "shadow", "scale"):
        c.paint(c.m_line([(130, 304), (300, 410)], 14), p["strap"], outline=1.6)
        for k in range(5):
            u = k / 4.0
            c.paint(c.m_ell(140 + 150 * u, 312 + 92 * u, 5, 7), (214, 186, 100), spec=0.5, outline=1.2)


def draw_accessories(c, p, e):
    a = p["acc"]
    if "dogtags" in a:
        c.stroke(curve((172, 296), (226, 296), 46), 1.6, (190, 194, 200))
        c.paint(c.m_poly([(196, 338), (212, 338), (214, 360), (194, 360)]), (196, 200, 206), spec=0.6, outline=1.2)
    if "feather_pin" in a:
        c.paint(c.m_poly(chaikin([(272, 318), (300, 270), (306, 276), (282, 324)], 2)), (226, 220, 200), outline=1.2)
        c.stroke([(277, 320), (302, 274)], 1.2, (140, 120, 90))
        c.paint(c.m_ell(276, 322, 6, 6), (200, 160, 60), spec=0.5)
    if "goggles_neck" in a:
        for sx in (-1, 1):
            c.paint(c.m_ell(CX + sx * 26, 314, 20, 14), (60, 66, 72), outline=2)
            c.paint(c.m_ell(CX + sx * 24, 312, 12, 8), (130, 190, 210), spec=0.7, outline=0)
        c.stroke([(CX - 6, 314), (CX + 6, 314)], 4, INK)
    if "claw_necklace" in a:
        c.stroke(curve((166, 298), (234, 298), 40), 1.6, (90, 70, 50))
        for k in range(5):
            u = (k + 0.5) / 5
            x = 166 + 68 * u
            y = 298 + 40 * 4 * u * (1 - u) * 0.5 + 2
            c.paint(c.m_poly([(x - 3, y), (x + 3, y), (x, y + 12)]), (238, 230, 210), outline=1)
    if "torn_badge" in a:
        c.paint(c.m_poly([(250, 330), (276, 330), (272, 350), (254, 350)]), (130, 120, 70), outline=1.4)
        c.stroke([(250, 330), (276, 350)], 2, INK)
    if "scarf_low" in a:
        c.paint(c.m_poly(chaikin([(130, 286), (270, 286), (282, 318), (200, 334), (118, 318)], 2)), (70, 96, 150))
        for k in range(4):
            c.stroke([(134, 296 + k * 8), (266, 296 + k * 8)], 1.4, (100, 130, 186), 200)
    if "rivets" in a:
        pass


def draw_back_hair(c, p, e):
    hs, hc = p["hairstyle"], p["hair"]
    if hs == "braid":
        pts = [(CX + 50, 230), (CX + 66, 270), (CX + 74, 320), (CX + 70, 370)]
        for i in range(len(pts) - 1):
            for k in range(3):
                u = k / 3
                x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u
                y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u
                c.paint(c.m_ell(x, y, 11, 10), hc, outline=1.6)
        c.paint(c.m_ell(CX + 70, 378, 7, 6), (90, 140, 70), outline=1.2)
    elif hs == "ponytail":
        c.paint(c.m_poly(chaikin([(CX - 40, 120), (CX - 120, 170), (CX - 130, 280), (CX - 104, 330), (CX - 90, 240), (CX - 30, 150)], 2)), hc, hi=0.35)
    elif hs == "long":
        for sx in (-1, 1):
            c.paint(c.m_poly(chaikin([(CX + sx * 60, 150), (CX + sx * 92, 220), (CX + sx * 96, 300), (CX + sx * 74, 330), (CX + sx * 64, 240)], 2)), hc, hi=0.3)
    elif hs == "bun":
        c.paint(c.m_ell(CX - 6, 96, 36, 26), hc, hi=0.35)
    elif hs == "braids2":
        for sx in (-1, 1):
            for k in range(7):
                c.paint(c.m_ell(CX + sx * 70, 230 + k * 18, 9, 10), hc, outline=1.4)
            c.paint(c.m_ell(CX + sx * 70, 362, 6, 6), (220, 180, 80), spec=0.5)


def draw_face(c, p, e):
    skin = p["skin"]
    face_m = c.m_poly(head_points(p))
    if e == "hurt":
        skin = mix(skin, (220, 220, 210), 0.12)
    # neck with jaw shadow
    neck = c.m_poly([(CX - 34, 300), (CX - 36, 240), (CX + 36, 240), (CX + 34, 300)])
    c.paint(neck, sh(skin, -0.12), hi=0.1, lo=-0.4)
    c.flat(c.m_ell(CX, 288, 46, 20), sh(skin, -0.55), 150, 6, neck)
    # ears
    for sx in (-1, 1):
        em = c.m_ell(CX + sx * (p["hw"] + 2), 206, 13, 23)
        c.paint(em, sh(skin, -0.05))
        c.stroke(arc(CX + sx * (p["hw"] + 3), 206, 6, 13, -1.2, 1.2, 10) if sx > 0 else arc(CX + sx * (p["hw"] + 3), 206, 6, 13, math.pi - 1.2, math.pi + 1.2, 10), 2, sh(skin, -0.45))
    c.paint(face_m, skin, hi=0.24, lo=-0.38, outline=2.6)
    # soft modelling inside the face
    c.flat(c.m_ell(CX + p["hw"] * 0.75, 230, 22, 60), sh(skin, -0.45), 90, 10, face_m)           # shadow side
    for sx in (-1, 1):
        c.flat(c.m_ell(CX + sx * 28, EY + 2, 20, 13), sh(skin, -0.5), 120, 5, face_m)            # eye sockets
        c.flat(c.m_ell(CX + sx * 40, EY + 34, 18, 12), sh(skin, 0.3), 90, 6, face_m)              # cheekbone light
    c.flat(c.m_ell(CX - 10, 140, 34, 18), sh(skin, 0.3), 60, 8, face_m)                          # forehead light
    blush = 0
    if p["fem"]:
        blush = 70
    if e == "happy":
        blush += 40
    if e == "angry":
        c.flat(c.m_ell(CX, 170, 60, 50), (200, 60, 50), 40, 14, face_m)
    if blush:
        for sx in (-1, 1):
            c.flat(c.m_ell(CX + sx * 40, EY + 38, 16, 9), (220, 90, 90), blush, 6, face_m)
    return face_m


def draw_marks(c, p, e, face_m):
    skin = p["skin"]
    m = p["marks"]
    rnd = random.Random(hash(p["hair"]) & 0xffff)
    if "freckles" in m:
        for _ in range(34):
            sx = rnd.choice((-1, 1))
            c.dot(CX + sx * rnd.uniform(14, 52), EY + rnd.uniform(16, 44), rnd.uniform(0.9, 1.7), sh(skin, -0.32), 200, face_m)
    if "warpaint" in m:
        for sx in (-1, 1):
            for k in range(2):
                c.stroke([(CX + sx * 18, EY + 22 + k * 8), (CX + sx * 52, EY + 18 + k * 8)], 3.2, (60, 46, 40), 200, face_m)
    if "scar_chin" in m:
        c.stroke([(CX + 10, 278), (CX + 20, 292)], 2.4, sh(skin, 0.35), 255, face_m)
        c.stroke([(CX + 11, 280), (CX + 21, 294)], 1, sh(skin, -0.35), 200, face_m)
    if "scar_brow" in m:
        c.stroke([(CX + 18, EY - 40), (CX + 36, EY + 18)], 3, sh(skin, 0.45), 255, face_m)
        for k in range(4):
            y = EY - 30 + k * 12
            x = CX + 21 + k * 4.5
            c.stroke([(x - 4, y), (x + 4, y + 1)], 1.2, sh(skin, -0.4), 220, face_m)
    if "scar_nose" in m:
        c.stroke([(CX - 46, EY + 4), (CX + 20, EY + 44)], 3.6, sh(skin, 0.3), 255, face_m)
        c.stroke([(CX - 45, EY + 6), (CX + 21, EY + 46)], 1.2, sh(skin, -0.4), 200, face_m)
    if "scar_cheek" in m:
        c.stroke(curve((CX - 54, EY + 20), (CX - 34, EY + 56), -6), 2.6, sh(skin, 0.32), 255, face_m)
    if "ember_mark" in m:
        flame = chaikin([(CX - 48, EY + 50), (CX - 54, EY + 30), (CX - 46, EY + 14), (CX - 44, EY + 28), (CX - 36, EY + 18), (CX - 34, EY + 40), (CX - 40, EY + 52)], 2)
        c.flat(c.m_poly(flame), p["glow"], 230, 0, face_m)
        c.flat(c.m_poly(flame), p["glow"], 120, 3, face_m)
    if "smudge" in m:
        c.flat(c.m_ell(CX - 42, EY + 46, 16, 8), (60, 50, 46), 120, 3, face_m)
        c.flat(c.m_ell(CX + 30, 148, 12, 5), (60, 50, 46), 90, 2, face_m)
    if "cold_cheeks" in m:
        for sx in (-1, 1):
            c.flat(c.m_ell(CX + sx * 42, EY + 36, 20, 12), (230, 90, 90), 120, 6, face_m)
        c.flat(c.m_ell(CX, EY + 44, 9, 7), (230, 100, 100), 120, 3, face_m)
    if "dark_circles" in m:
        for sx in (-1, 1):
            c.flat(c.m_ell(CX + sx * 28, EY + 14, 16, 6), (110, 80, 110), 100, 3, face_m)
    if "plaster" in m:
        c.paint(c.m_poly([(CX + 34, EY + 30), (CX + 58, EY + 24), (CX + 60, EY + 34), (CX + 36, EY + 40)]), (236, 220, 196), outline=1, clip=face_m)
    if "cheek_dots" in m:
        for sx in (-1, 1):
            for k in range(3):
                c.dot(CX + sx * (40 + k * 7), EY + 40 - k * 3, 2, (236, 220, 190), 230, face_m)
    age = p["age"]
    if age >= 2 or "wrinkles" in m:
        for sx in (-1, 1):
            for k in range(3):
                c.stroke(curve((CX + sx * 44, EY - 2 + k * 6), (CX + sx * 58, EY - 6 + k * 7), 2), 1.2, sh(skin, -0.35), 170, face_m)   # crow's feet
        for k in range(3):
            c.stroke(curve((CX - 30, 142 + k * 9), (CX + 30, 142 + k * 9), -3), 1.3, sh(skin, -0.28), 150, face_m)                     # forehead
        c.stroke(curve((CX - 26, EY + 50), (CX - 34, EY + 82), 0), 1.6, sh(skin, -0.32), 170, face_m)
        c.stroke(curve((CX + 26, EY + 50), (CX + 34, EY + 82), 0), 1.6, sh(skin, -0.32), 170, face_m)


def eye_shape(e, side, p):
    """returns (upper bulge, lower bulge, inner-corner drop, closed?)"""
    up, lo, tilt = -11, 6, 0
    if p.get("narrow"):
        up = -8
    if e == "angry":
        up, lo, tilt = -8, 4, 5          # heavy upper lid slanting to the nose
    elif e == "happy":
        up, lo = -9, -3                   # lower lid pushes up: crescent
    elif e == "hurt":
        if side > 0:
            return (0, 0, 0, True)        # squeezed shut
        up, lo, tilt = -7, 3, -3
    return (up, lo, tilt, False)


def draw_eyes(c, p, e, face_m):
    skin = p["skin"]
    for sx in (-1, 1):
        ex = CX + sx * 28
        up, lo, tilt, closed = eye_shape(e, sx, p)
        inner = (ex - sx * 16, EY + tilt * 0.5)
        outer = (ex + sx * 17, EY - 1 - (2 if p["fem"] else 0))
        if closed:
            c.stroke(curve(inner, outer, 4), 3.2, INK, 255, face_m)
            for k in range(3):
                c.stroke([(ex - 8 + k * 7, EY + 3), (ex - 9 + k * 7, EY + 9)], 1.2, sh(skin, -0.4), 200, face_m)
            continue
        upper = curve(inner, outer, up)
        lower = curve(outer, inner, lo)
        sm = c.m_poly(upper + lower)
        c.paint(sm, (246, 242, 236), hi=0.1, lo=-0.25, outline=0)
        # iris clipped by the lids
        ix = ex + sx * 1 + (1 if e == "angry" else 0)
        iy = EY - 1 + (2 if e == "angry" else 0)
        irm = c.m_ell(ix, iy, 8.8, 8.8)
        if p.get("glow") and p["glow"] == p["eye"]:
            c.flat(c.m_ell(ix, iy, 12, 12), p["glow"], 120, 4, face_m)
        c.paint(irm, p["eye"], hi=0.45, lo=-0.5, light=(0.4, 0.8), clip=sm, outline=0)
        c.stroke(arc(ix, iy, 8.8, 8.8, 0, 2 * math.pi, 30), 1.3, sh(p["eye"], -0.6), 255, sm)
        for k in range(10):                                                               # iris fibres
            a = k * math.pi / 5
            c.stroke([(ix + 4.4 * math.cos(a), iy + 4.4 * math.sin(a)), (ix + 7.8 * math.cos(a), iy + 7.8 * math.sin(a))], 0.8, sh(p["eye"], 0.35), 150, sm)
        c.flat(c.m_ell(ix, iy, 3.8, 3.8), (14, 12, 16), 255, 0, sm)
        c.dot(ix - 2.6, iy - 2.8, 1.9, (255, 255, 255), 255, sm)
        c.dot(ix + 2.4, iy + 2.2, 0.9, (255, 255, 255), 200, sm)
        c.flat(c.m_ell(ex, EY - 7, 16, 5), (40, 30, 30), 70, 2, sm)                    # lid shadow on the eyeball
        # lids
        c.stroke(upper, 3.4 if p["fem"] else 2.8, INK, 255)
        c.stroke(curve(inner, outer, up - 4), 1.3, sh(skin, -0.38), 200, face_m)        # crease
        c.stroke(lower, 1.2, sh(skin, -0.45), 220)
        if p["fem"]:
            for k in range(3):
                bx, by = upper[-1 - k * 2]
                c.stroke([(bx, by), (bx + sx * 4, by - 4)], 1.6, INK)
        if e == "happy":
            c.stroke(curve((ex - 12, EY + 8), (ex + 12, EY + 8), 4), 1.4, sh(skin, -0.3), 200, face_m)    # cheek push
        if e == "hurt":
            c.dot(ex + sx * 4, EY + 12, 2.4, (170, 214, 245), 230)                                      # tear


def draw_brows(c, p, e, face_m):
    hc = p.get("brow_col") or sh(p["hair"], -0.25)
    if p["age"] >= 2:
        hc = (226, 228, 232)
    t = p["brow"]
    for sx in (-1, 1):
        din, dout, arch = 0, 0, -3
        if e == "angry":
            din, dout, arch = 9, -3, 1
        elif e == "hurt":
            din, dout, arch = -8, 4, -1
        elif e == "happy":
            din, dout, arch = -4, -4, -6
        inner = (CX + sx * 11, EY - 20 + din)
        outer = (CX + sx * 46, EY - 22 + dout)
        top = curve(inner, outer, arch - t * 0.6)
        bot = curve(outer, (inner[0], inner[1] + t), arch + 1)
        c.paint(c.m_poly(top + bot), hc, hi=0.25, lo=-0.3, outline=1.0)
        for k in range(5):                                                      # hair strokes
            u = (k + 0.5) / 5
            x, y = top[int(u * (len(top) - 1))]
            c.stroke([(x, y + t * 0.8), (x + sx * 4, y - 1)], 1.0, sh(hc, 0.3), 140)
        if p.get("marks") and "frost" in p["marks"]:
            c.dot(outer[0] - sx * 6, outer[1] - 2, 2.2, (240, 250, 255), 230)
    skin = p["skin"]
    if e == "angry":
        c.stroke([(CX - 4, EY - 26), (CX - 2, EY - 10)], 1.6, sh(skin, -0.4), 220, face_m)
        c.stroke([(CX + 5, EY - 26), (CX + 3, EY - 10)], 1.6, sh(skin, -0.4), 220, face_m)
    if e == "hurt":
        for k in range(2):
            c.stroke(curve((CX - 24, 150 + k * 9), (CX + 24, 150 + k * 9), 4), 1.4, sh(skin, -0.3), 180, face_m)


def draw_nose(c, p, e, face_m):
    skin = p["skin"]
    n = p["nose"]
    w = {"broad": 17, "button": 12, "small": 10, "long": 12, "hooked": 13, "straight": 12}[n]
    ln = {"long": 40, "hooked": 38, "broad": 34, "button": 28, "small": 28, "straight": 34}[n]
    tipy = EY + ln
    c.stroke([(CX - 3, EY - 4), (CX - 5, tipy - 10)], 3, sh(skin, 0.35), 200, face_m)                   # bridge light
    c.stroke([(CX + 7, EY - 2), (CX + 9 + (6 if n == "hooked" else 0), tipy - 6)], 3, sh(skin, -0.32), 160, face_m)   # side shadow
    c.flat(c.m_ell(CX, tipy + 2, w, 7), sh(skin, -0.4), 160, 3, face_m)                               # under-nose shadow
    c.paint(c.m_ell(CX - 1, tipy - 3, w * 0.55, 7), sh(skin, 0.06), hi=0.3, lo=-0.2, outline=0, spec=0.25)
    for sx in (-1, 1):
        c.stroke(arc(CX + sx * (w * 0.62), tipy - 1, 5, 5, math.pi * (0.4 if sx > 0 else 0.1), math.pi * (0.9 if sx > 0 else 0.6), 8), 1.6, sh(skin, -0.5), 230, face_m)
        c.dot(CX + sx * (w * 0.4), tipy + 2, 2, sh(skin, -0.62), 230, face_m)
    if e == "angry":                                                                                  # nose wrinkle + flare
        for k in range(2):
            c.stroke([(CX - 8, EY + 8 + k * 5), (CX + 8, EY + 8 + k * 5)], 1.2, sh(skin, -0.38), 180, face_m)


def draw_mouth(c, p, e, face_m):
    skin = p["skin"]
    my = 262 + p["chin"] * 0.3
    lc = lip_col(p)
    s = p["smirk"]
    fold = sh(skin, -0.34)
    if e == "calm":
        l, r = (CX - 22, my + 1 - s * 2), (CX + 22, my - s * 5)
        c.paint(c.m_poly(curve(l, r, -4) + curve(r, l, 9)), lc, hi=0.25, lo=-0.3, outline=0)
        c.stroke(curve(l, r, 2), 2.2, sh(lc, -0.6))
        c.flat(c.m_ell(CX, my + 14, 14, 4), sh(skin, -0.4), 120, 3, face_m)
        if s > 0.2:
            c.stroke([(r[0], r[1]), (r[0] + 4, r[1] - 3)], 1.6, fold, 200, face_m)
    elif e == "angry":
        l, r = (CX - 30, my + 6), (CX + 30, my + 6)
        top = curve(l, r, -10)
        bot = curve(r, l, 24)
        mm = c.m_poly(top + bot)
        c.paint(mm, (70, 22, 26), outline=0)
        c.paint(c.m_poly(curve((CX - 28, my - 2), (CX + 28, my - 2), -8) + curve((CX + 28, my + 8), (CX - 28, my + 8), -2)), (242, 236, 222), clip=mm, outline=0)
        c.paint(c.m_poly(curve((CX - 22, my + 26), (CX + 22, my + 26), 2) + curve((CX + 22, my + 17), (CX - 22, my + 17), 4)), (226, 218, 204), clip=mm, outline=0)
        for sx in (-1, 1):                                                                  # canines
            c.paint(c.m_poly([(CX + sx * 16, my + 6), (CX + sx * 22, my + 6), (CX + sx * 19, my + 13)]), (246, 242, 230), clip=mm, outline=0)
        for k in range(-21, 24, 7):
            c.stroke([(CX + k, my - 2), (CX + k, my + 6)], 1, (170, 160, 150), 200, mm)
        c.stroke(top, 3, sh(lc, -0.3))
        c.stroke(bot, 3.2, lc)
        for sx in (-1, 1):
            c.stroke(curve((CX + sx * 18, EY + 40), (CX + sx * 32, my + 8), sx * 2), 2, fold, 220, face_m)   # snarl folds
    elif e == "hurt":
        l, r = (CX - 28, my + 6), (CX + 26, my - 2)
        top = curve(l, r, -4)
        bot = curve(r, l, 12)
        mm = c.m_poly(top + bot)
        c.paint(mm, (80, 26, 30), outline=0)
        c.paint(c.m_poly(curve((CX - 26, my + 2), (CX + 24, my - 4), -2) + curve((CX + 24, my + 6), (CX - 26, my + 12), -2)), (238, 232, 218), clip=mm, outline=0)
        c.stroke(curve((CX - 26, my + 7), (CX + 24, my + 1), 0), 1.2, (150, 140, 130), 255, mm)
        for k in range(-20, 22, 7):
            c.stroke([(CX + k, my - 2), (CX + k, my + 12)], 0.9, (170, 160, 150), 200, mm)
        c.stroke(top, 2.6, sh(lc, -0.4))
        c.stroke(bot, 2.6, lc)
        c.stroke([(r[0], r[1]), (r[0] + 6, r[1] - 6)], 1.6, fold, 200, face_m)
        # injury
        c.stroke([(CX + p["hw"] * 0.55, EY - 30), (CX + p["hw"] * 0.75, EY - 6)], 3, (190, 40, 40), 255, face_m)
        c.stroke([(CX + p["hw"] * 0.7, EY - 8), (CX + p["hw"] * 0.7, EY + 10)], 2, (190, 40, 40), 200, face_m)
        c.flat(c.m_ell(CX - p["hw"] * 0.6, EY + 30, 14, 10), (120, 70, 120), 80, 4, face_m)            # bruise
        for k, (x, y) in enumerate([(CX + p["hw"] * 0.85, 150), (CX - p["hw"] * 0.8, 170)]):
            c.paint(c.m_poly(chaikin([(x, y - 8), (x + 4, y + 3), (x, y + 7), (x - 4, y + 3)], 2)), (190, 226, 250), outline=1, spec=0.6)
    else:  # happy
        l, r = (CX - 28, my - 4), (CX + 28, my - 6 - s * 3)
        top = curve(l, r, 2)
        bot = curve(r, l, 26)
        mm = c.m_poly(top + bot)
        c.paint(mm, (90, 26, 32), outline=0)
        c.paint(c.m_ell(CX + 2, my + 22, 16, 9), (206, 96, 100), clip=mm, outline=0)                  # tongue
        c.paint(c.m_poly(curve((CX - 26, my - 4), (CX + 26, my - 6), 2) + curve((CX + 24, my + 4), (CX - 24, my + 6), -2)), (244, 240, 230), clip=mm, outline=0)
        for k in range(-17, 20, 8):
            c.stroke([(CX + k, my - 4), (CX + k, my + 5)], 0.9, (180, 172, 160), 200, mm)
        if p.get("gap"):
            c.stroke([(CX, my - 4), (CX, my + 5)], 2.2, (90, 26, 32), 255, mm)
        if p.get("goldtooth"):
            c.paint(c.m_poly([(CX + 9, my - 4), (CX + 16, my - 5), (CX + 16, my + 4), (CX + 9, my + 4)]), (236, 196, 70), clip=mm, outline=0, spec=0.8)
        c.stroke(top, 2.4, sh(lc, -0.3))
        c.stroke(bot, 3, lc)
        for sx in (-1, 1):
            c.stroke(curve((CX + sx * 22, EY + 38), (CX + sx * 34, my - 2), sx * 3), 2, fold, 210, face_m)   # smile folds
            c.flat(c.m_ell(CX + sx * 40, EY + 34, 16, 10), sh(skin, 0.3), 100, 4, face_m)


def draw_facial_hair(c, p, e, face_m):
    fh = p["facial"]
    hc = p["hair"]
    if p["age"] >= 2:
        hc = (226, 228, 232)
    my = 262 + p["chin"] * 0.3
    rnd = random.Random(7)
    if fh == "stubble":
        jaw = c.m_poly(chaikin([(CX - p["jw"], 240), (CX - 20, EY + 52), (CX + 20, EY + 52), (CX + p["jw"], 240), (CX + p["cw"], 296), (CX, 304), (CX - p["cw"], 296)], 2))
        jaw = ImageChops.multiply(jaw, face_m)
        c.flat(jaw, sh(hc, -0.1), 60, 3)
        for _ in range(420):
            x, y = rnd.uniform(CX - p["jw"], CX + p["jw"]), rnd.uniform(EY + 50, 304)
            c.dot(x, y, 0.7, sh(hc, -0.3), 170, jaw)
    elif fh in ("short_beard", "beard_full", "beard_braid"):
        depth = {"short_beard": 12, "beard_full": 40, "beard_braid": 22}[fh]
        pts = [(CX - p["hw"] - 2, 222), (CX - p["jw"] - 2, 262), (CX - p["cw"] - 6, 300 + depth * 0.6), (CX, 306 + depth),
               (CX + p["cw"] + 6, 300 + depth * 0.6), (CX + p["jw"] + 2, 262), (CX + p["hw"] + 2, 222),
               (CX + 44, 244), (CX + 30, my + 18), (CX, my + 26), (CX - 30, my + 18), (CX - 44, 244)]
        bm = c.m_poly(chaikin(pts, 2))
        if e in ("angry", "happy", "hurt"):        # keep the open mouth visible
            hole = c.m_ell(CX, my + 10, 30, 18)
            bm = ImageChops.subtract(bm, hole)
        c.paint(bm, hc, hi=0.3, lo=-0.45, outline=1.6)
        for _ in range(140):
            x, y = rnd.uniform(CX - p["jw"], CX + p["jw"]), rnd.uniform(240, 300 + depth)
            c.stroke([(x, y), (x + rnd.uniform(-2, 2), y + rnd.uniform(5, 10))], 0.9, sh(hc, rnd.choice((-0.35, 0.3))), 150, bm)
        # moustache
        for sx in (-1, 1):
            mo = chaikin([(CX, my - 14), (CX + sx * 30, my - 10), (CX + sx * 36, my + 2), (CX + sx * 24, my - 4), (CX, my - 6)], 2)
            c.paint(c.m_poly(mo), hc, hi=0.3, lo=-0.4, outline=1.4)
        if fh == "beard_braid":
            for k in range(4):
                c.paint(c.m_ell(CX, 330 + k * 14, 9, 8), hc, outline=1.4)
            c.paint(c.m_ell(CX, 330 + 4 * 14, 6, 6), (226, 186, 80), spec=0.6, outline=1.2)
            c.paint(c.m_ell(CX, 330 + 1.5 * 14, 5, 3), (226, 186, 80), spec=0.6, outline=1)
        if p.get("marks") and "frost" in p["marks"]:
            for _ in range(26):
                c.dot(rnd.uniform(CX - 50, CX + 50), rnd.uniform(270, 330), rnd.uniform(1, 2.2), (240, 250, 255), 230, bm)


def draw_front_hair(c, p, e, face_m):
    hs, hc = p["hairstyle"], p["hair"]
    if hs in ("sides_short", "sides_white"):
        for sx in (-1, 1):
            c.paint(c.m_poly([(CX + sx * (p["hw"] - 2), 160), (CX + sx * (p["hw"] + 4), 160), (CX + sx * (p["hw"] + 2), 214), (CX + sx * (p["hw"] - 8), 210)]), hc, outline=1.4)
    elif hs == "strands":
        for sx, x0 in ((-1, CX - 30), (1, CX + 20)):
            c.paint(c.m_poly(chaikin([(x0, 128), (x0 + 16, 128), (x0 + 6 + sx * 6, 190), (x0 + 2, 186)], 2)), hc, hi=0.4)
    elif hs == "tuft":
        c.paint(c.m_poly(chaikin([(CX - 40, 132), (CX + 10, 128), (CX - 4, 160), (CX - 18, 148), (CX - 30, 166)], 2)), hc, hi=0.35)
        for sx in (-1, 1):
            c.paint(c.m_poly([(CX + sx * (p["hw"] - 4), 150), (CX + sx * (p["hw"] + 4), 150), (CX + sx * (p["hw"] + 2), 196), (CX + sx * (p["hw"] - 6), 190)]), hc)
    elif hs == "braid":
        c.paint(c.m_poly(chaikin([(CX - 40, 128), (CX + 50, 126), (CX + 56, 200), (CX + 40, 150), (CX - 10, 140)], 2)), hc, hi=0.35)
    elif hs == "ponytail":
        c.paint(c.m_poly(chaikin([(CX - 50, 132), (CX + 44, 130), (CX + 30, 150), (CX - 20, 146), (CX - 54, 176)], 2)), hc, hi=0.4)
    elif hs == "long":
        c.paint(c.m_poly(chaikin([(CX - 58, 130), (CX + 56, 130), (CX + 62, 200), (CX + 46, 150), (CX - 46, 150), (CX - 62, 200)], 2)), hc, hi=0.3)
    elif hs == "bun":
        c.paint(c.m_poly(chaikin([(CX - 54, 136), (CX + 54, 136), (CX + 58, 180), (CX + 30, 150), (CX - 30, 150), (CX - 58, 180)], 2)), hc, hi=0.35)
    elif hs == "braids2":
        c.paint(c.m_poly(chaikin([(CX - 58, 134), (CX + 58, 134), (CX + 62, 210), (CX + 40, 150), (CX - 40, 150), (CX - 62, 210)], 2)), hc, hi=0.3)


def draw_headgear(c, p, e):
    k, col = p["head"], p["helm"]
    if k in ("helmet", "horns", "mask", "dragonhelm"):
        if k == "horns":
            for sx in (-1, 1):
                horn = chaikin([(CX + sx * 64, 120), (CX + sx * 110, 80), (CX + sx * 140, 20), (CX + sx * 126, 74), (CX + sx * 86, 138)], 2)
                c.paint(c.m_poly(horn), (232, 222, 196), hi=0.3, lo=-0.4, spec=0.3)
                for r in range(4):
                    c.stroke(curve((CX + sx * (80 + r * 12), 120 - r * 22), (CX + sx * (96 + r * 12), 128 - r * 22), -4), 1.4, (170, 150, 120), 220)
        if k == "mask":   # hood over the cap
            outer = c.m_poly(chaikin([(CX - 116, 310), (CX - 118, 130), (CX - 50, 48), (CX, 30), (CX + 50, 48), (CX + 118, 130), (CX + 116, 310)], 2))
            opening = c.m_poly(chaikin([(CX - 76, 310), (CX - 80, 180), (CX - 52, 124), (CX, 112), (CX + 52, 124), (CX + 80, 180), (CX + 76, 310)], 2))
            c.paint(ImageChops.subtract(outer, opening), col, hi=0.2, lo=-0.5)
            c.flat(c.m_line(chaikin([(CX - 80, 310), (CX - 82, 180), (CX - 52, 122), (CX, 110), (CX + 52, 122), (CX + 82, 180), (CX + 80, 310)], 2, False), 16), (10, 8, 16), 170, 6, opening)
            c.stroke(chaikin([(CX - 30, 40), (CX, 112)], 1, False), 1.4, sh(col, 0.3), 160)
            return
        dome = arc(CX, 160, 92, 84, math.pi, 2 * math.pi) + [(CX + 96, 168), (CX - 96, 168)]
        dome_m = c.paint(c.m_poly(dome), col, hi=0.3, lo=-0.5, spec=0.35)
        c.paint(c.m_poly([(CX - 98, 154), (CX + 98, 154), (CX + 100, 172), (CX - 100, 172)]), sh(col, -0.2))     # rim
        if k == "helmet":
            for i in range(-4, 5):                                                                            # camo net
                c.stroke(curve((CX + i * 20, 70), (CX + i * 20 + 30, 156), 0), 1.2, sh(col, -0.35), 200, dome_m)
                c.stroke(curve((CX + i * 20 + 30, 70), (CX + i * 20, 156), 0), 1.2, sh(col, -0.35), 200, dome_m)
            c.stroke([(CX - 40, 110), (CX - 26, 128)], 1.6, sh(col, 0.5), 220)                                # scratches
            c.stroke([(CX + 30, 100), (CX + 48, 112)], 1.6, sh(col, 0.5), 220)
            c.paint(c.m_poly([(CX - 20, 120), (CX + 20, 120), (CX + 20, 140), (CX - 20, 140)]), sh(col, -0.25), outline=0)
            c.stroke(arc(CX - 8, 130, 4.5, 6.5, 0, 2 * math.pi, 14), 2.2, (226, 222, 200))                  # stencil "07"
            c.stroke([(CX + 3, 124), (CX + 13, 124), (CX + 6, 137)], 2.2, (226, 222, 200))
            for sx in (-1, 1):
                c.paint(c.m_line([(CX + sx * 90, 170), (CX + sx * 60, 286)], 6), p["strap"], outline=1.2)
        if k == "horns":
            c.stroke([(CX - 50, 120), (CX - 30, 132)], 2, INK, 140)
            for i in range(-3, 4):
                c.paint(c.m_ell(CX + i * 26, 163, 3.4, 3.4), (210, 212, 220), spec=0.6, outline=1)
            c.paint(c.m_poly([(CX - 8, 154), (CX + 8, 154), (CX + 6, 230), (CX - 6, 230)]), sh(col, -0.15))     # nose guard
        if k == "dragonhelm":
            for row in range(3):
                for i in range(-4, 5):
                    x, y = CX + i * 20 + (row % 2) * 10, 100 + row * 20
                    c.stroke(arc(x, y, 9, 8, 0, math.pi, 8), 1.4, sh(col, -0.35), 200)
            c.paint(c.m_poly(chaikin([(CX - 10, 82), (CX + 10, 82), (CX + 4, 10), (CX - 4, 10)], 1)), p["cloth"], spec=0.3)
            for sx in (-1, 1):
                c.paint(c.m_poly([(CX + sx * 94, 160), (CX + sx * 110, 120), (CX + sx * 140, 96), (CX + sx * 112, 150)]), sh(col, 0.1), spec=0.3)
                c.paint(c.m_poly([(CX + sx * 92, 170), (CX + sx * 98, 250), (CX + sx * 74, 270), (CX + sx * 78, 178)]), sh(col, -0.05))   # cheek guards
    elif k == "hood":
        outer = c.m_poly(chaikin([(CX - 112, 300), (CX - 116, 140), (CX - 60, 62), (CX, 50), (CX + 66, 64), (CX + 116, 140), (CX + 112, 300)], 2))
        opening = c.m_poly(chaikin([(CX - 74, 300), (CX - 80, 190), (CX - 60, 128), (CX, 112), (CX + 60, 128), (CX + 80, 190), (CX + 74, 300)], 2))
        hm = ImageChops.subtract(outer, opening)
        c.paint(hm, col, hi=0.22, lo=-0.5)
        c.flat(c.m_line(chaikin([(CX - 78, 300), (CX - 82, 190), (CX - 60, 126), (CX, 110), (CX + 60, 126), (CX + 82, 190), (CX + 78, 300)], 2, False), 14), sh(col, -0.55), 150, 5, opening)   # hood shadow on the face
        for i in range(12):
            a2 = math.pi * (1.05 + 0.9 * i / 11)
            x, y = CX + 92 * math.cos(a2), 196 + 112 * math.sin(a2)
            c.stroke([(x, y), (x + 3, y + 5)], 1.4, sh(col, 0.35), 220)                                   # stitching
    elif k == "furhood":
        c.paint(c.m_poly(chaikin([(CX - 120, 280), (CX - 124, 120), (CX - 50, 48), (CX + 50, 48), (CX + 124, 120), (CX + 120, 280), (CX + 80, 170), (CX - 80, 170)], 2)), col, hi=0.3, lo=-0.3)
        rnd = random.Random(3)
        for _ in range(90):
            a = rnd.uniform(math.pi * 0.95, math.pi * 2.05)
            r = rnd.uniform(96, 118)
            x, y = CX + r * math.cos(a), 170 + r * 1.05 * math.sin(a)
            c.stroke([(x, y), (x + rnd.uniform(-4, 4), y + rnd.uniform(4, 9))], 1.4, (196, 206, 220), 200)
        for sx in (-1, 1):
            c.paint(c.m_ell(CX + sx * 34, 140, 26, 17), (52, 60, 70))
            c.paint(c.m_ell(CX + sx * 32, 138, 16, 10), (140, 200, 236), spec=0.8, outline=0)
        c.stroke([(CX - 8, 140), (CX + 8, 140)], 5, INK)
    elif k == "hardhat":
        c.paint(c.m_poly(arc(CX, 160, 90, 86, math.pi, 2 * math.pi) + [(CX + 90, 166), (CX - 90, 166)]), col, hi=0.35, lo=-0.4, spec=0.5)
        c.paint(c.m_poly([(CX - 120, 158), (CX + 120, 158), (CX + 104, 178), (CX - 104, 178)]), sh(col, -0.15))
        c.paint(c.m_poly([(CX - 10, 76), (CX + 10, 76), (CX + 12, 160), (CX - 12, 160)]), sh(col, 0.15))
        c.paint(c.m_ell(CX, 128, 18, 14), (90, 90, 96))                                                        # headlamp
        c.paint(c.m_ell(CX, 128, 11, 9), (255, 250, 210), spec=0.9, outline=0)
        c.flat(c.m_ell(CX, 128, 26, 22), (255, 240, 170), 70, 6)
        c.paint(c.m_poly([(CX + 40, 110), (CX + 72, 108), (CX + 70, 124), (CX + 42, 128)]), (60, 140, 200), outline=1.2)   # sticker
    elif k == "tricorn":
        hat = chaikin([(CX - 140, 168), (CX - 90, 160), (CX, 130), (CX + 90, 160), (CX + 140, 168), (CX + 80, 60), (CX, 82), (CX - 80, 60)], 2)
        c.paint(c.m_poly(hat), col, hi=0.25, lo=-0.4)
        c.stroke(chaikin([(CX - 136, 166), (CX - 88, 158), (CX, 128), (CX + 88, 158), (CX + 136, 166)], 2, False), 4, p["strap"])
        c.paint(c.m_ell(CX, 106, 15, 14), (236, 232, 220), outline=1.4)                                      # skull badge
        for sx in (-1, 1):
            c.dot(CX + sx * 5, 104, 3.4, INK)
        c.stroke([(CX - 14, 122), (CX + 14, 92)], 2.4, (236, 232, 220))
        c.stroke([(CX + 14, 122), (CX - 14, 92)], 2.4, (236, 232, 220))
        c.paint(c.m_poly(chaikin([(CX + 60, 110), (CX + 150, 40), (CX + 170, 60), (CX + 80, 120)], 2)), (200, 50, 50), hi=0.3)   # feather
        for i in range(8):
            c.stroke([(CX + 80 + i * 10, 108 - i * 8), (CX + 90 + i * 10, 116 - i * 8)], 1, (130, 30, 30), 200)
    elif k == "bandana":
        c.paint(c.m_poly(arc(CX, 168, 86, 80, math.pi, 2 * math.pi) + [(CX + 86, 170), (CX - 86, 170)]), col, hi=0.3, lo=-0.4)
        c.paint(c.m_poly(chaikin([(CX + 78, 150), (CX + 132, 186), (CX + 120, 210), (CX + 74, 172)], 2)), sh(col, -0.15))
        rnd = random.Random(11)
        for _ in range(16):
            c.dot(CX + rnd.uniform(-70, 70), rnd.uniform(100, 160), 3, (240, 230, 220), 230)
        for sx in (-1, 1):                                                                                     # goggles on the bandana
            c.paint(c.m_ell(CX + sx * 30, 126, 22, 15), (120, 96, 60))
            c.paint(c.m_ell(CX + sx * 28, 124, 13, 9), (180, 220, 200), spec=0.8, outline=0)
            c.stroke([(CX + sx * 22, 118), (CX + sx * 32, 130)], 1.4, INK)                                    # crack
    elif k == "nurse":
        c.paint(c.m_poly(arc(CX, 164, 90, 74, math.pi, 2 * math.pi) + [(CX + 90, 166), (CX - 90, 166)]), col, hi=0.25, lo=-0.3)
        cross = [(-8, -26), (8, -26), (8, -14), (20, -14), (20, 0), (8, 0), (8, 12), (-8, 12), (-8, 0), (-20, 0), (-20, -14), (-8, -14)]
        c.paint(c.m_poly([(CX + x, 128 + y) for x, y in cross]), (200, 40, 40), outline=1.2)
    elif k == "cap":
        c.paint(c.m_poly(arc(CX, 160, 84, 64, math.pi, 2 * math.pi) + [(CX + 84, 162), (CX - 84, 162)]), col, hi=0.25, lo=-0.4)
        c.paint(c.m_poly(chaikin([(CX - 92, 160), (CX + 92, 160), (CX + 70, 182), (CX - 70, 182)], 1)), sh(col, -0.3))
        c.paint(c.m_ell(CX, 124, 14, 11), (150, 150, 160), outline=1.4)
        c.stroke([(CX - 10, 116), (CX + 10, 132)], 3, (110, 40, 40))
    elif k == "furhat":
        c.paint(c.m_ell(CX, 128, 98, 56), col, hi=0.3, lo=-0.4)
        rnd = random.Random(5)
        for _ in range(110):
            x, y = rnd.uniform(CX - 92, CX + 92), rnd.uniform(84, 176)
            if ((x - CX) / 98) ** 2 + ((y - 128) / 56) ** 2 < 1:
                c.stroke([(x, y), (x + rnd.uniform(-3, 3), y + rnd.uniform(4, 8))], 1.4, sh(col, rnd.choice((-0.35, 0.3))), 200)
        c.paint(c.m_poly(chaikin([(CX + 60, 90), (CX + 80, 10), (CX + 94, 16), (CX + 74, 96)], 2)), (240, 236, 220), outline=1.2)


def draw_mask(c, p, e, face_m):
    """phantom's lower-face mask; its seam glows hotter when angry, flickers when hurt"""
    if p["head"] != "mask":
        return False
    mm = c.m_poly(chaikin([(CX - p["hw"] - 4, EY + 22), (CX + p["hw"] + 4, EY + 22), (CX + p["jw"] + 2, 268), (CX + 6, 312), (CX - 6, 312), (CX - p["jw"] - 2, 268)], 2))
    c.paint(mm, sh(p["helm"], 0.15), hi=0.3, lo=-0.5, spec=0.25)
    g = p["glow"] if e != "angry" else (255, 120, 140)
    c.stroke([(CX - 50, 252), (CX + 50, 252)], 3, g, 255)
    c.flat(c.m_line([(CX - 50, 252), (CX + 50, 252)], 10), g, 110, 4)
    for sx in (-1, 1):
        for k in range(3):
            c.stroke([(CX + sx * (20 + k * 9), 262), (CX + sx * (20 + k * 9), 278)], 2, sh(p["helm"], -0.4), 220, mm)   # vents
    if e == "hurt":
        c.stroke([(CX + 18, EY + 26), (CX + 28, 236), (CX + 22, 260), (CX + 34, 290)], 2, INK, 255, mm)                 # cracked mask
    if e == "happy":
        c.stroke(curve((CX - 30, 268), (CX + 30, 268), 6), 2, g, 200, mm)
    return True


def draw_earrings(c, p):
    if "earring" in p["acc"]:
        c.stroke(arc(CX - p["hw"] - 2, 236, 6, 8, 0, 2 * math.pi, 16), 2.4, (236, 196, 70))
    if "earrings" in p["acc"]:
        for sx in (-1, 1):
            c.paint(c.m_ell(CX + sx * (p["hw"] + 2), 232, 4, 4), (236, 196, 70), spec=0.7, outline=1)
            c.paint(c.m_ell(CX + sx * (p["hw"] + 2), 244, 3, 3), (90, 170, 200), spec=0.7, outline=1)


def rim_light(img):
    a = np.asarray(img.split()[3], np.float32) / 255
    sh_ = np.roll(np.roll(a, -8, axis=1), 6, axis=0)
    edge = np.clip(a - sh_, 0, 1) * a
    edge = Image.fromarray((edge * 140).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))
    layer = Image.new("RGBA", img.size, (255, 232, 190, 0))
    layer.putalpha(edge)
    out = Image.alpha_composite(img, layer)
    # gentle grain for a painted feel
    noise = np.random.RandomState(1).normal(0, 2.5, (img.height, img.width, 1)).astype(np.float32)
    arr = np.asarray(out, np.float32)
    arr[..., :3] = np.clip(arr[..., :3] + noise, 0, 255)
    return Image.fromarray(arr.astype(np.uint8), "RGBA")


def bust(sid, e):
    p = dict(CAST[sid])
    c = Canvas()
    if p["head"] in ("hood", "furhood", "mask"):
        pass
    draw_back_hair(c, p, e)
    draw_torso(c, p, e)
    face_m = draw_face(c, p, e)
    draw_marks(c, p, e, face_m)
    draw_front_hair(c, p, e, face_m)
    draw_eyes(c, p, e, face_m)
    draw_brows(c, p, e, face_m)
    if not draw_mask(c, p, e, face_m):
        draw_nose(c, p, e, face_m)
        draw_mouth(c, p, e, face_m)
        draw_facial_hair(c, p, e, face_m)
        if p["facial"] in ("beard_full", "beard_braid", "short_beard") and e in ("angry", "happy", "hurt"):
            draw_mouth(c, p, e, face_m)          # mouth over the beard
    draw_earrings(c, p)
    draw_accessories(c, p, e)
    draw_headgear(c, p, e)
    img = c.img.resize((W, W), Image.LANCZOS)
    img = rim_light(img)
    return img.crop((40, 20, 360, 340)).resize((OUT_PX, OUT_PX), Image.LANCZOS)


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out = os.path.join(root, "assets", "sprites", "portraits")
    os.makedirs(out, exist_ok=True)
    ids = [a for a in sys.argv[1:] if a in CAST] or list(CAST)
    n = 0
    cell = 200
    sheet = Image.new("RGBA", (cell * 4, cell * len(ids)), (38, 42, 52, 255))
    for row, sid in enumerate(ids):
        for col, e in enumerate(EXPRS):
            im = bust(sid, e)
            im.save(os.path.join(out, "%s_%s.png" % (sid, e)), optimize=True)
            sheet.alpha_composite(im.resize((cell, cell), Image.LANCZOS), (col * cell, row * cell))
            n += 1
        print(sid, flush=True)
    sheet.convert("RGB").save(os.path.join(root, "tools", "_portraits_preview.png"))
    print("portraits:", n)


if __name__ == "__main__":
    main()
