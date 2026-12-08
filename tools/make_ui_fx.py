#!/usr/bin/env python3
"""
War Room - FX / weapon / UI art generator (step 4).

Procedural Pillow art, no outside assets. Outputs:
  assets/sprites/fx/slash_<char>.png     128x128 melee swing crescent (faces east)
  assets/sprites/fx/bullet_<char>.png    per-character projectile
  assets/sprites/icons/blade_<char>.png  64x64 HUD weapon icon
  assets/sprites/icons/pistol_<char>.png 64x64 HUD weapon icon
  assets/sprites/ui/perk_<id>.png        48x48 upgrade-card icons
  assets/sprites/ui/hud_*.png            small HUD glyphs
  assets/sprites/ui/xp_orb.png           16x16 XP orb

Usage:  python3 tools/make_ui_fx.py   (needs Pillow; run after make_sprites.py is fine in any order)
"""
import math
import os
import random
import sys
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_sprites import PLAYERS, DEFAULT, OUT, C  # noqa: E402

K = 4


def canvas(w, h):
    im = Image.new("RGBA", (w * K, h * K), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def down(im, w, h):
    return im.resize((w, h), Image.LANCZOS)


def style_of(cid):
    st = dict(DEFAULT)
    st.update(PLAYERS[cid])
    return st


# ----------------------------------------------------------------------
# slash FX crescents
# ----------------------------------------------------------------------
FX = {
    "soldier":  dict(core=(245, 248, 252), glow=(200, 215, 235), width=15, span=62, style="plain"),
    "ranger":   dict(core=(170, 240, 150), glow=(90, 190, 90), width=7, span=64, style="double"),
    "phantom":  dict(core=(200, 150, 255), glow=(90, 230, 255), width=12, span=70, style="trail"),
    "crimson":  dict(core=(255, 190, 120), glow=(235, 60, 50), width=24, span=58, style="ember"),
    "arctic":   dict(core=(235, 250, 255), glow=(110, 190, 255), width=14, span=62, style="ice"),
    "engineer": dict(core=(255, 224, 150), glow=(255, 140, 40), width=16, span=60, style="spark"),
}


def crescent(d, cx, cy, R, width, span, color, alpha=255, taper=1.2):
    pts_o, pts_i = [], []
    steps = 48
    for i in range(steps + 1):
        a = math.radians(-span + 2 * span * i / steps)
        w = width * (math.cos(math.pi / 2 * (a / math.radians(span))) ** taper)
        pts_o.append((cx + R * math.cos(a), cy + R * math.sin(a)))
        pts_i.append((cx + (R - w) * math.cos(a), cy + (R - w) * math.sin(a)))
    d.polygon(pts_o + pts_i[::-1], fill=color + (alpha,))


def make_slash(out_dir, cid, spec):
    size = 128
    R = 56 * K
    cx = cy = size * K // 2
    rng = random.Random(hash(cid) & 0xFFFF)
    glow = Image.new("RGBA", (size * K, size * K), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    crescent(gd, cx, cy, R + 3 * K, spec["width"] * K * 1.7, spec["span"] + 4, spec["glow"], 170)
    glow = glow.filter(ImageFilter.GaussianBlur(5 * K))
    core = Image.new("RGBA", (size * K, size * K), (0, 0, 0, 0))
    d = ImageDraw.Draw(core)
    st = spec["style"]
    w = spec["width"] * K
    if st == "double":
        crescent(d, cx, cy, R, w * 0.55, spec["span"], spec["core"])
        crescent(d, cx, cy, R - w * 1.1, w * 0.45, spec["span"] - 8, spec["glow"], 230)
    elif st == "trail":
        crescent(d, cx, cy, R, w * 0.8, spec["span"] + 10, spec["glow"], 140)
        crescent(d, cx, cy, R - w * 0.5, w, spec["span"], spec["core"])
    else:
        crescent(d, cx, cy, R, w, spec["span"], spec["core"])
        crescent(d, cx, cy, R - w * 0.15, w * 0.35, spec["span"] - 6, (255, 255, 255), 255)
    if st == "ember":
        for _ in range(26):
            a = math.radians(rng.uniform(-spec["span"], spec["span"]))
            r = R + rng.uniform(-6, 22) * K
            x, y = cx + r * math.cos(a), cy + r * math.sin(a)
            rr = rng.uniform(1.0, 3.2) * K
            d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(255, rng.randint(120, 210), 60, 255))
    elif st == "ice":
        for i in range(7):
            a = math.radians(rng.uniform(-spec["span"], spec["span"]))
            r = R + rng.uniform(-4, 16) * K
            x, y = cx + r * math.cos(a), cy + r * math.sin(a)
            s = rng.uniform(2.5, 5) * K
            d.polygon([(x, y - s), (x + s * 0.6, y), (x, y + s), (x - s * 0.6, y)], fill=(255, 255, 255, 255))
    elif st == "spark":
        for _ in range(14):
            a = math.radians(rng.uniform(-spec["span"], spec["span"]))
            r0 = R + rng.uniform(0, 6) * K
            r1 = r0 + rng.uniform(5, 14) * K
            d.line([(cx + r0 * math.cos(a), cy + r0 * math.sin(a)), (cx + r1 * math.cos(a + 0.08), cy + r1 * math.sin(a + 0.08))],
                   fill=(255, 240, 170, 255), width=int(1.6 * K))
    out = Image.alpha_composite(glow, core)
    down(out, size, size).save(os.path.join(out_dir, "slash_%s.png" % cid))


# ----------------------------------------------------------------------
# bullets
# ----------------------------------------------------------------------
BULLETS = {   # id: (w, h)
    "soldier": (16, 6), "ranger": (22, 5), "phantom": (20, 8),
    "crimson": (14, 10), "arctic": (20, 8), "engineer": (13, 9),
}


def make_bullet(out_dir, cid):
    w, h = BULLETS[cid]
    im, d = canvas(w, h)
    W, H = w * K, h * K
    if cid == "soldier":
        d.rounded_rectangle([K, K, W - K, H - K], radius=3 * K, fill=C(255, 170, 40))
        d.rounded_rectangle([5 * K, 2 * K, W - 3 * K, H - 2 * K], radius=2 * K, fill=C(255, 240, 180))
    elif cid == "ranger":
        d.polygon([(0, H / 2), (W * 0.35, K), (W - K, H * 0.42), (W - K, H * 0.58), (W * 0.35, H - K)], fill=C(255, 150, 50))
        d.line([(W * 0.4, H / 2), (W - 2 * K, H / 2)], fill=C(255, 235, 170), width=int(1.4 * K))
    elif cid == "phantom":
        glow = Image.new("RGBA", im.size, (0, 0, 0, 0))
        ImageDraw.Draw(glow).ellipse([0, 0, W, H], fill=(90, 230, 255, 170))
        im = Image.alpha_composite(im, glow.filter(ImageFilter.GaussianBlur(2 * K)))
        d = ImageDraw.Draw(im)
        d.ellipse([3 * K, 2 * K, W - 3 * K, H - 2 * K], fill=C(150, 240, 255))
        d.ellipse([6 * K, 3 * K, W - 5 * K, H - 3 * K], fill=C(255, 255, 255))
    elif cid == "crimson":
        d.ellipse([K, K, W - K, H - K], fill=OUT)
        d.ellipse([2 * K, 2 * K, W - 2 * K, H - 2 * K], fill=C(255, 120, 40))
        d.ellipse([4 * K, 3 * K, W - 5 * K, H - 5 * K], fill=C(255, 220, 120))
    elif cid == "arctic":
        d.polygon([(W - K, H / 2), (W * 0.3, K), (0, H / 2), (W * 0.3, H - K)], fill=C(140, 215, 255))
        d.polygon([(W - 3 * K, H / 2), (W * 0.35, 2.4 * K), (W * 0.18, H / 2), (W * 0.35, H - 2.4 * K)], fill=C(240, 252, 255))
    elif cid == "engineer":
        d.rounded_rectangle([K, K, W - K, H - K], radius=2 * K, fill=OUT)
        d.rounded_rectangle([2 * K, 2 * K, W - 2 * K, H - 2 * K], radius=K, fill=C(255, 226, 90))
        d.rectangle([W - 5 * K, 2 * K, W - 2 * K, H - 2 * K], fill=C(150, 150, 160))
        d.line([(4 * K, 2 * K), (4 * K, H - 2 * K)], fill=C(190, 140, 30), width=K)
    down(im, w, h).save(os.path.join(out_dir, "bullet_%s.png" % cid))


# ----------------------------------------------------------------------
# weapon icons (colours follow the character's weapon style)
# ----------------------------------------------------------------------
def cap(d, p0, p1, w, col, ow=2.0):
    for width, c in ((w + 2 * ow, OUT), (w, col)):
        d.line([p0, p1], fill=c, width=int(width * K))
        rr = width * K / 2
        for q in (p0, p1):
            d.ellipse([q[0] - rr, q[1] - rr, q[0] + rr, q[1] + rr], fill=c)


def make_weapon_icons(out_dir, cid):
    st = style_of(cid)
    # blade: diagonal; length scales with the in-game blade length
    im, d = canvas(64, 64)
    length = 34 * (st["blade_len"] / 19.0)
    length = max(26, min(46, length))
    ux, uy = math.cos(math.radians(-45)), math.sin(math.radians(-45))
    x0, y0 = 18, 48
    x1, y1 = x0 + ux * length, y0 + uy * length
    cap(d, (x0 * K, y0 * K), (x1 * K, y1 * K), max(3.4, st["blade_w"] * 1.9), st["steel"])
    cap(d, (x0 * K - 14 * K * 0.0, y0 * K), ((x0 - 6) * K, (y0 + 6) * K), 3.6, st["hilt"])
    gx, gy = (x0 + 3) * K, (y0 - 3) * K
    cap(d, (gx - 7 * K, gy - 7 * K), (gx + 7 * K, gy + 7 * K), 3.6, st["hilt"])
    down(im, 64, 64).save(os.path.join(out_dir, "blade_%s.png" % cid))
    # pistol: side view, length follows gun_len
    im, d = canvas(64, 64)
    gl = 30 + (st["gun_len"] - 13.5) * 3.2
    x0, x1 = 32 - gl / 2, 32 + gl / 2
    cap(d, (x0 * K, 26 * K), (x1 * K, 26 * K), 7 + st["gun_w"] * 1.1, st["gun"])
    cap(d, ((x0 + 6) * K, 25 * K), ((x1 - 4) * K, 24 * K), 2.4, st["gun_hi"], ow=0)
    cap(d, ((x0 + 9) * K, 33 * K), ((x0 + 6) * K, 50 * K), 8, C(110, 80, 48))
    cap(d, ((x0 + 17) * K, 35 * K), ((x0 + 21) * K, 39 * K), 2.5, st["gun_hi"], ow=1.2)
    down(im, 64, 64).save(os.path.join(out_dir, "pistol_%s.png" % cid))


# ----------------------------------------------------------------------
# glyphs for perk badges + HUD (unit box -1..1, y down)
# ----------------------------------------------------------------------
def glyph(d, name, cx, cy, s, col, bg=None):
    def P(x, y):
        return (cx + x * s, cy + y * s)

    def line(a, b, w):
        d.line([P(*a), P(*b)], fill=col, width=max(1, int(w * s)))
        r = w * s / 2
        for q in (P(*a), P(*b)):
            d.ellipse([q[0] - r, q[1] - r, q[0] + r, q[1] + r], fill=col)

    if name == "heart":
        d.ellipse([P(-0.95, -0.85)[0], P(-0.95, -0.85)[1], P(0.05, 0.15)[0], P(0.05, 0.15)[1]], fill=col)
        d.ellipse([P(-0.05, -0.85)[0], P(-0.05, -0.85)[1], P(0.95, 0.15)[0], P(0.95, 0.15)[1]], fill=col)
        d.polygon([P(-0.93, -0.18), P(0.93, -0.18), P(0, 0.95)], fill=col)
    elif name == "shield":
        d.polygon([P(0, -0.95), P(0.85, -0.6), P(0.75, 0.2), P(0, 0.98), P(-0.75, 0.2), P(-0.85, -0.6)], fill=col)
        if bg:
            d.polygon([P(0, -0.55), P(0.45, -0.35), P(0.4, 0.12), P(0, 0.55)], fill=bg)
    elif name == "star":
        pts = []
        for i in range(10):
            r = 1.0 if i % 2 == 0 else 0.42
            a = i * math.pi / 5 - math.pi / 2
            pts.append(P(r * math.cos(a), r * math.sin(a)))
        d.polygon(pts, fill=col)
    elif name == "chevrons":
        for ox in (-0.55, 0.15):
            line((ox, -0.75), (ox + 0.6, 0), 0.34)
            line((ox + 0.6, 0), (ox, 0.75), 0.34)
    elif name == "fist":
        d.rounded_rectangle([P(-0.7, -0.15)[0], P(-0.7, -0.15)[1], P(0.7, 0.85)[0], P(0.7, 0.85)[1]], radius=0.25 * s, fill=col)
        for i in range(4):
            x = -0.66 + i * 0.44
            d.ellipse([P(x, -0.62)[0], P(x, -0.62)[1], P(x + 0.4, -0.12)[0], P(x + 0.4, -0.12)[1]], fill=col)
        if bg:
            for i in range(1, 4):
                x = -0.66 + i * 0.44
                line((x, -0.4), (x, 0.1), 0.06)
    elif name == "swords":
        line((-0.8, 0.8), (0.8, -0.8), 0.28)
        line((0.8, 0.8), (-0.8, -0.8), 0.28)
        line((-0.95, 0.35), (-0.35, 0.95), 0.2)
        line((0.95, 0.35), (0.35, 0.95), 0.2)
    elif name == "bullets":
        for i in range(3):
            x = -0.62 + i * 0.62
            d.rounded_rectangle([P(x - 0.2, -0.3)[0], P(x - 0.2, -0.3)[1], P(x + 0.2, 0.8)[0], P(x + 0.2, 0.8)[1]], radius=0.1 * s, fill=col)
            d.polygon([P(x - 0.2, -0.3), P(x + 0.2, -0.3), P(x, -0.9)], fill=col)
    elif name == "reload":
        d.arc([P(-0.75, -0.75)[0], P(-0.75, -0.75)[1], P(0.75, 0.75)[0], P(0.75, 0.75)[1]], 40, 330, fill=col, width=max(1, int(0.3 * s)))
        d.polygon([P(0.78, -0.55), P(0.98, 0.1), P(0.28, -0.05)], fill=col)
    elif name == "box":
        d.rounded_rectangle([P(-0.85, -0.2)[0], P(-0.85, -0.2)[1], P(0.85, 0.85)[0], P(0.85, 0.85)[1]], radius=0.18 * s, fill=col)
        for i in range(3):
            x = -0.5 + i * 0.5
            d.rounded_rectangle([P(x - 0.14, -0.7)[0], P(x - 0.14, -0.7)[1], P(x + 0.14, -0.1)[0], P(x + 0.14, -0.1)[1]], radius=0.07 * s, fill=col)
    elif name == "wind":
        for i, y in enumerate((-0.55, 0.0, 0.55)):
            d.arc([P(-0.9 + i * 0.1, y - 0.28)[0], P(-0.9 + i * 0.1, y - 0.28)[1], P(0.9 - i * 0.1, y + 0.28)[0], P(0.9 - i * 0.1, y + 0.28)[1]],
                  200, 340, fill=col, width=max(1, int(0.22 * s)))
    elif name == "magnet":
        d.arc([P(-0.8, -0.8)[0], P(-0.8, -0.8)[1], P(0.8, 0.8)[0], P(0.8, 0.8)[1]], 0, 180, fill=col, width=max(1, int(0.42 * s)))
        d.rectangle([P(-0.8, -0.8)[0], P(-0.8, -0.8)[1], P(-0.38, 0.0)[0], P(-0.38, 0.0)[1]], fill=col)
        d.rectangle([P(0.38, -0.8)[0], P(0.38, -0.8)[1], P(0.8, 0.0)[0], P(0.8, 0.0)[1]], fill=col)
        if bg:
            d.rectangle([P(-0.8, -0.8)[0], P(-0.8, -0.8)[1], P(-0.38, -0.5)[0], P(-0.38, -0.5)[1]], fill=bg)
            d.rectangle([P(0.38, -0.8)[0], P(0.38, -0.8)[1], P(0.8, -0.5)[0], P(0.8, -0.5)[1]], fill=bg)


PERKS = {   # id: (badge colour, glyph)
    "speed": (C(40, 150, 150), "chevrons"),
    "strength": (C(190, 60, 60), "fist"),
    "meleeCd": (C(200, 140, 40), "swords"),
    "fireRate": (C(210, 100, 40), "bullets"),
    "reload": (C(50, 110, 200), "reload"),
    "ammo": (C(150, 130, 50), "box"),
    "sprint": (C(60, 160, 90), "wind"),
    "vitality": (C(200, 60, 80), "heart"),
    "magnet": (C(120, 80, 190), "magnet"),
    "scholar": (C(90, 80, 200), "star"),
}


def make_perk_icons(out_dir):
    for pid, (badge, g) in PERKS.items():
        im, d = canvas(48, 48)
        d.ellipse([2 * K, 2 * K, 46 * K, 46 * K], fill=OUT)
        d.ellipse([4 * K, 4 * K, 44 * K, 44 * K], fill=badge)
        d.ellipse([4 * K, 4 * K, 44 * K, 24 * K], fill=tuple(min(255, c + 22) for c in badge[:3]) + (90,))
        glyph(d, g, 24 * K, 24.5 * K, 14 * K, (255, 255, 255, 255), bg=badge)
        down(im, 48, 48).save(os.path.join(out_dir, "perk_%s.png" % pid))


def make_hud_icons(out_dir):
    spec = {"hud_health": ("heart", C(235, 90, 100)), "hud_armor": ("shield", C(110, 190, 245)),
            "hud_stamina": ("chevrons", C(244, 200, 80)), "hud_xp": ("star", C(190, 160, 255))}
    for name, (g, col) in spec.items():
        im, d = canvas(16, 16)
        glyph(d, g, 8 * K, 8 * K, 6.4 * K, col, bg=C(20, 24, 30))
        down(im, 16, 16).save(os.path.join(out_dir, name + ".png"))
    # xp orb
    im, d = canvas(16, 16)
    glow = Image.new("RGBA", im.size, (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([K, K, 15 * K, 15 * K], fill=(110, 255, 190, 150))
    im = Image.alpha_composite(im, glow.filter(ImageFilter.GaussianBlur(2.2 * K)))
    d = ImageDraw.Draw(im)
    d.ellipse([4 * K, 4 * K, 12 * K, 12 * K], fill=OUT)
    d.ellipse([4.6 * K, 4.6 * K, 11.4 * K, 11.4 * K], fill=C(90, 235, 170))
    d.ellipse([5.6 * K, 5.4 * K, 8.6 * K, 8.2 * K], fill=C(220, 255, 240))
    down(im, 16, 16).save(os.path.join(out_dir, "xp_orb.png"))


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    base = os.path.join(root, "assets", "sprites")
    dirs = {n: os.path.join(base, n) for n in ("fx", "icons", "ui")}
    for p in dirs.values():
        os.makedirs(p, exist_ok=True)
    n = 0
    for cid in PLAYERS:
        make_slash(dirs["fx"], cid, FX[cid])
        make_bullet(dirs["fx"], cid)
        make_weapon_icons(dirs["icons"], cid)
        n += 4
    make_perk_icons(dirs["ui"])
    make_hud_icons(dirs["ui"])
    n += len(PERKS) + 5
    # contact sheet for quick review
    sheet = Image.new("RGBA", (6 * 140, 3 * 140 + 60), (30, 34, 40, 255))
    for i, cid in enumerate(PLAYERS):
        sheet.alpha_composite(Image.open(os.path.join(dirs["fx"], "slash_%s.png" % cid)), (i * 140 + 6, 6))
        sheet.alpha_composite(Image.open(os.path.join(dirs["icons"], "blade_%s.png" % cid)), (i * 140 + 6, 140))
        sheet.alpha_composite(Image.open(os.path.join(dirs["icons"], "pistol_%s.png" % cid)), (i * 140 + 70, 140))
        b = Image.open(os.path.join(dirs["fx"], "bullet_%s.png" % cid))
        sheet.alpha_composite(b, (i * 140 + 50, 214))
    for i, pid in enumerate(PERKS):
        sheet.alpha_composite(Image.open(os.path.join(dirs["ui"], "perk_%s.png" % pid)), (i * 80 + 6, 280))
    for i, nme in enumerate(("hud_health", "hud_armor", "hud_stamina", "hud_xp", "xp_orb")):
        sheet.alpha_composite(Image.open(os.path.join(dirs["ui"], nme + ".png")), (i * 30 + 6, 340))
    sheet.save(os.path.join(root, "tools", "_fx_preview.png"))
    print("wrote %d fx/ui files" % n)


if __name__ == "__main__":
    main()
