#!/usr/bin/env python3
"""
War Room - Act II sprites that are not capsule humanoids, plus new icons.

  enemies/wyrmling/gun_<anim>.png      small dragon (8 dirs, 96 px frames)
  enemies/mimic/blade_<anim>.png       the door that bites (8 dirs, 96 px)
  space-free bosses: boss/leviathan_head.png (3 x 256), leviathan_body.png,
                     leviathan_tail.png, boss/dragon.png (3 x 384)
  hd6/story/leviathan.png, hd6/story/dragon.png   story close-ups (768 px)
  fx3/*.png        rocket, grenades, harpoon, dart, cannonball, water bolt,
                   gadget crate, treasure chest, elite crown
  fx2/hazard_quicksand.png, fx2/hazard_thorns.png
  ui/perk_<id>.png for the v3 perks, ui/gadget_<id>.png, ui/sig_<new fighters>.png,
  ui/trophy_<id>(_locked|_big).png for the v3 trophies
  icons/blade_|pistol_<new fighter>.png, fx/slash_|bullet_<new fighter>.png,
  ships/<new fighter>.png
All procedural (Pillow).  Usage: python3 tools/make_act2_sprites.py
"""
import math
import os
import sys
import random

from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SP = os.path.join(ROOT, "assets", "sprites")
K = 4
OUT = (20, 22, 26, 255)
DIRS = [0, 45, 90, 135, 180, 225, 270, 315]


def C(r, g, b, a=255):
    return (r, g, b, a)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3)) + (255,)


def canvas(w, h):
    im = Image.new("RGBA", (int(w * K), int(h * K)), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def down(im, w, h):
    return im.resize((int(w), int(h)), Image.LANCZOS)


def save(im, sub, name):
    d = os.path.join(SP, sub)
    os.makedirs(d, exist_ok=True)
    im.save(os.path.join(d, name))


def poly(d, pts, fill, ow=1.6):
    pts = [(x * K, y * K) for x, y in pts]
    if ow:
        d.line(pts + [pts[0]], fill=OUT, width=int(ow * 2 * K), joint="curve")
    d.polygon(pts, fill=fill)


def ell(d, cx, cy, rx, ry, fill, ow=1.4):
    if ow:
        d.ellipse([(cx - rx - ow) * K, (cy - ry - ow) * K, (cx + rx + ow) * K, (cy + ry + ow) * K], fill=OUT)
    d.ellipse([(cx - rx) * K, (cy - ry) * K, (cx + rx) * K, (cy + ry) * K], fill=fill)


def line(d, pts, fill, w):
    d.line([(x * K, y * K) for x, y in pts], fill=fill, width=max(1, int(w * K)), joint="curve")


# ======================================================================
# WYRMLING (east-facing art, rotated per direction)
# ======================================================================
WY = dict(body=C(170, 56, 46), belly=C(240, 150, 70), wing=C(120, 40, 40), wing2=C(200, 90, 60), horn=C(240, 220, 180), eye=C(255, 230, 90))


def wyrm_frame(flap, mouth=0.0, fade=0.0, fold=0.0):
    F = 96
    im, d = canvas(F, F)
    cx, cy = 48, 48
    span = 30 * (1 - fold) * (0.55 + 0.45 * flap)
    # shadow
    d.ellipse([(cx - 20) * K, (cy + 18) * K, (cx + 20) * K, (cy + 26) * K], fill=(0, 0, 0, 60))
    # tail
    line(d, [(cx - 12, cy), (cx - 24, cy + 4), (cx - 34, cy - 2), (cx - 40, cy + 2)], OUT, 6)
    line(d, [(cx - 12, cy), (cx - 24, cy + 4), (cx - 34, cy - 2), (cx - 40, cy + 2)], WY["body"], 4)
    poly(d, [(cx - 40, cy + 2), (cx - 47, cy - 4), (cx - 45, cy + 6)], WY["wing2"], 1)
    # wings (top-down: spread to both sides)
    for s in (-1, 1):
        tip = (cx - 4, cy + s * (10 + span))
        poly(d, [(cx + 4, cy + s * 4), (cx - 2, cy + s * (6 + span * 0.6)), tip, (cx - 16, cy + s * (6 + span * 0.7)), (cx - 12, cy + s * 4)], WY["wing"], 1.2)
        line(d, [(cx + 2, cy + s * 4), tip], WY["wing2"], 1.4)
        line(d, [(cx - 6, cy + s * 5), (cx - 12, cy + s * (6 + span * 0.7))], WY["wing2"], 1.0)
    # body + neck + head
    ell(d, cx, cy, 14, 9, WY["body"])
    ell(d, cx + 2, cy + 1, 8, 4.5, WY["belly"], 0)
    line(d, [(cx + 10, cy), (cx + 18, cy - 1)], OUT, 7)
    line(d, [(cx + 10, cy), (cx + 18, cy - 1)], WY["body"], 5)
    ell(d, cx + 22, cy - 1, 7, 5.5, WY["body"])
    poly(d, [(cx + 26, cy - 4), (cx + 33, cy - 2 - 3 * mouth), (cx + 33, cy + 1 + 3 * mouth), (cx + 26, cy + 2)], WY["body"], 1)
    for s in (-1, 1):
        poly(d, [(cx + 19, cy + s * 3), (cx + 12, cy + s * 8), (cx + 17, cy + s * 2)], WY["horn"], 0.8)
        ell(d, cx + 24, cy + s * 2.6, 1.3, 1.1, WY["eye"], 0)
    if mouth > 0.3:
        glow = Image.new("RGBA", im.size, (0, 0, 0, 0))
        ImageDraw.Draw(glow).ellipse([(cx + 32) * K, (cy - 6) * K, (cx + 46) * K, (cy + 6) * K], fill=(255, 160, 60, 220))
        im.alpha_composite(glow.filter(ImageFilter.GaussianBlur(2 * K)))
    im = down(im, F, F)
    if fade > 0:
        a = im.getchannel("A").point(lambda v: int(v * (1 - fade)))
        im.putalpha(a)
    return im


def wyrm_sheets():
    out = os.path.join(SP, "enemies", "wyrmling")
    os.makedirs(out, exist_ok=True)
    anims = {
        "idle": [dict(flap=0.2), dict(flap=1.0)],
        "walk": [dict(flap=f) for f in (0.0, 0.4, 0.8, 1.0, 0.7, 0.3)],
        "shoot": [dict(flap=0.6, mouth=0.6), dict(flap=0.4, mouth=1.0)],
        "death": [dict(flap=0.2, fold=0.3), dict(flap=0.0, fold=0.6, fade=0.15), dict(flap=0.0, fold=0.9, fade=0.35),
                  dict(flap=0.0, fold=1.0, fade=0.6), dict(flap=0.0, fold=1.0, fade=0.85)],
    }
    for name, frames in anims.items():
        F = 96
        sheet = Image.new("RGBA", (F * len(frames), F * 8), (0, 0, 0, 0))
        base = [wyrm_frame(**f) for f in frames]
        for row, deg in enumerate(DIRS):
            for col, b in enumerate(base):
                sheet.paste(b.rotate(-deg, resample=Image.BICUBIC), (col * F, row * F))
        sheet.save(os.path.join(out, "gun_%s.png" % name))


# ======================================================================
# MIMIC (front-facing door creature)
# ======================================================================
def mimic_frame(hop=0.0, mouth=0.0, tongue=0.0, fall=0.0, fade=0.0):
    F = 96
    im, d = canvas(F, F)
    cx, base = 48, 70 - hop * 10
    d.ellipse([(cx - 20) * K, 72 * K, (cx + 20) * K, 80 * K], fill=(0, 0, 0, 70))
    if fall > 0:
        # tipped over, splintered
        poly(d, [(cx - 30, 70), (cx + 30, 64 + fall * 4), (cx + 30, 76), (cx - 30, 78)], C(120, 80, 46))
        for k in range(4):
            line(d, [(cx - 20 + k * 12, 68), (cx - 16 + k * 12, 76)], C(80, 52, 30), 1.4)
    else:
        for s in (-1, 1):   # stubby legs
            line(d, [(cx + s * 9, base - 2), (cx + s * 12, base + 6)], OUT, 6)
            line(d, [(cx + s * 9, base - 2), (cx + s * 12, base + 6)], C(110, 76, 44), 4)
        top = base - 50
        poly(d, [(cx - 18, base), (cx - 18, top), (cx + 18, top), (cx + 18, base)], C(84, 58, 36), 1.6)     # frame
        poly(d, [(cx - 15, base - 1), (cx - 15, top + 3), (cx + 15, top + 3), (cx + 15, base - 1)], C(138, 94, 54), 0.8)
        for k in range(3):
            line(d, [(cx - 15 + k * 10 + 5, top + 4), (cx - 15 + k * 10 + 5, base - 2)], C(110, 74, 42), 1)
        # eyes
        for s in (-1, 1):
            ell(d, cx + s * 7, top + 11, 4, 4.2, C(255, 240, 120), 1)
            ell(d, cx + s * 7, top + 11.5, 1.6, 2.6, C(30, 10, 10), 0)
        # mouth with teeth
        my = top + 28
        gap = 2 + mouth * 12
        poly(d, [(cx - 14, my - gap / 2), (cx + 14, my - gap / 2), (cx + 14, my + gap / 2), (cx - 14, my + gap / 2)], C(60, 10, 14), 0.8)
        for k in range(6):
            x0 = cx - 13 + k * 5
            poly(d, [(x0, my - gap / 2), (x0 + 2.5, my - gap / 2 + 3), (x0 + 5, my - gap / 2)], C(250, 246, 230), 0)
            poly(d, [(x0, my + gap / 2), (x0 + 2.5, my + gap / 2 - 3), (x0 + 5, my + gap / 2)], C(250, 246, 230), 0)
        if tongue > 0:
            line(d, [(cx, my), (cx + 8, my + 8 * tongue), (cx + 2, my + 20 * tongue)], C(220, 70, 90), 4)
        ell(d, cx + 11, top + 34, 1.8, 1.8, C(220, 190, 90), 0.6)   # handle
    im = down(im, F, F)
    if fade > 0:
        im.putalpha(im.getchannel("A").point(lambda v: int(v * (1 - fade))))
    return im


def mimic_sheets():
    out = os.path.join(SP, "enemies", "mimic")
    os.makedirs(out, exist_ok=True)
    anims = {
        "idle": [dict(mouth=0.0), dict(mouth=0.15)],
        "walk": [dict(hop=h, mouth=0.2) for h in (0.0, 0.5, 1.0, 1.0, 0.5, 0.0)],
        "slash": [dict(mouth=0.5), dict(mouth=1.0, tongue=0.6), dict(mouth=0.7, tongue=1.0)],
        "death": [dict(mouth=0.6), dict(fall=0.2), dict(fall=0.6), dict(fall=1.0, fade=0.3), dict(fall=1.0, fade=0.7)],
    }
    for name, frames in anims.items():
        F = 96
        sheet = Image.new("RGBA", (F * len(frames), F * 8), (0, 0, 0, 0))
        base = [mimic_frame(**f) for f in frames]
        for row in range(8):
            for col, b in enumerate(base):
                img = b.transpose(Image.FLIP_LEFT_RIGHT) if row in (3, 4, 5) else b
                sheet.paste(img, (col * F, row * F))
        sheet.save(os.path.join(out, "blade_%s.png" % name))


# ======================================================================
# LEVIATHAN (head / body / tail, top-down, east-facing)
# ======================================================================
LV = dict(skin=C(40, 110, 104), skin2=C(70, 160, 140), belly=C(150, 210, 180), fin=C(40, 170, 160), eye=C(200, 255, 120), mouth=C(70, 14, 24))


def lev_head(openk):
    S = 256
    im, d = canvas(S, S)
    cx, cy = 128, 128
    for s in (-1, 1):    # frills
        for k in range(4):
            a = math.radians(140 + k * 18) * s
            poly(d, [(cx - 20, cy + s * 18), (cx - 20 + math.cos(a) * 70, cy + math.sin(a) * 70 * 1.0), (cx - 4, cy + s * 30)], LV["fin"], 1.4)
    jaw = 16 + openk * 34
    poly(d, [(cx - 50, cy - 40), (cx + 40, cy - 30), (cx + 92, cy - jaw * 0.4 - 6), (cx + 92, cy + jaw * 0.4 + 6), (cx + 40, cy + 30), (cx - 50, cy + 40)], LV["skin"], 2)
    if openk > 0.1:
        poly(d, [(cx + 20, cy - jaw * 0.32), (cx + 90, cy - jaw * 0.38), (cx + 90, cy + jaw * 0.38), (cx + 20, cy + jaw * 0.32)], LV["mouth"], 0)
        for k in range(7):
            x0 = cx + 26 + k * 9
            for s in (-1, 1):
                poly(d, [(x0, cy + s * jaw * 0.36), (x0 + 4, cy + s * (jaw * 0.36 - 9)), (x0 + 8, cy + s * jaw * 0.36)], C(250, 248, 236), 0)
    for k in range(6):    # scales
        ell(d, cx - 30 + k * 14, cy - 12 + (k % 2) * 8, 6, 4, LV["skin2"], 0)
    for s in (-1, 1):
        ell(d, cx + 30, cy + s * 22, 8, 6, C(10, 20, 20), 1)
        ell(d, cx + 32, cy + s * 22, 4.5, 3.5, LV["eye"], 0)
        poly(d, [(cx - 10, cy + s * 34), (cx - 46, cy + s * 62), (cx - 26, cy + s * 30)], C(220, 230, 200), 1)   # horns
    im = down(im, S, S)
    glow = Image.new("RGBA", im.size, (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for s in (-1, 1):
        gd.ellipse([cx + 22, cy + s * 22 - 8, cx + 42, cy + s * 22 + 8], fill=(200, 255, 120, 120))
    base = glow.filter(ImageFilter.GaussianBlur(6))
    base.alpha_composite(im)
    return base


def lev_body(tail=False):
    S = 128
    im, d = canvas(S, S)
    cx, cy = 64, 64
    if tail:
        poly(d, [(cx - 50, cy), (cx + 10, cy - 22), (cx + 50, cy - 40), (cx + 34, cy), (cx + 50, cy + 40), (cx + 10, cy + 22)], LV["fin"], 1.6)
        ell(d, cx - 20, cy, 26, 18, LV["skin"])
    else:
        ell(d, cx, cy, 44, 34, LV["skin"], 2)
        ell(d, cx, cy + 8, 30, 14, LV["belly"], 0)
        for k in range(5):
            poly(d, [(cx - 30 + k * 15, cy - 26), (cx - 24 + k * 15, cy - 48), (cx - 18 + k * 15, cy - 26)], LV["fin"], 1)
        for k in range(8):
            ell(d, cx - 30 + (k % 4) * 20, cy - 12 + (k // 4) * 14, 6, 4, LV["skin2"], 0)
    return down(im, S, S)


def lev_story():
    S = 768
    im, d = canvas(S // 4, S // 4)      # draw in 192 units
    # water
    d.rectangle([0, 150 * K, 192 * K, 192 * K], fill=(26, 70, 96, 255))
    for k in range(6):
        y = 152 + k * 7
        line(d, [(x, y + math.sin(x * 0.12 + k) * 2) for x in range(0, 196, 6)], C(100, 160, 200), 1.2)
    # S-curve neck rising
    pts = [(70, 160), (60, 130), (80, 100), (110, 80), (118, 58)]
    line(d, pts, OUT, 30)
    line(d, pts, LV["skin"], 26)
    line(d, [(p[0] + 6, p[1] + 2) for p in pts], LV["belly"], 9)
    for i in range(len(pts) - 1):
        mx, my = (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2
        poly(d, [(mx - 8, my - 6), (mx - 18, my - 20), (mx - 2, my - 10)], LV["fin"], 0.8)
    # head (front-ish)
    hx, hy = 122, 44
    for s in (-1, 1):
        for k in range(3):
            poly(d, [(hx + s * 8, hy - 4), (hx + s * (30 + k * 6), hy - 22 + k * 10), (hx + s * 14, hy + 4)], LV["fin"], 1)
    poly(d, [(hx - 22, hy - 10), (hx + 22, hy - 10), (hx + 16, hy + 26), (hx - 16, hy + 26)], LV["skin"], 1.6)
    poly(d, [(hx - 13, hy + 10), (hx + 13, hy + 10), (hx + 10, hy + 28), (hx - 10, hy + 28)], LV["mouth"], 0.6)
    for k in range(5):
        x0 = hx - 11 + k * 5
        poly(d, [(x0, hy + 10), (x0 + 2.5, hy + 15), (x0 + 5, hy + 10)], C(250, 248, 236), 0)
    for s in (-1, 1):
        ell(d, hx + s * 10, hy - 2, 4.5, 3.2, LV["eye"], 0.8)
        poly(d, [(hx + s * 14, hy - 12), (hx + s * 26, hy - 34), (hx + s * 18, hy - 10)], C(220, 230, 200), 0.8)
    # splash
    for k in range(9):
        x = 50 + k * 6
        ell(d, x, 150 - (k % 3) * 4, 3, 2, C(200, 230, 255), 0)
    im = down(im, S, S)
    return im


# ======================================================================
# ASHEN DRAGON (top-down boss frames + story close-up)
# ======================================================================
DR = dict(body=C(70, 62, 66), body2=C(110, 96, 100), belly=C(200, 120, 70), wing=C(54, 44, 50), wing2=C(150, 70, 50), horn=C(230, 214, 190), eye=C(255, 170, 60))


def dragon_frame(flap):
    S = 384
    im, d = canvas(S, S)
    cx, cy = 192, 192
    span = 120 + 60 * flap
    d.ellipse([(cx - 120) * K, (cy - 50) * K, (cx + 120) * K, (cy + 50) * K], fill=(0, 0, 0, 0))
    # tail
    tail = [(cx - 40, cy), (cx - 90, cy + 20), (cx - 140, cy - 10), (cx - 175, cy + 6)]
    line(d, tail, OUT, 22)
    line(d, tail, DR["body"], 17)
    poly(d, [(cx - 175, cy + 6), (cx - 190, cy - 12), (cx - 186, cy + 22)], DR["wing2"], 1.4)
    # wings
    for s in (-1, 1):
        tip = (cx - 10, cy + s * span)
        poly(d, [(cx + 20, cy + s * 14), (cx + 6, cy + s * span * 0.7), tip, (cx - 40, cy + s * span * 0.75), (cx - 70, cy + s * span * 0.45), (cx - 30, cy + s * 16)], DR["wing"], 2)
        for k, f in enumerate((0.7, 0.75, 0.45)):
            line(d, [(cx + 12, cy + s * 14), ((cx + 6, cx - 40, cx - 70)[k], cy + s * span * f)], DR["wing2"], 3)
    # body
    ell(d, cx, cy, 56, 34, DR["body"], 2)
    ell(d, cx + 6, cy + 4, 34, 14, DR["belly"], 0)
    for k in range(6):
        poly(d, [(cx - 40 + k * 14, cy - 4), (cx - 34 + k * 14, cy - 20), (cx - 28 + k * 14, cy - 4)], DR["body2"], 1)
    # neck + head
    neck = [(cx + 46, cy), (cx + 80, cy - 6), (cx + 104, cy - 4)]
    line(d, neck, OUT, 26)
    line(d, neck, DR["body"], 21)
    ell(d, cx + 118, cy - 4, 22, 16, DR["body"], 2)
    poly(d, [(cx + 130, cy - 14), (cx + 160, cy - 8), (cx + 160, cy + 2), (cx + 130, cy + 8)], DR["body2"], 1.6)
    for s in (-1, 1):
        poly(d, [(cx + 110, cy + s * 10 - 4), (cx + 84, cy + s * 30 - 4), (cx + 104, cy + s * 6 - 4)], DR["horn"], 1.2)
        ell(d, cx + 128, cy + s * 8 - 4, 3.6, 3, DR["eye"], 0)
    im = down(im, S, S)
    # ember glow along the belly
    glow = Image.new("RGBA", im.size, (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([cx - 30, cy - 8, cx + 44, cy + 16], fill=(255, 120, 40, 90))
    base = glow.filter(ImageFilter.GaussianBlur(10))
    base.alpha_composite(im)
    return base


def dragon_story():
    S = 768
    im, d = canvas(192, 192)
    cx, cy = 100, 96
    for s in (-1, 1):      # wings spread behind
        poly(d, [(cx, cy + 10), (cx + s * 92, cy - 70), (cx + s * 96, cy - 10), (cx + s * 80, cy + 30), (cx + s * 50, cy + 40)], DR["wing"], 1.6)
        for k in range(3):
            line(d, [(cx, cy + 6), (cx + s * (92 - k * 8), cy - 70 + k * 40)], DR["wing2"], 2)
    line(d, [(cx, cy + 90), (cx - 4, cy + 50), (cx + 2, cy + 10)], OUT, 34)
    line(d, [(cx, cy + 90), (cx - 4, cy + 50), (cx + 2, cy + 10)], DR["body"], 30)
    line(d, [(cx + 6, cy + 90), (cx + 2, cy + 50), (cx + 6, cy + 14)], DR["belly"], 12)
    hx, hy = cx + 4, cy - 14
    poly(d, [(hx - 22, hy - 8), (hx + 22, hy - 8), (hx + 14, hy + 30), (hx - 14, hy + 30)], DR["body"], 1.6)
    poly(d, [(hx - 12, hy + 14), (hx + 12, hy + 14), (hx + 9, hy + 32), (hx - 9, hy + 32)], C(80, 20, 14), 0.6)
    for k in range(4):
        x0 = hx - 10 + k * 5
        poly(d, [(x0, hy + 14), (x0 + 2.5, hy + 19), (x0 + 5, hy + 14)], C(250, 240, 220), 0)
    for s in (-1, 1):
        poly(d, [(hx + s * 14, hy - 6), (hx + s * 32, hy - 40), (hx + s * 20, hy - 2)], DR["horn"], 1)
        ell(d, hx + s * 9, hy + 2, 3.6, 2.6, DR["eye"], 0.8)
    im = down(im, S, S)
    glow = Image.new("RGBA", im.size, (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for s in (-1, 1):
        gd.ellipse([(hx + s * 9) * 4 - 26, (hy + 2) * 4 - 20, (hx + s * 9) * 4 + 26, (hy + 2) * 4 + 20], fill=(255, 170, 60, 140))
    gd.ellipse([(hx) * 4 - 60, (hy + 30) * 4 - 30, hx * 4 + 60, (hy + 30) * 4 + 40], fill=(255, 110, 40, 90))
    base = glow.filter(ImageFilter.GaussianBlur(14))
    base.alpha_composite(im)
    return base


def bosses():
    heads = Image.new("RGBA", (256 * 3, 256), (0, 0, 0, 0))
    for i, k in enumerate((0.0, 0.6, 1.0)):
        heads.paste(lev_head(k), (i * 256, 0))
    save(heads, "boss", "leviathan_head.png")
    save(lev_body(), "boss", "leviathan_body.png")
    save(lev_body(True), "boss", "leviathan_tail.png")
    sheet = Image.new("RGBA", (384 * 3, 384), (0, 0, 0, 0))
    for i, f in enumerate((0.0, 0.5, 1.0)):
        sheet.paste(dragon_frame(f), (i * 384, 0))
    save(sheet, "boss", "dragon.png")
    save(lev_story(), "hd6/story", "leviathan.png")
    save(dragon_story(), "hd6/story", "dragon.png")


# ======================================================================
# FX + pickups
# ======================================================================
def fx():
    # rocket
    im, d = canvas(36, 14)
    poly(d, [(4, 3), (26, 3), (34, 7), (26, 11), (4, 11)], C(190, 196, 200), 1)
    poly(d, [(26, 3), (34, 7), (26, 11)], C(220, 70, 50), 0.8)
    poly(d, [(4, 1), (10, 3), (10, 11), (4, 13)], C(100, 110, 120), 0.8)
    save(down(im, 36, 14), "fx3", "rocket.png")
    # grenades (also HUD icons)
    cols = {"frag": (120, 130, 90), "stun": (230, 200, 60), "cryo": (120, 200, 240), "fire": (230, 110, 50), "gas": (110, 190, 80), "rocket": (200, 120, 60)}
    for g, c in cols.items():
        im, d = canvas(20, 20)
        ell(d, 10, 11, 7, 7, C(*c), 1.2)
        ell(d, 8, 9, 2.5, 2.2, lerp(C(*c), C(255, 255, 255), 0.5), 0)
        d.rectangle([7 * K, 1.6 * K, 13 * K, 5 * K], fill=OUT)
        d.rectangle([8 * K, 2.4 * K, 12 * K, 4.4 * K], fill=C(170, 170, 176))
        save(down(im, 20, 20), "fx3", "nade_%s.png" % g)
    # harpoon + dart + cannonball + water bolt
    im, d = canvas(44, 10)
    line(d, [(2, 5), (34, 5)], C(140, 140, 150), 2)
    poly(d, [(32, 1), (43, 5), (32, 9)], C(220, 224, 230), 1)
    poly(d, [(36, 5), (32, 0), (34, 5)], C(220, 224, 230), 0)
    save(down(im, 44, 10), "fx3", "harpoon.png")
    im, d = canvas(22, 6)
    line(d, [(2, 3), (16, 3)], C(150, 110, 70), 1.4)
    poly(d, [(15, 1), (21, 3), (15, 5)], C(160, 240, 100), 0.6)
    poly(d, [(1, 1), (5, 3), (1, 5)], C(200, 60, 60), 0)
    save(down(im, 22, 6), "fx3", "dart.png")
    im, d = canvas(18, 18)
    ell(d, 9, 9, 7, 7, C(40, 42, 48), 1)
    ell(d, 7, 7, 2.5, 2, C(120, 124, 130), 0)
    save(down(im, 18, 18), "fx3", "cannonball.png")
    im, d = canvas(26, 26)
    glow = Image.new("RGBA", im.size, (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([2 * K, 2 * K, 24 * K, 24 * K], fill=(110, 200, 255, 180))
    im = glow.filter(ImageFilter.GaussianBlur(2 * K))
    d = ImageDraw.Draw(im)
    ell(d, 13, 13, 7, 6, C(160, 220, 255), 0)
    ell(d, 11, 11, 3, 2.5, C(240, 250, 255), 0)
    save(down(im, 26, 26), "fx3", "water.png")
    # gadget crate pickup
    im, d = canvas(30, 30)
    poly(d, [(3, 9), (27, 9), (27, 27), (3, 27)], C(90, 100, 70), 1.4)
    poly(d, [(3, 4), (27, 4), (27, 9), (3, 9)], C(120, 132, 92), 1.2)
    line(d, [(15, 4), (15, 27)], C(60, 66, 46), 2)
    ell(d, 15, 17, 5, 5, C(255, 200, 70), 0.8)
    save(down(im, 30, 30), "fx3", "gadget_crate.png")
    # treasure chest closed / open
    for state in ("closed", "open"):
        im, d = canvas(44, 40)
        poly(d, [(4, 18), (40, 18), (40, 36), (4, 36)], C(160, 100, 46), 1.6)
        if state == "closed":
            poly(d, [(4, 18), (6, 8), (38, 8), (40, 18)], C(186, 120, 56), 1.4)
            d.rectangle([4 * K, 16 * K, 40 * K, 19 * K], fill=C(255, 210, 90))
            poly(d, [(19, 15), (25, 15), (25, 24), (19, 24)], C(255, 226, 120), 1)
        else:
            poly(d, [(6, 18), (2, 4), (42, 4), (38, 18)], C(110, 70, 34), 1.4)
            d.rectangle([8 * K, 16 * K, 36 * K, 20 * K], fill=C(255, 220, 90))
            glow = Image.new("RGBA", im.size, (0, 0, 0, 0))
            ImageDraw.Draw(glow).ellipse([8 * K, 2 * K, 36 * K, 22 * K], fill=(255, 230, 120, 170))
            im.alpha_composite(glow.filter(ImageFilter.GaussianBlur(3 * K)))
        save(down(im, 44, 40), "fx3", "chest_%s.png" % state)
    # elite crown
    im, d = canvas(18, 14)
    poly(d, [(2, 12), (2, 4), (6, 8), (9, 2), (12, 8), (16, 4), (16, 12)], C(255, 210, 70), 1)
    save(down(im, 18, 14), "fx3", "crown.png")
    # hazards (96 px, like fx2/hazard_*)
    im, d = canvas(96, 96)
    d.ellipse([4 * K, 14 * K, 92 * K, 82 * K], fill=(170, 140, 86, 230))
    for k in range(5):
        r = 40 - k * 7
        d.ellipse([(48 - r) * K, (48 - r * 0.75) * K, (48 + r) * K, (48 + r * 0.75) * K], outline=(130, 104, 62, 255), width=int(1.6 * K))
    save(down(im, 96, 96), "fx2", "hazard_quicksand.png")
    im, d = canvas(96, 96)
    rng = random.Random(4)
    for k in range(26):
        x, y = rng.uniform(14, 82), rng.uniform(20, 78)
        a = rng.uniform(0, math.pi * 2)
        line(d, [(x, y), (x + math.cos(a) * 12, y + math.sin(a) * 8)], C(60, 100, 40), 3)
        poly(d, [(x + math.cos(a) * 12, y + math.sin(a) * 8), (x + math.cos(a + 0.3) * 8, y + math.sin(a + 0.3) * 6), (x + math.cos(a - 0.3) * 8, y + math.sin(a - 0.3) * 6)], C(190, 210, 150), 0)
    save(down(im, 96, 96), "fx2", "hazard_thorns.png")


# ======================================================================
# ICONS (badges in the same style as make_fx2 / make_ui_fx)
# ======================================================================
def glyph2(d, g, cx, cy, s, bg):
    """New glyphs; anything else falls back to make_fx2.drawglyph."""
    W = (255, 255, 255, 255)

    def P(x, y):
        return (cx + x * s, cy + y * s)
    if g == "drop":
        d.polygon([P(0, -1), P(0.65, 0.15), P(0.4, 0.75), P(-0.4, 0.75), P(-0.65, 0.15)], fill=W)
        d.ellipse([P(-0.65, -0.2)[0], P(0, -0.2)[1], P(0.65, 0)[0], P(0, 0.9)[1]], fill=W)
    elif g == "fan":
        for a in (-0.5, 0, 0.5):
            d.line([P(-0.8, 0.6), P(-0.8 + math.cos(a - 1.2) * 1.7, 0.6 + math.sin(a - 1.2) * 1.7)], fill=W, width=max(1, int(0.24 * s)))
    elif g == "pierce":
        d.ellipse([P(-0.4, -0.4)[0], P(-0.4, -0.4)[1], P(0.4, 0.4)[0], P(0.4, 0.4)[1]], outline=W, width=max(1, int(0.18 * s)))
        d.line([P(-1, 0), P(0.75, 0)], fill=W, width=max(1, int(0.2 * s)))
        d.polygon([P(1, 0), P(0.6, -0.3), P(0.6, 0.3)], fill=W)
    elif g == "bounce":
        d.line([P(-0.9, -0.6), P(-0.2, 0.6), P(0.4, -0.5), P(0.9, 0.3)], fill=W, width=max(1, int(0.22 * s)))
        d.polygon([P(1.0, 0.5), P(0.6, 0.35), P(0.95, 0.05)], fill=W)
    elif g == "bomb":
        d.ellipse([P(-0.7, -0.45)[0], P(-0.7, -0.45)[1], P(0.6, 0.85)[0], P(0.6, 0.85)[1]], fill=W)
        d.line([P(0.3, -0.35), P(0.7, -0.85)], fill=W, width=max(1, int(0.16 * s)))
        d.ellipse([P(0.6, -1.0)[0], P(0.6, -1.0)[1], P(0.95, -0.7)[0], P(0.95, -0.7)[1]], fill=(255, 220, 90, 255))
    elif g == "gem":
        d.polygon([P(0, -0.95), P(0.8, -0.2), P(0, 0.95), P(-0.8, -0.2)], fill=W)
        d.line([P(-0.8, -0.2), P(0.8, -0.2)], fill=bg, width=max(1, int(0.1 * s)))
    elif g == "socket":
        for x in (-0.45, 0.45):
            d.ellipse([P(x - 0.42, -0.42)[0], P(0, -0.42)[1], P(x + 0.42, 0.42)[0], P(0, 0.42)[1]], outline=W, width=max(1, int(0.2 * s)))
    elif g == "wave":
        pts = [P(-1 + k * 0.1, math.sin(k * 0.62) * 0.35) for k in range(21)]
        d.line(pts, fill=W, width=max(1, int(0.22 * s)))
        pts = [P(-1 + k * 0.1, 0.55 + math.sin(k * 0.62 + 1) * 0.25) for k in range(21)]
        d.line(pts, fill=W, width=max(1, int(0.16 * s)))
    elif g == "rocket":
        d.polygon([P(-0.8, -0.25), P(0.4, -0.25), P(0.95, 0), P(0.4, 0.25), P(-0.8, 0.25)], fill=W)
        d.polygon([P(-0.8, -0.25), P(-1.0, -0.6), P(-0.5, -0.25)], fill=W)
        d.polygon([P(-0.8, 0.25), P(-1.0, 0.6), P(-0.5, 0.25)], fill=W)
    elif g == "cannon":
        d.line([P(-0.7, 0.2), P(0.8, -0.35)], fill=W, width=max(1, int(0.45 * s)))
        d.ellipse([P(-0.75, 0.15)[0], P(0, 0.15)[1], P(-0.15, 0.75)[0], P(0, 0.75)[1]], fill=W)
    elif g == "wing":
        d.polygon([P(-0.9, 0.5), P(-0.2, -0.9), P(0.95, -0.6), P(0.5, -0.1), P(0.8, 0.2), P(0.2, 0.3), P(0.3, 0.6)], fill=W)
    elif g == "chest":
        d.rectangle([P(-0.85, -0.1), P(0.85, 0.75)], fill=W)
        d.pieslice([P(-0.85, -0.8)[0], P(0, -0.8)[1], P(0.85, 0.6)[0], P(0, 0.6)[1]], 180, 360, fill=W)
        d.rectangle([P(-0.15, -0.15), P(0.15, 0.25)], fill=bg)
    else:
        import make_fx2
        make_fx2.drawglyph(d, g, cx, cy, s, bg)


def badge(col, g, locked=False, size=48, ring=(255, 214, 90)):
    im = Image.new("RGBA", (size * K, size * K), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if locked:
        col, ring = (70, 74, 86), (96, 100, 112)
    d.ellipse([2 * K, 2 * K, (size - 2) * K, (size - 2) * K], fill=OUT)
    d.ellipse([4 * K, 4 * K, (size - 4) * K, (size - 4) * K], fill=ring + (255,))
    d.ellipse([7 * K, 7 * K, (size - 7) * K, (size - 7) * K], fill=col + (255,))
    d.ellipse([7 * K, 7 * K, (size - 7) * K, size * 0.52 * K], fill=tuple(min(255, c + 26) for c in col) + (90,))
    glyph2(d, g, size * K / 2, size * K / 2 + K, size * 0.3 * K, col + (255,))
    if locked:
        o = Image.new("RGBA", im.size, (0, 0, 0, 0))
        ImageDraw.Draw(o).ellipse([4 * K, 4 * K, (size - 4) * K, (size - 4) * K], fill=(14, 16, 22, 120))
        im = Image.alpha_composite(im, o)
    return down(im, size, size)


BLADE_RING, GUN_RING, EPIC_RING = (255, 214, 90), (190, 220, 255), (200, 160, 255)
PERK_ART = {
    "frostEdge": ((80, 170, 230), "snow", BLADE_RING), "emberEdge": ((226, 104, 40), "flame", BLADE_RING),
    "venomEdge": ((90, 170, 70), "drop", BLADE_RING), "cryoRounds": ((80, 170, 230), "snow", GUN_RING),
    "fireRounds": ((226, 104, 40), "flame", GUN_RING), "toxicRounds": ((90, 170, 70), "drop", GUN_RING),
    "twinStrike": ((180, 90, 90), "swords", BLADE_RING), "wideArc": ((90, 140, 200), "wind", BLADE_RING),
    "splitShot": ((200, 150, 70), "fan", GUN_RING), "doubleTap": ((170, 120, 70), "bullets", GUN_RING),
    "piercing": ((110, 110, 190), "pierce", GUN_RING), "ricochet": ((80, 150, 150), "bounce", GUN_RING),
    "demolitions": ((200, 90, 60), "bomb", (255, 214, 90)), "mastery": ((140, 90, 200), "gem", EPIC_RING),
    "socket": ((120, 80, 190), "socket", EPIC_RING),
}
GADGET_ART = {"frag": ((120, 130, 90), "bomb"), "stun": ((220, 180, 50), "bolt"), "cryo": ((90, 170, 220), "snow"),
              "fire": ((220, 100, 40), "flame"), "gas": ((90, 160, 70), "drop"), "rocket": ((190, 110, 60), "rocket")}
TROPHY_ART2 = {
    "lvl6": ((70, 150, 70), "star"), "lvl7": ((50, 130, 170), "star"), "lvl8": ((190, 60, 50), "star"),
    "boss_golem": ((130, 130, 120), "fist"), "boss_leviathan": ((40, 130, 130), "wave"), "boss_dragon": ((170, 60, 40), "wing"),
    "elite25": ((220, 170, 50), "crown"), "mimic": ((140, 90, 50), "skull"), "treasure3": ((200, 140, 50), "chest"),
    "lockpick": ((150, 150, 170), "key"), "cursed": ((140, 70, 190), "skull"), "combo": ((120, 90, 210), "gem"),
    "infused": ((90, 160, 200), "drop"), "gadget50": ((190, 90, 50), "bomb"), "survive15": ((200, 40, 60), "skull"),
    "daily": ((220, 120, 80), "clock"), "bestiary": ((120, 100, 80), "book"), "range": ((200, 70, 70), "target"),
}


def icons():
    for pid, (col, g, ring) in PERK_ART.items():
        save(badge(col, g, ring=ring), "ui", "perk_%s.png" % pid)
    for gid, (col, g) in GADGET_ART.items():
        save(badge(col, g, ring=(255, 255, 255)), "ui", "gadget_%s.png" % gid)
    save(badge((150, 50, 50), "cannon", ring=(255, 255, 255)), "ui", "sig_corsair.png")
    save(badge((190, 80, 40), "wing", ring=(255, 255, 255)), "ui", "sig_dragoon.png")
    for tid, (col, g) in TROPHY_ART2.items():
        save(badge(col, g), "ui", "trophy_%s.png" % tid)
        save(badge(col, g, locked=True), "ui", "trophy_%s_locked.png" % tid)
        save(badge(col, g, size=96), "ui", "trophy_%s_big.png" % tid)


def fighter_assets():
    """weapon icons, slash crescents, bullets and starfighters for the new fighters"""
    import make_ui_fx as U
    U.FX["corsair"] = dict(core=(255, 236, 200), glow=(230, 80, 60), width=16, span=64, style="plain")
    U.FX["dragoon"] = dict(core=(255, 220, 160), glow=(255, 110, 40), width=12, span=74, style="ember")
    U.BULLETS["corsair"] = (10, 10)
    U.BULLETS["dragoon"] = (18, 9)
    for cid in ("corsair", "dragoon"):
        U.make_slash(os.path.join(SP, "fx"), cid, U.FX[cid])
        U.make_weapon_icons(os.path.join(SP, "icons"), cid)
    # bullets: pellet / flame bolt
    im, d = canvas(10, 10)
    ell(d, 5, 5, 3.6, 3.6, C(255, 200, 110), 0.8)
    ell(d, 4.2, 4.2, 1.4, 1.4, C(255, 250, 220), 0)
    save(down(im, 10, 10), "fx", "bullet_corsair.png")
    im, d = canvas(18, 9)
    glow = Image.new("RGBA", im.size, (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([0, 0, 18 * K, 9 * K], fill=(255, 120, 40, 180))
    im = glow.filter(ImageFilter.GaussianBlur(1.5 * K))
    d = ImageDraw.Draw(im)
    poly(d, [(2, 4.5), (8, 1.5), (17, 4.5), (8, 7.5)], C(255, 170, 60), 0)
    poly(d, [(6, 4.5), (9, 3), (14, 4.5), (9, 6)], C(255, 240, 180), 0)
    save(down(im, 18, 9), "fx", "bullet_dragoon.png")
    import make_space as MSP
    MSP.SHIPS["corsair"] = ((204, 62, 62), (140, 30, 38), (255, 214, 120))
    MSP.SHIPS["dragoon"] = ((190, 74, 54), (196, 150, 80), (255, 170, 80))
    for cid in ("corsair", "dragoon"):
        hull, accent, canopy = MSP.SHIPS[cid]
        MSP.sheet(MSP.C(*hull), MSP.C(*accent), MSP.C(*canopy), MSP.C(110, 210, 255), "fighter").save(os.path.join(SP, "ships", cid + ".png"))


def main():
    wyrm_sheets()
    mimic_sheets()
    bosses()
    fx()
    icons()
    fighter_assets()
    print("act2 sprites done")


# ----------------------------------------------------------------------
# Step 26: new ultimates + trophies (python3 tools/make_act2_sprites.py --step26)
# ----------------------------------------------------------------------
ULT_ART = {"storm": ((200, 170, 40), "bolt"), "bulwark": ((70, 140, 200), "shield"),
           "timeslip": ((120, 90, 200), "clock"), "overdrive": ((200, 70, 60), "bullets")}
TROPHY_ART3 = {"hardcore": ((150, 30, 40), "skull"), "clock": ((200, 150, 50), "clock"), "ults4": ((120, 90, 210), "gem")}


def step26_icons():
    for uid, (col, g) in ULT_ART.items():
        save(badge(col, g, ring=(255, 255, 255)), "ui", "ult_%s.png" % uid)
    for tid, (col, g) in TROPHY_ART3.items():
        save(badge(col, g), "ui", "trophy_%s.png" % tid)
        save(badge(col, g, locked=True), "ui", "trophy_%s_locked.png" % tid)
        save(badge(col, g, size=96), "ui", "trophy_%s_big.png" % tid)


if __name__ == "__main__":
    if "--step26" in sys.argv:
        step26_icons()
    else:
        main()
