#!/usr/bin/env python3
"""
War Room - Steps 30-33 art: pets, emote icons, minigame art, new trophies.

  python3 tools/make_social_art.py
    assets/sprites/pets/<pet>_<idle|run>.png   64 px frames, 4 columns, rows: facing right / facing left
    assets/sprites/pets/<pet>_card.png          192 px Locker / intermission card
    assets/sprites/emotes/<emoji>.png           64 px emoji badges
    assets/sprites/ui/trophy_<id>(_locked|_big).png
    assets/sprites/minigames/*.png              cups, gem, runes, quick-draw target
"""
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SP = os.path.join(ROOT, "assets", "sprites")
K = 4
INK = (22, 20, 26, 255)


def C(r, g, b, a=255):
    return (r, g, b, a)


def sh(c, k):
    if k < 0:
        return tuple(int(v * (1 + k)) for v in c[:3]) + (c[3] if len(c) > 3 else 255,)
    return tuple(int(v + (255 - v) * k) for v in c[:3]) + (c[3] if len(c) > 3 else 255,)


def save(im, sub, name):
    d = os.path.join(SP, sub)
    os.makedirs(d, exist_ok=True)
    im.save(os.path.join(d, name), optimize=True)


def canvas(w, h):
    im = Image.new("RGBA", (w * K, h * K), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def down(im, w, h):
    return im.resize((w, h), Image.LANCZOS)


def ell(d, cx, cy, rx, ry, fill, ow=1.4):
    if ow:
        d.ellipse([(cx - rx - ow) * K, (cy - ry - ow) * K, (cx + rx + ow) * K, (cy + ry + ow) * K], fill=INK)
    d.ellipse([(cx - rx) * K, (cy - ry) * K, (cx + rx) * K, (cy + ry) * K], fill=fill)


def shaded(d, cx, cy, rx, ry, col, ow=1.4):
    """3-tone blob: shadow, body, highlight"""
    ell(d, cx, cy, rx, ry, sh(col, -0.35), ow)
    ell(d, cx - rx * 0.1, cy - ry * 0.12, rx * 0.86, ry * 0.8, col, 0)
    ell(d, cx - rx * 0.32, cy - ry * 0.38, rx * 0.36, ry * 0.26, sh(col, 0.45), 0)


def poly(d, pts, fill, ow=1.4):
    if ow:
        cx = sum(p[0] for p in pts) / len(pts)
        cy = sum(p[1] for p in pts) / len(pts)
        g = []
        for x, y in pts:
            ln = max(0.01, math.hypot(x - cx, y - cy))
            g.append(((x + (x - cx) / ln * ow) * K, (y + (y - cy) / ln * ow) * K))
        d.polygon(g, fill=INK)
    d.polygon([(x * K, y * K) for x, y in pts], fill=fill)


def line(d, pts, w, fill):
    d.line([(x * K, y * K) for x, y in pts], fill=fill, width=max(1, int(w * K)), joint="curve")


def eye(d, x, y, r=2.6, col=C(30, 26, 34), blink=False):
    if blink:
        line(d, [(x - r, y), (x + r, y)], 1.0, INK)
        return
    ell(d, x, y, r, r * 1.15, col, 0.6)
    ell(d, x - r * 0.35, y - r * 0.45, r * 0.38, r * 0.38, C(255, 255, 255), 0)


# ----------------------------------------------------------------------
# pets (drawn facing right in a 64x64 frame, feet at y=52)
# ----------------------------------------------------------------------
def fox(t, run):
    im, d = canvas(64, 64)
    bob = math.sin(t * 2 * math.pi) * (2.2 if run else 0.8)
    leg = math.sin(t * 2 * math.pi) * (4 if run else 0)
    ell(d, 32, 54, 15, 3.5, C(0, 0, 0, 70), 0)
    fur, belly = C(214, 236, 252), C(250, 252, 255)
    # tail
    sway = math.sin(t * 2 * math.pi + 1) * 4
    poly(d, [(18, 40 + bob), (6, 30 + sway), (4, 20 + sway), (12, 24 + sway), (22, 36 + bob)], sh(fur, -0.1))
    poly(d, [(5, 22 + sway), (9, 18 + sway), (11, 25 + sway)], C(255, 255, 255), 0)
    # legs
    for x0, ph in ((24, 1), (38, -1)):
        line(d, [(x0, 44 + bob), (x0 + leg * ph * 0.5, 52)], 3.2, INK)
        line(d, [(x0, 44 + bob), (x0 + leg * ph * 0.5, 52)], 2.0, sh(fur, -0.2))
    shaded(d, 30, 40 + bob, 13, 8, fur)
    ell(d, 32, 44 + bob, 8, 3.5, belly, 0)
    # head
    hy = 30 + bob
    for ex, tilt in ((36, -3), (44, 3)):
        poly(d, [(ex - 3, hy - 5), (ex + tilt, hy - 15), (ex + 4, hy - 4)], fur)
        poly(d, [(ex - 1, hy - 6), (ex + tilt * 0.8, hy - 12), (ex + 2.5, hy - 5)], C(190, 140, 160), 0)
    shaded(d, 40, hy, 9, 8, fur)
    poly(d, [(44, hy + 1), (54, hy + 3), (46, hy + 6)], belly)
    ell(d, 54, hy + 3, 1.6, 1.4, INK, 0)
    eye(d, 44, hy - 1, 2.2, C(60, 110, 160), blink=(not run and 0.82 < t < 0.9))
    ell(d, 46, hy + 3, 2, 1.2, C(255, 160, 170, 140), 0)   # blush
    return im


def wisp(t, run):
    im, d = canvas(64, 64)
    hover = math.sin(t * 2 * math.pi) * 2.5
    ell(d, 32, 55, 10 - hover * 0.6, 2.6, C(0, 0, 0, 60), 0)
    glow = Image.new("RGBA", im.size, (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([22 * K, (44 + hover) * K, 42 * K, (54 + hover) * K], fill=(255, 210, 90, 150))
    im.alpha_composite(glow.filter(ImageFilter.GaussianBlur(3 * K)))
    d = ImageDraw.Draw(im)
    cy = 34 + hover
    body = C(196, 168, 92)
    # rotor arms
    spin = t * 4 * math.pi
    for sx in (-1, 1):
        line(d, [(32, cy - 6), (32 + sx * 15, cy - 11)], 2.6, INK)
        line(d, [(32, cy - 6), (32 + sx * 15, cy - 11)], 1.4, sh(body, -0.2))
        w = abs(math.cos(spin + sx)) * 7 + 1
        ell(d, 32 + sx * 15, cy - 12, w, 1.6, C(220, 230, 240, 200), 0.6)
    shaded(d, 32, cy, 11, 10, body)
    line(d, [(23, cy + 3), (41, cy + 3)], 1.2, sh(body, -0.4))
    for x in (25, 39):
        ell(d, x, cy + 6, 1.2, 1.2, C(230, 230, 236), 0.4)
    # lens eye looking ahead
    ell(d, 37, cy - 1, 5.4, 5.4, C(40, 44, 52), 1)
    ell(d, 37.5, cy - 1, 3.4, 3.4, C(255, 214, 90) if not run else C(255, 170, 70), 0)
    ell(d, 36.2, cy - 2.4, 1.2, 1.2, C(255, 255, 240), 0)
    line(d, [(30, cy - 10), (28, cy - 18)], 1.2, INK)
    ell(d, 28, cy - 19, 1.8, 1.8, C(255, 90, 80) if int(t * 8) % 2 else C(160, 60, 50), 0.6)
    # Crown insignia scratched out
    line(d, [(25, cy - 2), (29, cy + 1)], 1, C(120, 60, 50))
    return im


def moss(t, run):
    im, d = canvas(64, 64)
    hop = abs(math.sin(t * 2 * math.pi)) * (5 if run else 1.2)
    sq = 1 + (0.08 if hop < 0.8 else 0) - hop * 0.01
    ell(d, 32, 54, 13 - hop * 0.5, 3, C(0, 0, 0, 70), 0)
    col = C(110, 176, 84)
    cy = 42 - hop
    for x0 in (25, 38):
        ell(d, x0, 51 - hop * 0.4, 3, 2, sh(col, -0.3), 0.8)
    shaded(d, 32, cy, 14 * sq, 11 / sq, col)
    # mossy texture + flowers
    for (x, y) in ((24, cy - 2), (29, cy + 5), (38, cy + 4), (35, cy - 6)):
        ell(d, x, y, 1.6, 1.2, sh(col, -0.25), 0)
    for (x, y, fc) in ((22, cy - 6, C(255, 230, 120)), (41, cy - 7, C(255, 150, 190))):
        for k in range(5):
            a = k * 2 * math.pi / 5
            ell(d, x + math.cos(a) * 1.8, y + math.sin(a) * 1.8, 1.4, 1.4, fc, 0.4)
        ell(d, x, y, 1, 1, C(255, 250, 220), 0)
    # sprout
    sway = math.sin(t * 2 * math.pi) * 2
    line(d, [(32, cy - 10), (32 + sway, cy - 18)], 1.6, C(60, 120, 50))
    poly(d, [(32 + sway, cy - 18), (24 + sway, cy - 22), (30 + sway, cy - 15)], C(140, 210, 100))
    poly(d, [(32 + sway, cy - 18), (40 + sway, cy - 23), (35 + sway, cy - 15)], C(120, 196, 90))
    # face
    eye(d, 35, cy - 1, 2.2, C(30, 50, 30), blink=(not run and 0.6 < t < 0.68))
    eye(d, 42, cy - 1, 2.2, C(30, 50, 30), blink=(not run and 0.6 < t < 0.68))
    line(d, [(37, cy + 4), (38.5, cy + 5), (40, cy + 4)], 0.9, INK)
    ell(d, 33, cy + 3, 2, 1.1, C(255, 150, 160, 140), 0)
    ell(d, 44, cy + 3, 2, 1.1, C(255, 150, 160, 140), 0)
    return im


PET_ART = {"fox": fox, "wisp": wisp, "moss": moss}


def rim(img):
    a = img.split()[3]
    inner = a.filter(ImageFilter.MinFilter(3))
    from PIL import ImageChops
    edge = ImageChops.subtract(inner, ImageChops.offset(inner, 1, 2)).point(lambda v: 90 if v > 128 else 0)
    layer = Image.new("RGBA", img.size, (255, 240, 200, 0))
    layer.putalpha(edge)
    return Image.alpha_composite(img, layer)


def pets():
    for pid, fn in PET_ART.items():
        for anim, run in (("idle", False), ("run", True)):
            sheet = Image.new("RGBA", (64 * 4, 64 * 2), (0, 0, 0, 0))
            for f in range(4):
                fr = rim(down(fn(f / 4.0, run), 64, 64))
                sheet.alpha_composite(fr, (f * 64, 0))
                sheet.alpha_composite(fr.transpose(Image.FLIP_LEFT_RIGHT), (f * 64, 64))
            save(sheet, "pets", "%s_%s.png" % (pid, anim))
        big = fn(0.0, False)
        card = Image.new("RGBA", (192, 192), (0, 0, 0, 0))
        dd = ImageDraw.Draw(card)
        dd.rounded_rectangle([3, 3, 188, 188], radius=26, fill=(24, 28, 38, 255), outline=(255, 211, 90, 220), width=4)
        g = Image.new("RGBA", (192, 192), (0, 0, 0, 0))
        ImageDraw.Draw(g).ellipse([40, 40, 152, 152], fill=(255, 220, 140, 70))
        card.alpha_composite(g.filter(ImageFilter.GaussianBlur(16)))
        b = rim(big.resize((176, 176), Image.LANCZOS))
        card.alpha_composite(b, (8, 0))
        save(card, "pets", "%s_card.png" % pid)


# ----------------------------------------------------------------------
# emoji badges
# ----------------------------------------------------------------------
def emoji(kind):
    im, d = canvas(64, 64)
    face = C(255, 206, 84)
    if kind == "angry":
        face = C(255, 120, 90)
    if kind == "sad":
        face = C(140, 186, 255)
    if kind == "thumbs":
        ell(d, 32, 32, 27, 27, C(80, 150, 90))
        ell(d, 30, 29, 22, 22, C(120, 196, 120), 0)
        poly(d, [(20, 34), (30, 34), (30, 48), (20, 48)], C(255, 214, 160), 1.2)
        poly(d, [(30, 30), (36, 14), (41, 15), (40, 28), (48, 28), (48, 48), (30, 48)], C(255, 214, 160), 1.2)
        for y in (34, 39, 44):
            line(d, [(40, y), (48, y)], 1, sh(C(255, 214, 160), -0.35))
        return down(im, 64, 64)
    ell(d, 32, 32, 27, 27, sh(face, -0.25))
    ell(d, 30, 29, 23, 23, face, 0)
    ell(d, 22, 19, 8, 5, sh(face, 0.5), 0)
    if kind == "happy":
        for x in (23, 41):
            line(d, [(x - 4, 27), (x, 23), (x + 4, 27)], 2.4, INK)
        d.chord([18 * K, 30 * K, 46 * K, 50 * K], 0, 180, fill=INK)
        d.chord([22 * K, 34 * K, 42 * K, 47 * K], 20, 160, fill=C(230, 90, 90))
    elif kind == "laughing":
        for x in (23, 41):
            line(d, [(x - 4, 24), (x + 2, 27), (x - 4, 30)] if x < 32 else [(x + 4, 24), (x - 2, 27), (x + 4, 30)], 2.4, INK)
        d.chord([16 * K, 30 * K, 48 * K, 54 * K], 0, 180, fill=INK)
        d.rectangle([19 * K, 42 * K, 45 * K, 45 * K], fill=C(255, 255, 255))
        for x in (12, 52):
            ell(d, x, 33, 3, 5, C(130, 200, 255), 0.6)
    elif kind == "sad":
        for x in (23, 41):
            ell(d, x, 27, 3, 4, INK, 0)
        line(d, [(22, 46), (32, 40), (42, 46)], 2.6, INK)
        ell(d, 43, 36, 2.6, 4, C(90, 160, 255), 0.6)
        line(d, [(17, 20), (26, 17)], 2, INK)
        line(d, [(47, 20), (38, 17)], 2, INK)
    elif kind == "angry":
        for x in (23, 41):
            ell(d, x, 29, 3, 3, INK, 0)
        line(d, [(16, 19), (28, 25)], 3, INK)
        line(d, [(48, 19), (36, 25)], 3, INK)
        line(d, [(22, 45), (32, 41), (42, 45)], 2.6, INK)
        line(d, [(46, 8), (50, 14), (55, 10)], 2, C(200, 40, 40))
    elif kind == "surprised":
        for x in (23, 41):
            ell(d, x, 26, 4, 5, C(255, 255, 255), 1.2)
            ell(d, x, 27, 2, 2.4, INK, 0)
        ell(d, 32, 43, 5, 6.5, INK, 0)
        line(d, [(16, 15), (27, 14)], 2, INK)
        line(d, [(48, 15), (37, 14)], 2, INK)
    elif kind == "love":
        for x in (23, 41):
            heart(d, x, 27, 6, C(230, 50, 80))
        d.chord([22 * K, 34 * K, 42 * K, 48 * K], 0, 180, fill=INK)
    elif kind == "cool":
        poly(d, [(12, 22), (52, 22), (50, 26), (44, 32), (36, 32), (33, 26), (31, 26), (28, 32), (20, 32), (14, 26)], C(30, 30, 40), 0.8)
        line(d, [(16, 24), (22, 24)], 1.4, C(150, 200, 255))
        line(d, [(24, 44), (36, 44), (42, 40)], 2.6, INK)
    return down(im, 64, 64)


def heart(d, x, y, s, col):
    ell(d, x - s * 0.45, y - s * 0.2, s * 0.55, s * 0.55, col, 0.6)
    ell(d, x + s * 0.45, y - s * 0.2, s * 0.55, s * 0.55, col, 0.6)
    poly(d, [(x - s, y), (x + s, y), (x, y + s * 1.05)], col, 0.6)
    ell(d, x - s * 0.45, y - s * 0.2, s * 0.5, s * 0.5, col, 0)
    ell(d, x + s * 0.45, y - s * 0.2, s * 0.5, s * 0.5, col, 0)


def emotes():
    for k in ("happy", "sad", "angry", "surprised", "laughing", "love", "cool", "thumbs"):
        save(emoji(k), "emotes", k + ".png")


# ----------------------------------------------------------------------
# minigame art
# ----------------------------------------------------------------------
def minigame_art():
    im, d = canvas(72, 72)                       # cup
    poly(d, [(14, 64), (58, 64), (50, 14), (22, 14)], C(150, 92, 52))
    poly(d, [(18, 60), (32, 60), (28, 18), (24, 18)], C(196, 132, 80), 0)
    ell(d, 36, 14, 14, 4, C(110, 66, 38))
    for y in (30, 46):
        line(d, [(18, y), (54, y)], 2, C(226, 186, 80))
    save(down(im, 72, 72), "minigames", "cup.png")
    im, d = canvas(32, 32)                       # gem
    poly(d, [(16, 3), (28, 12), (16, 29), (4, 12)], C(90, 220, 255))
    poly(d, [(16, 3), (22, 12), (16, 29), (10, 12)], C(170, 240, 255), 0)
    line(d, [(4, 12), (28, 12)], 1, C(40, 120, 160))
    save(down(im, 32, 32), "minigames", "gem.png")
    cols = [C(255, 120, 90), C(110, 210, 120), C(110, 170, 255), C(255, 214, 90)]
    for i, col in enumerate(cols):               # runes
        im, d = canvas(80, 80)
        poly(d, [(40, 4), (74, 22), (74, 58), (40, 76), (6, 58), (6, 22)], sh(col, -0.55), 2)
        poly(d, [(40, 10), (68, 25), (68, 55), (40, 70), (12, 55), (12, 25)], sh(col, -0.25), 0)
        g = [[(40, 20), (40, 60), (28, 46), (52, 34)], [(26, 24), (54, 24), (40, 56), (26, 24)],
             [(26, 56), (40, 22), (54, 56), (32, 44), (48, 44)], [(28, 30), (52, 30), (40, 58), (28, 30), (40, 20), (52, 30)]][i]
        line(d, g, 4.2, col)
        save(down(im, 80, 80), "minigames", "rune_%d.png" % i)
    im, d = canvas(96, 96)                       # quick-draw target
    for r, c in ((44, C(240, 236, 226)), (34, C(210, 60, 50)), (24, C(240, 236, 226)), (14, C(210, 60, 50)), (5, C(255, 214, 90))):
        ell(d, 48, 48, r, r, c, 1.2)
    save(down(im, 96, 96), "minigames", "target.png")


# ----------------------------------------------------------------------
# trophies
# ----------------------------------------------------------------------
def trophies():
    import sys
    sys.path.insert(0, os.path.dirname(__file__))
    import make_act2_sprites as A2
    old = A2.glyph2

    def g3(d, g, cx, cy, s, bg):
        W = (255, 255, 255, 255)

        def P(x, y):
            return (cx + x * s, cy + y * s)
        if g == "paw":
            d.ellipse([P(-0.55, -0.05)[0], P(0, -0.05)[1], P(0.55, 0.9)[0], P(0, 0.9)[1]], fill=W)
            for x, y in ((-0.75, -0.35), (-0.3, -0.8), (0.3, -0.8), (0.75, -0.35)):
                d.ellipse([P(x - 0.22, y - 0.25)[0], P(0, y - 0.25)[1], P(x + 0.22, y + 0.25)[0], P(0, y + 0.25)[1]], fill=W)
        elif g == "heart":
            for x in (-0.42, 0.42):
                d.ellipse([P(x - 0.5, -0.75)[0], P(0, -0.75)[1], P(x + 0.5, 0.2)[0], P(0, 0.2)[1]], fill=W)
            d.polygon([P(-0.9, -0.15), P(0.9, -0.15), P(0, 0.95)], fill=W)
        elif g == "cross":
            d.rectangle([P(-0.28, -0.9), P(0.28, 0.9)], fill=W)
            d.rectangle([P(-0.9, -0.28), P(0.9, 0.28)], fill=W)
        elif g == "fork":
            d.line([P(0, 0.95), P(0, 0.05)], fill=W, width=max(1, int(0.24 * s)))
            d.line([P(0, 0.1), P(-0.7, -0.75)], fill=W, width=max(1, int(0.24 * s)))
            d.line([P(0, 0.1), P(0.7, -0.75)], fill=W, width=max(1, int(0.24 * s)))
        elif g == "speech":
            d.rounded_rectangle([P(-0.95, -0.75), P(0.95, 0.45)], radius=int(0.3 * s), fill=W)
            d.polygon([P(-0.4, 0.4), P(-0.1, 0.4), P(-0.55, 0.95)], fill=W)
        elif g == "music":
            d.line([P(-0.35, 0.6), P(-0.35, -0.75), P(0.7, -0.95), P(0.7, 0.4)], fill=W, width=max(1, int(0.2 * s)))
            for x, y in ((-0.55, 0.62), (0.5, 0.42)):
                d.ellipse([P(x - 0.3, y - 0.22)[0], P(0, y - 0.22)[1], P(x + 0.3, y + 0.22)[0], P(0, y + 0.22)[1]], fill=W)
        elif g == "dice":
            d.rounded_rectangle([P(-0.8, -0.8), P(0.8, 0.8)], radius=int(0.25 * s), fill=W)
            for x, y in ((-0.4, -0.4), (0.4, 0.4), (0, 0), (-0.4, 0.4), (0.4, -0.4)):
                d.ellipse([P(x - 0.13, y - 0.13), P(x + 0.13, y + 0.13)], fill=bg)
        elif g == "joystick":
            d.rounded_rectangle([P(-0.9, 0.3), P(0.9, 0.85)], radius=int(0.15 * s), fill=W)
            d.line([P(0, 0.35), P(0.25, -0.45)], fill=W, width=max(1, int(0.2 * s)))
            d.ellipse([P(0.0, -0.8), P(0.5, -0.3)], fill=(255, 90, 80, 255))
        else:
            old(d, g, cx, cy, s, bg)
    A2.glyph2 = g3
    ART = {"adopt": ((90, 160, 200), "paw"), "petmax": ((200, 150, 60), "paw"), "revived": ((210, 70, 90), "heart"),
           "samaritan": ((200, 60, 60), "cross"), "crossroads": ((120, 110, 90), "fork"), "revenge": ((150, 40, 50), "skull"),
           "showtime": ((90, 120, 200), "speech"), "dancefloor": ((180, 90, 200), "music"), "gameon": ((70, 150, 110), "dice"),
           "arcade": ((210, 120, 50), "joystick"),
           "duel_win": ((170, 60, 50), "swords"), "duel_close": ((200, 90, 60), "heart"), "duel_flawless": ((70, 140, 170), "star"),
           "duel_sweep": ((200, 160, 50), "crown"), "duel_comeback": ((120, 80, 190), "bolt"), "duel_streak": ((220, 110, 40), "flame"),
           "coop_boss": ((60, 130, 90), "skull"), "coop_revive": ((80, 160, 120), "heart"), "coop_clean": ((70, 150, 200), "star"),
           "throne": ((180, 50, 30), "crown"),
           # step 66: the room people's trophies (Unchained = Pell, Ward of the Shrine = Sefa)
           "pell": ((150, 120, 80), "heart"), "sefa": ((140, 100, 200), "star")}
    for tid, (col, g) in ART.items():
        A2.save(A2.badge(col, g), "ui", "trophy_%s.png" % tid)
        A2.save(A2.badge(col, g, locked=True), "ui", "trophy_%s_locked.png" % tid)
        A2.save(A2.badge(col, g, size=96), "ui", "trophy_%s_big.png" % tid)


if __name__ == "__main__":
    if "--trophies" in sys.argv:
        trophies(); raise SystemExit
    pets()
    emotes()
    minigame_art()
    trophies()
    print("social art done")
