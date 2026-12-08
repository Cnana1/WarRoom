#!/usr/bin/env python3
"""
War Room - Act II painted art (Levels 6-8), built on the helpers in
make_scenes_hd.py so it matches the first five levels.

  assets/sprites/scenes/hd_jungle.jpg  hd_sea.jpg  hd_spire.jpg  hd_crash.jpg  (1920x1440)
  assets/sprites/halls/hall_l6.jpg  hall_l7.jpg  hall_l8.jpg                    (door hallways)
  assets/sprites/doors/vine_*.png  port_*.png  dragon_*.png                      (door styles)
  assets/sprites/doors/emblem_treasure.png  emblem_cursed.png  emblem_daily.png

Everything is procedural (PIL); no photos or third-party art.
Usage:  python3 tools/make_act2_scenes.py
"""
import math
import os
import random

from PIL import Image, ImageDraw, ImageFilter

import make_scenes_hd as HD
from make_scenes_hd import (gradient, layer, glow, fog, particles, stars, jagged_ridge,
                            vignette, grain, light_rays, save_jpg, SP)

W, H = HD.W, HD.H
HW, HH = HD.HW, HD.HH


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


# ----------------------------------------------------------------------
# story backdrops
# ----------------------------------------------------------------------
def palm(d, x, y, h, col, rng, lean=0.0):
    pts = []
    for k in range(12):
        t = k / 11.0
        pts.append((x + lean * h * t * t, y - h * t))
    for k in range(len(pts) - 1):
        d.line([pts[k], pts[k + 1]], fill=col, width=int(22 - k * 1.2))
    tx, ty = pts[-1]
    for a in range(0, 360, 40):
        ang = math.radians(a + rng.uniform(-10, 10))
        L = rng.uniform(140, 220)
        mid = (tx + math.cos(ang) * L * 0.5, ty + math.sin(ang) * L * 0.25 - 30)
        end = (tx + math.cos(ang) * L, ty + math.sin(ang) * L * 0.5 + 40)
        d.polygon([(tx, ty), mid, end, (mid[0] + 10, mid[1] + 24)], fill=col)


def hd_jungle():
    rng = random.Random(61)
    im = gradient(W, H, [(0, (10, 30, 22)), (0.45, (40, 90, 60)), (0.75, (24, 56, 36)), (1, (8, 20, 12))])
    light_rays(im, (1300, -100), [1.9, 2.05, 2.2, 2.35], 1800, (255, 246, 190), 46, width=90, blur=26)
    # distant temple silhouette
    lay, d = layer(W, H)
    base = 900
    for k in range(6):
        w2 = 520 - k * 76
        d.rectangle([960 - w2, base - k * 70 - 70, 960 + w2, base - k * 70], fill=(30, 58, 42, 255))
    d.rectangle([900, base - 520, 1020, base - 420], fill=(30, 58, 42, 255))
    d.rectangle([930, base - 470, 990, base - 420], fill=(16, 32, 24, 255))
    im.alpha_composite(lay.filter(ImageFilter.GaussianBlur(3)))
    fog(im, (150, 210, 160), 0.45, 320, 61, 0.35, 0.85)
    # mid jungle canopy
    lay, d = layer(W, H)
    for k in range(9):
        x = rng.uniform(-100, W + 100)
        palm(d, x, 1260, rng.uniform(600, 900), (20, 52, 32, 255), rng, rng.uniform(-0.25, 0.25))
    jagged_ridge(d, W, 1150, 60, 40, (16, 40, 24, 255), rng, 30, H)
    im.alpha_composite(lay)
    # foreground ferns + ruins blocks
    lay, d = layer(W, H)
    for x in (120, 1600):
        d.rectangle([x, 1060, x + 240, 1300], fill=(70, 84, 70, 255), outline=(30, 38, 30, 255), width=6)
        d.rectangle([x + 30, 1100, x + 210, 1150], outline=(40, 54, 42, 255), width=5)
        for v in range(6):
            vx = x + rng.uniform(10, 230)
            d.line([(vx, 1060), (vx + rng.uniform(-20, 20), 1060 + rng.uniform(80, 200))], fill=(60, 140, 60, 255), width=6)
    for k in range(40):
        x = rng.uniform(0, W)
        L = rng.uniform(120, 260)
        a = rng.uniform(-2.4, -0.7)
        d.line([(x, H), (x + math.cos(a) * L, H + math.sin(a) * L)], fill=(14, 36, 18, 255), width=int(rng.uniform(10, 20)))
    # hanging vines from the top
    for k in range(22):
        x = rng.uniform(0, W)
        L = rng.uniform(200, 560)
        pts = [(x + math.sin(t * 0.04) * 16, t) for t in range(0, int(L), 20)]
        d.line(pts, fill=(18, 50, 26, 255), width=7)
        for t in range(60, int(L), 70):
            d.ellipse([x - 14, t - 8, x + 14, t + 8], fill=(26, 70, 34, 255))
    im.alpha_composite(lay)
    particles(im, rng, 140, (230, 255, 140), (0, 400, W, H), 2, 5, (120, 255), 1.6)       # fireflies
    vignette(im, 0.8)
    return grain(im, 5)


def hd_sea():
    rng = random.Random(62)
    im = gradient(W, H, [(0, (10, 14, 26)), (0.5, (30, 44, 66)), (0.56, (20, 40, 58)), (1, (6, 14, 22))])
    # storm clouds + lightning glow
    fog(im, (60, 70, 96), 0.7, 260, 62, 0.0, 0.5)
    glow(im, 1450, 260, 380, (190, 210, 255), 90)
    lay, d = layer(W, H)
    x, y = 1450, 0
    pts = [(x, y)]
    for k in range(9):
        x += rng.uniform(-70, 70)
        y += rng.uniform(50, 90)
        pts.append((x, y))
    d.line(pts, fill=(235, 240, 255, 255), width=6)
    im.alpha_composite(lay.filter(ImageFilter.GaussianBlur(2)))
    im.alpha_composite(lay)
    # horizon: burning wrecks
    lay, d = layer(W, H)
    hy = 800
    for (sx, sc) in ((300, 0.8), (760, 0.55), (1240, 1.0)):
        d.polygon([(sx - 160 * sc, hy), (sx + 170 * sc, hy), (sx + 120 * sc, hy + 50 * sc), (sx - 120 * sc, hy + 50 * sc)], fill=(16, 18, 24, 255))
        d.line([(sx, hy), (sx + 20 * sc, hy - 260 * sc)], fill=(16, 18, 24, 255), width=int(10 * sc))
        d.polygon([(sx + 20 * sc, hy - 240 * sc), (sx + 130 * sc, hy - 160 * sc), (sx + 20 * sc, hy - 90 * sc)], fill=(28, 30, 36, 255))
    im.alpha_composite(lay)
    for sx in (300, 1240):
        glow(im, sx, 780, 120, (255, 130, 50), 170)
    particles(im, rng, 120, (255, 170, 90), (150, 500, 1450, 800), 1, 3, (90, 230), 0.5)
    # waves in perspective
    lay, d = layer(W, H)
    for row in range(16):
        yy = 830 + row * row * 2.6
        amp = 6 + row * 3
        col = lerp((26, 50, 72), (60, 110, 140), row / 15.0) + (255,)
        pts = [(x2, yy + math.sin(x2 * (0.012 - row * 0.0004) + row) * amp) for x2 in range(0, W + 20, 20)]
        d.line(pts, fill=col, width=int(3 + row * 0.9))
    # sea serpent coils
    for k, (cx, cy, r) in enumerate(((620, 1080, 110), (860, 1110, 90), (1070, 1130, 70))):
        d.arc([cx - r, cy - r, cx + r, cy + r], 180, 360, fill=(30, 70, 70, 255), width=int(r * 0.42))
        for f in range(5):
            a = math.radians(200 + f * 32)
            d.polygon([(cx + math.cos(a) * r, cy + math.sin(a) * r), (cx + math.cos(a) * (r + 40), cy + math.sin(a) * (r + 40)),
                       (cx + math.cos(a + 0.18) * r, cy + math.sin(a + 0.18) * r)], fill=(40, 110, 100, 255))
    im.alpha_composite(lay)
    fog(im, (120, 150, 170), 0.3, 300, 63, 0.6, 1.0)
    particles(im, rng, 600, (200, 220, 240), (0, 0, W, H), 1, 2, (40, 120), 0, streak=(8, 26))   # rain
    vignette(im, 0.85)
    return grain(im, 6)


def hd_spire():
    rng = random.Random(63)
    im = gradient(W, H, [(0, (20, 10, 16)), (0.5, (70, 30, 30)), (1, (16, 8, 10))])
    fog(im, (120, 60, 50), 0.55, 300, 64, 0.0, 0.6)
    glow(im, 960, 520, 520, (255, 120, 60), 60)
    # the spire + castle
    lay, d = layer(W, H)
    d.polygon([(760, H), (900, 520), (960, 380), (1020, 520), (1160, H)], fill=(30, 18, 22, 255))
    for (x, top) in ((900, 300), (960, 200), (1020, 300)):
        d.rectangle([x - 26, top, x + 26, 520], fill=(24, 14, 18, 255))
        d.polygon([(x - 34, top), (x, top - 80), (x + 34, top)], fill=(24, 14, 18, 255))
        d.rectangle([x - 6, top + 60, x + 6, top + 90], fill=(255, 160, 70, 255))
    jagged_ridge(d, W, 1100, 140, 60, (22, 12, 16, 255), rng, 36, H)
    im.alpha_composite(lay)
    # dragon silhouette circling
    lay, d = layer(W, H)
    cx, cy = 1420, 340
    d.ellipse([cx - 70, cy - 22, cx + 70, cy + 22], fill=(14, 8, 10, 255))
    for s in (-1, 1):
        d.polygon([(cx - 20, cy), (cx - 40 + s * 0, cy - 10), (cx - 120, cy - 150 * 1), (cx + 10, cy - 30)] if s < 0 else
                  [(cx + 10, cy), (cx + 60, cy - 10), (cx + 200, cy - 120), (cx + 30, cy + 10)], fill=(14, 8, 10, 255))
    d.line([(cx - 70, cy), (cx - 180, cy + 40), (cx - 240, cy + 20)], fill=(14, 8, 10, 255), width=12)
    d.polygon([(cx + 66, cy - 10), (cx + 120, cy - 26), (cx + 110, cy + 6)], fill=(14, 8, 10, 255))
    im.alpha_composite(lay)
    glow(im, cx + 116, cy - 14, 20, (255, 170, 60), 220, 6)
    # lightning
    lay, d = layer(W, H)
    x, y = 520, 0
    pts = [(x, y)]
    for k in range(8):
        x += rng.uniform(-60, 60)
        y += rng.uniform(60, 100)
        pts.append((x, y))
    d.line(pts, fill=(255, 230, 220, 255), width=5)
    im.alpha_composite(lay.filter(ImageFilter.GaussianBlur(3)))
    im.alpha_composite(lay)
    particles(im, rng, 260, (255, 150, 80), (0, 0, W, H), 1, 3, (80, 220), 0.6)   # embers
    fog(im, (90, 50, 50), 0.35, 300, 65, 0.6, 1.0)
    vignette(im, 0.85)
    return grain(im, 6)


def hd_crash():
    """Act II opening: the escape pod's smoke trail over the jungle."""
    rng = random.Random(64)
    im = gradient(W, H, [(0, (30, 24, 40)), (0.45, (160, 90, 70)), (0.62, (60, 70, 50)), (1, (10, 18, 12))])
    glow(im, 1500, 600, 200, (255, 200, 140), 200)
    lay, d = layer(W, H)
    pts = [(1900 - k * 60, 120 + k * k * 1.6) for k in range(18)]
    for k in range(len(pts) - 1):
        d.line([pts[k], pts[k + 1]], fill=(70, 66, 70, 200), width=24 + k * 3)
    im.alpha_composite(lay.filter(ImageFilter.GaussianBlur(10)))
    fog(im, (90, 90, 100), 0.35, 260, 66, 0.1, 0.6)
    lay, d = layer(W, H)
    for k in range(10):
        palm(d, rng.uniform(-100, W + 100), 1300, rng.uniform(560, 860), (16, 30, 20, 255), rng, rng.uniform(-0.2, 0.2))
    jagged_ridge(d, W, 1180, 60, 40, (12, 24, 16, 255), rng, 30, H)
    im.alpha_composite(lay)
    glow(im, 860, 1150, 160, (255, 120, 40), 210)
    particles(im, rng, 200, (255, 170, 80), (650, 900, 1100, 1250), 1, 3, (100, 255), 0.5)
    vignette(im, 0.8)
    return grain(im, 5)


# ----------------------------------------------------------------------
# door hallways (same layout as make_scenes_hd.hall)
# ----------------------------------------------------------------------
def hall_act2(theme):
    rng = random.Random({"l6": 66, "l7": 77, "l8": 88}[theme])
    pal = {
        "l6": dict(wall=(70, 84, 64), wall2=(44, 56, 40), floor=(46, 50, 36), light=(220, 255, 170), accent=(120, 200, 80)),
        "l7": dict(wall=(92, 66, 44), wall2=(60, 42, 28), floor=(70, 50, 34), light=(255, 210, 140), accent=(200, 160, 80)),
        "l8": dict(wall=(48, 30, 34), wall2=(28, 16, 20), floor=(30, 20, 22), light=(255, 140, 60), accent=(200, 60, 40)),
    }[theme]
    im = gradient(HW, HH, [(0, tuple(int(c * 0.5) for c in pal["wall"])), (0.75, pal["wall"]), (0.78, pal["floor"]),
                           (1, tuple(int(c * 0.6) for c in pal["floor"]))])
    lay, d = layer(HW, HH)
    floor_y = int(HH * 0.78)
    if theme == "l6":           # temple stone, carvings, vines
        for y in range(0, floor_y, 64):
            off = 0 if (y // 64) % 2 == 0 else 80
            for x in range(-160, HW, 160):
                d.rectangle([x + off, y, x + off + 156, y + 60], fill=pal["wall"] + (255,), outline=pal["wall2"] + (255,), width=4)
                if rng.random() < 0.25:
                    cx, cy = x + off + 78, y + 30
                    d.ellipse([cx - 16, cy - 16, cx + 16, cy + 16], outline=pal["wall2"] + (255,), width=4)
        for _ in range(26):
            x = rng.uniform(0, HW)
            L = rng.uniform(80, 340)
            d.line([(x, 0), (x + rng.uniform(-8, 8), L)], fill=(60, 130, 60, 255), width=int(rng.uniform(5, 10)))
            for t in range(30, int(L), 46):
                d.ellipse([x - 12, t - 7, x + 12, t + 7], fill=(80, 160, 70, 255))
    elif theme == "l7":         # ship corridor: planks, ribs, portholes
        for y in range(0, floor_y, 34):
            d.line([(0, y), (HW, y)], fill=pal["wall2"] + (255,), width=4)
        for x in range(60, HW, 220):
            d.rectangle([x, 0, x + 34, floor_y], fill=pal["wall2"] + (255,))
            cx, cy = x + 120, floor_y * 0.42
            d.ellipse([cx - 46, cy - 46, cx + 46, cy + 46], fill=(170, 130, 70, 255), outline=(60, 42, 28, 255), width=6)
            d.ellipse([cx - 32, cy - 32, cx + 32, cy + 32], fill=(30, 70, 100, 255))
            d.arc([cx - 32, cy - 32, cx + 32, cy + 32], 200, 330, fill=(140, 200, 230, 255), width=5)
        d.line([(0, floor_y - 30), (HW, floor_y - 30)], fill=pal["accent"] + (255,), width=8)
    elif theme == "l8":         # dragon castle hall: banners, dragon carvings
        for y in range(0, floor_y, 56):
            off = 0 if (y // 56) % 2 == 0 else 60
            for x in range(-120, HW, 120):
                d.rectangle([x + off, y, x + off + 116, y + 52], fill=pal["wall"] + (255,), outline=pal["wall2"] + (255,), width=4)
        for x in range(120, HW, 300):
            d.rectangle([x, 40, x + 90, floor_y - 120], fill=(130, 24, 24, 255), outline=(60, 10, 10, 255), width=5)
            d.polygon([(x, floor_y - 120), (x + 45, floor_y - 80), (x + 90, floor_y - 120)], fill=(130, 24, 24, 255))
            d.ellipse([x + 20, 120, x + 70, 170], outline=(230, 170, 60, 255), width=6)
    for x in range(-600, HW + 600, 120):
        d.line([(HW / 2 + (x - HW / 2) * 0.6, floor_y), (x, HH)], fill=tuple(int(c * 0.7) for c in pal["floor"]) + (255,), width=3)
    im.alpha_composite(lay)
    for x in (220, 640, 1060):
        glow(im, x, 40, 190, pal["light"], 70)
        glow(im, x, 26, 30, pal["light"], 230, 8)
    if theme == "l6":
        particles(im, rng, 120, (230, 255, 150), (0, 0, HW, HH), 1, 3, (80, 220), 1.0)
        fog(im, (150, 220, 150), 0.22, 220, 67, 0.55, 1.0)
    if theme == "l7":
        fog(im, (150, 170, 190), 0.18, 220, 68, 0.6, 1.0)
    if theme == "l8":
        particles(im, rng, 200, (255, 150, 70), (0, 0, HW, HH), 1, 2.5, (100, 255), 0.4)
    vignette(im, 0.75)
    return grain(im, 4)


# ----------------------------------------------------------------------
# door styles (same 240x330 frame + 180x306 leaf layout as make_scenes_hd)
# ----------------------------------------------------------------------
def door_style_act2(style):
    DW, DH = HD.DW, HD.DH
    st = {
        "vine":   dict(frame=(96, 106, 88), frame2=(56, 64, 50), leaf=(92, 70, 44), leaf2=(64, 48, 28), metal=(200, 190, 120)),
        "port":   dict(frame=(120, 86, 54), frame2=(70, 48, 30), leaf=(150, 110, 66), leaf2=(104, 74, 44), metal=(214, 170, 80)),
        "dragon": dict(frame=(50, 36, 40), frame2=(24, 16, 18), leaf=(70, 30, 30), leaf2=(40, 16, 16), metal=(230, 170, 70)),
    }[style]
    rng = random.Random(len(style) * 7)
    fr = Image.new("RGBA", (DW, DH), (0, 0, 0, 0))
    d = ImageDraw.Draw(fr)
    ox, oy, ow, oh = 30, 24, 180, 306
    d.rectangle([0, 0, DW, DH], fill=st["frame"] + (255,))
    d.rectangle([ox - 12, oy - 12, ox + ow + 12, DH], fill=st["frame2"] + (255,))
    d.rectangle([ox, oy, ox + ow, DH], fill=(0, 0, 0, 0))
    if style == "vine":
        for y in range(0, DH, 40):
            d.line([(0, y), (DW, y)], fill=st["frame2"] + (255,), width=3)
        for _ in range(9):
            x = rng.choice([rng.uniform(2, 26), rng.uniform(DW - 26, DW - 2), rng.uniform(0, DW)])
            pts = [(x + math.sin(t * 0.08) * 6, t) for t in range(0, rng.randint(60, 200), 10)]
            d.line(pts, fill=(70, 150, 60, 255), width=5)
            for (px, py) in pts[::4]:
                d.ellipse([px - 7, py - 4, px + 7, py + 4], fill=(90, 180, 70, 255))
    if style == "port":
        for x in range(0, DW, 26):
            d.line([(x, 0), (x, DH)], fill=st["frame2"] + (255,), width=3)
        d.rectangle([0, 0, DW, 14], fill=st["metal"] + (255,))
    if style == "dragon":
        for x in (8, DW - 22):
            for y in range(20, DH, 50):
                d.polygon([(x, y), (x + 14, y + 10), (x, y + 20)], fill=st["metal"] + (255,))
        d.polygon([(DW / 2 - 40, 2), (DW / 2, 20), (DW / 2 + 40, 2)], fill=st["metal"] + (255,))
    leaf = Image.new("RGBA", (ow, oh), (0, 0, 0, 0))
    ld = ImageDraw.Draw(leaf)
    ld.rectangle([0, 0, ow, oh], fill=st["leaf"] + (255,), outline=st["leaf2"] + (255,), width=6)
    if style == "vine":
        for y in range(16, oh, 34):
            ld.line([(6, y), (ow - 6, y)], fill=st["leaf2"] + (255,), width=3)
        ld.ellipse([ow / 2 - 40, 70, ow / 2 + 40, 150], outline=st["metal"] + (255,), width=6)
        ld.polygon([(ow / 2, 82), (ow / 2 + 22, 110), (ow / 2, 138), (ow / 2 - 22, 110)], fill=st["metal"] + (255,))
    elif style == "port":
        for x in range(18, ow, 28):
            ld.line([(x, 6), (x, oh - 6)], fill=st["leaf2"] + (255,), width=3)
        ld.ellipse([ow / 2 - 44, 50, ow / 2 + 44, 138], fill=(170, 130, 60, 255), outline=(60, 40, 20, 255), width=6)
        ld.ellipse([ow / 2 - 32, 62, ow / 2 + 32, 126], fill=(40, 90, 120, 255))
        ld.arc([ow / 2 - 32, 62, ow / 2 + 32, 126], 200, 320, fill=(170, 220, 240, 255), width=5)
        for y in (190, 250):
            ld.rectangle([10, y, ow - 10, y + 12], fill=st["metal"] + (255,))
    elif style == "dragon":
        for y in (40, 150, 260):
            ld.rectangle([0, y, ow, y + 16], fill=(60, 60, 66, 255), outline=(20, 20, 24, 255), width=3)
            for x in range(14, ow, 30):
                ld.ellipse([x - 4, y + 4, x + 4, y + 12], fill=st["metal"] + (255,))
        cx, cy = ow / 2, 108
        ld.polygon([(cx, cy - 34), (cx + 28, cy - 4), (cx + 14, cy + 30), (cx - 14, cy + 30), (cx - 28, cy - 4)], fill=st["metal"] + (255,))
        ld.polygon([(cx - 8, cy - 4), (cx + 8, cy - 4), (cx, cy + 14)], fill=(255, 90, 40, 255))
    ld.ellipse([ow - 34, oh / 2 - 8, ow - 18, oh / 2 + 8], fill=st["metal"] + (255,))
    fr.save(os.path.join(SP, "doors", style + "_frame.png"))
    leaf.save(os.path.join(SP, "doors", style + "_leaf.png"))


def emblems_act2():
    S = 96

    def new():
        im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        return im, ImageDraw.Draw(im)

    out = {}
    im, d = new()                      # treasure chest
    d.rectangle([14, 44, 82, 84], fill=(170, 110, 50, 255), outline=(70, 40, 16, 255), width=4)
    d.pieslice([14, 18, 82, 70], 180, 360, fill=(190, 126, 60, 255), outline=(70, 40, 16, 255), width=4)
    d.rectangle([14, 42, 82, 50], fill=(255, 210, 90, 255))
    d.rectangle([42, 46, 54, 62], fill=(255, 230, 120, 255), outline=(70, 40, 16, 255), width=2)
    out["treasure"] = im
    im, d = new()                      # cursed rune
    d.ellipse([10, 10, 86, 86], outline=(190, 100, 255, 255), width=7)
    d.polygon([(48, 18), (70, 60), (26, 60)], outline=(220, 150, 255, 255), width=6)
    d.line([(48, 18), (48, 80)], fill=(220, 150, 255, 255), width=6)
    out["cursed"] = im
    im, d = new()                      # daily sun/calendar
    d.rectangle([16, 22, 80, 84], fill=(240, 240, 250, 255), outline=(80, 80, 96, 255), width=4)
    d.rectangle([16, 22, 80, 38], fill=(255, 110, 90, 255))
    for x in (30, 66):
        d.rectangle([x - 3, 12, x + 3, 30], fill=(80, 80, 96, 255))
    d.ellipse([36, 46, 60, 70], fill=(255, 200, 70, 255))
    out["daily"] = im
    for k, im in out.items():
        g = im.filter(ImageFilter.GaussianBlur(4))
        base = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        base.alpha_composite(g)
        base.alpha_composite(im)
        base.save(os.path.join(SP, "doors", "emblem_%s.png" % k))


def main():
    for name, fn in (("jungle", hd_jungle), ("sea", hd_sea), ("spire", hd_spire), ("crash", hd_crash)):
        save_jpg(fn(), os.path.join(SP, "scenes", "hd_%s.jpg" % name), 84)
        print("scene", name)
    for t in ("l6", "l7", "l8"):
        save_jpg(hall_act2(t), os.path.join(SP, "halls", "hall_%s.jpg" % t), 85)
    print("halls")
    for s in ("vine", "port", "dragon"):
        door_style_act2(s)
    emblems_act2()
    print("doors")


if __name__ == "__main__":
    main()
