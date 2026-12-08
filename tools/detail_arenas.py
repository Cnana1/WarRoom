#!/usr/bin/env python3
"""War Room - arena detail pass (v4 art).
Takes each painted arena (kept untouched in tools/_arena_base/) and adds:
  * relief lighting   - a soft emboss so tile seams, planks, crates and
                        rocks catch light from the upper left (3-tone feel)
  * surface grain     - fine noise so floors stop looking flat
  * contact shadows   - ambient occlusion around every solid obstacle
  * biome decals      - pebbles / leaves / puddles / embers / frost / rivets,
                        never on top of obstacles or spawn points
  * light + grade     - warm key light, darker corners, gentle contrast
Collision data (assets/arena_data.js) is not changed.
  python3 tools/detail_arenas.py [arena_id ...]"""
import json, os, random, re, shutil, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARENAS = os.path.join(ROOT, "assets", "arenas")
BASE = os.path.join(ROOT, "tools", "_arena_base")
K = 2            # arena PNGs are 1280x960 for a 640x480 world
WALL_H = 118

BIOME = {
    "crate_yard": "outpost", "outpost_yard": "outpost", "rook_arena": "outpost",
    "sewer_yard": "sewer", "sewer_trap": "sewer", "sewer_boss": "sewer",
    "ember_yard": "ember", "ember_trap": "ember", "ember_boss": "ember",
    "frost_yard": "frost", "frost_trap": "frost", "frost_boss": "frost",
    "space_field": "space", "space_trap": "space", "space_boss": "space",
    "jungle_clearing": "jungle", "jungle_ruins": "jungle", "golem_temple": "jungle",
    "fleet_dock": "deck", "sub_hold": "metal", "flagship_deck": "deck",
    "spire_bridge": "spire", "spire_ruins": "spire", "dragon_roost": "spire",
}
DECALS = {
    "outpost": [("pebble", (100, 96, 92)), ("crack", (60, 56, 52)), ("stain", (40, 36, 30)), ("weed", (96, 120, 60)), ("pebble", (120, 112, 100)), ("casing", (200, 170, 80))],
    "sewer": [("puddle", (60, 120, 70)), ("crack", (30, 40, 34)), ("pebble", (70, 84, 72)), ("slime", (110, 190, 80)), ("grate", (40, 46, 42))],
    "ember": [("ember", (255, 140, 50)), ("lavacrack", (255, 110, 30)), ("crack", (40, 20, 14)), ("pebble", (90, 60, 50)), ("ash", (70, 60, 60))],
    "frost": [("frost", (230, 245, 255)), ("glint", (255, 255, 255)), ("crack", (120, 150, 180)), ("pebble", (170, 190, 210)), ("snowdrift", (235, 245, 255))],
    "jungle": [("tuft", (80, 160, 60)), ("tuft", (110, 170, 60)), ("leaf", (70, 140, 60)), ("leaf", (150, 120, 50)), ("flower", (240, 200, 80)), ("flower", (230, 110, 150)), ("pebble", (110, 110, 90)), ("moss", (70, 120, 60))],
    "deck": [("puddle", (90, 150, 180)), ("nail", (60, 50, 40)), ("rope", (150, 120, 80)), ("knot", (90, 60, 36)), ("grain", (110, 76, 46)), ("grain", (110, 76, 46))],
    "metal": [("rivet", (150, 160, 170)), ("puddle", (80, 130, 160)), ("crack", (40, 46, 52)), ("plate", (120, 130, 140)), ("grate", (40, 46, 52))],
    "spire": [("ember", (255, 120, 60)), ("lavacrack", (255, 90, 40)), ("crack", (30, 20, 22)), ("bone", (220, 210, 190)), ("pebble", (80, 70, 74)), ("ash", (60, 52, 56))],
}


def load_data():
    txt = open(os.path.join(ROOT, "assets", "arena_data.js")).read()
    return json.loads(txt[txt.index("{"):txt.rindex("}") + 1])


def blocked(x, y, obs, pts, pad=10):
    for o in obs:
        if o[0] - pad < x < o[0] + o[2] + pad and o[1] - pad < y < o[1] + o[3] + pad:
            return True
    for p in pts:
        if abs(p[0] - x) < 26 and abs(p[1] - y) < 26:
            return True
    return False


def decal(d, kind, col, x, y, rng):
    X, Y = x * K, y * K
    dark = tuple(int(c * 0.55) for c in col)
    if kind == "pebble":
        r = rng.uniform(1.5, 3.5) * K
        d.ellipse([X - r - 1, Y - r * 0.7 - 1, X + r + 1, Y + r * 0.7 + 1], fill=dark + (200,))
        d.ellipse([X - r, Y - r * 0.7, X + r, Y + r * 0.7], fill=col + (230,))
        d.ellipse([X - r * 0.6, Y - r * 0.6, X, Y - r * 0.1], fill=tuple(min(255, c + 40) for c in col) + (200,))
    elif kind == "crack":
        px, py = X, Y
        for _ in range(rng.randint(3, 6)):
            nx, ny = px + rng.uniform(-14, 14) * K, py + rng.uniform(-9, 9) * K
            d.line([px, py, nx, ny], fill=col + (150,), width=K)
            px, py = nx, ny
    elif kind == "stain":
        r = rng.uniform(10, 24) * K
        d.ellipse([X - r, Y - r * 0.5, X + r, Y + r * 0.5], fill=col + (40,))
    elif kind == "puddle":
        r = rng.uniform(8, 18) * K
        d.ellipse([X - r, Y - r * 0.45, X + r, Y + r * 0.45], fill=col + (70,))
        d.arc([X - r * 0.7, Y - r * 0.3, X + r * 0.3, Y + r * 0.1], 200, 300, fill=(255, 255, 255, 90), width=K)
    elif kind == "ember":
        r = rng.uniform(1, 2.2) * K
        d.ellipse([X - r * 3, Y - r * 3, X + r * 3, Y + r * 3], fill=col + (30,))
        d.ellipse([X - r, Y - r, X + r, Y + r], fill=col + (220,))
    elif kind == "frost":
        r = rng.uniform(3, 7) * K
        for a in range(3):
            import math
            ang = a * math.pi / 3 + rng.random()
            d.line([X - math.cos(ang) * r, Y - math.sin(ang) * r * 0.6, X + math.cos(ang) * r, Y + math.sin(ang) * r * 0.6], fill=col + (120,), width=max(1, K // 2))
    elif kind == "leaf":
        import math
        r = rng.uniform(3, 6) * K
        ang = rng.uniform(0, math.pi)
        pts = [(X + math.cos(ang) * r, Y + math.sin(ang) * r * 0.5), (X + math.cos(ang + 1.6) * r * 0.35, Y + math.sin(ang + 1.6) * r * 0.2),
               (X - math.cos(ang) * r, Y - math.sin(ang) * r * 0.5), (X - math.cos(ang + 1.6) * r * 0.35, Y - math.sin(ang + 1.6) * r * 0.2)]
        d.polygon(pts, fill=col + (210,))
        d.line([pts[0], pts[2]], fill=dark + (200,), width=max(1, K // 2))
    elif kind == "moss":
        for _ in range(6):
            r = rng.uniform(2, 5) * K
            ox, oy = rng.uniform(-8, 8) * K, rng.uniform(-4, 4) * K
            d.ellipse([X + ox - r, Y + oy - r * 0.6, X + ox + r, Y + oy + r * 0.6], fill=col + (90,))
    elif kind == "tuft":
        import math
        for i in range(rng.randint(5, 9)):
            ang = -math.pi / 2 + rng.uniform(-0.7, 0.7); ln = rng.uniform(4, 9) * K
            c2 = tuple(min(255, max(0, v + rng.randint(-25, 25))) for v in col)
            d.line([X + rng.uniform(-3, 3) * K, Y, X + math.cos(ang) * ln, Y + math.sin(ang) * ln], fill=c2 + (230,), width=max(1, int(1.2 * K)))
    elif kind == "flower":
        for i in range(5):
            import math
            a2 = i * 2 * math.pi / 5
            d.ellipse([X + math.cos(a2) * 2.2 * K - 1.6 * K, Y + math.sin(a2) * 2.2 * K - 1.6 * K, X + math.cos(a2) * 2.2 * K + 1.6 * K, Y + math.sin(a2) * 2.2 * K + 1.6 * K], fill=col + (230,))
        d.ellipse([X - 1.3 * K, Y - 1.3 * K, X + 1.3 * K, Y + 1.3 * K], fill=(255, 240, 160, 255))
    elif kind == "weed":
        for i in range(4):
            d.line([X, Y, X + rng.uniform(-5, 5) * K, Y - rng.uniform(3, 7) * K], fill=col + (210,), width=K)
    elif kind == "casing":
        d.line([X, Y, X + 2.5 * K, Y + K], fill=col + (230,), width=int(1.4 * K))
    elif kind == "knot":
        r = rng.uniform(2, 4) * K
        d.ellipse([X - r, Y - r * 0.6, X + r, Y + r * 0.6], outline=col + (200,), width=K)
        d.ellipse([X - r * 0.4, Y - r * 0.25, X + r * 0.4, Y + r * 0.25], fill=col + (200,))
    elif kind == "grain":
        ln = rng.uniform(20, 50) * K
        d.line([X, Y, X + ln, Y + rng.uniform(-1, 1) * K], fill=col + (90,), width=max(1, K // 2))
    elif kind == "lavacrack":
        px, py = X, Y
        for _ in range(rng.randint(3, 6)):
            nx, ny = px + rng.uniform(-14, 14) * K, py + rng.uniform(-8, 8) * K
            d.line([px, py, nx, ny], fill=col + (60,), width=4 * K)
            d.line([px, py, nx, ny], fill=(255, 220, 140, 220), width=K)
            px, py = nx, ny
    elif kind == "ash":
        r = rng.uniform(6, 14) * K
        d.ellipse([X - r, Y - r * 0.5, X + r, Y + r * 0.5], fill=col + (60,))
    elif kind == "glint":
        r = rng.uniform(2, 4) * K
        d.line([X - r, Y, X + r, Y], fill=col + (200,), width=max(1, K // 2))
        d.line([X, Y - r, X, Y + r], fill=col + (200,), width=max(1, K // 2))
    elif kind == "snowdrift":
        r = rng.uniform(10, 22) * K
        d.ellipse([X - r, Y - r * 0.35, X + r, Y + r * 0.35], fill=col + (110,))
    elif kind == "slime":
        r = rng.uniform(3, 7) * K
        d.ellipse([X - r, Y - r * 0.5, X + r, Y + r * 0.5], fill=col + (120,))
        d.ellipse([X - r * 0.5, Y - r * 0.4, X - r * 0.1, Y - r * 0.15], fill=(220, 255, 200, 160))
    elif kind == "grate":
        gw, gh = 18 * K, 12 * K
        d.rectangle([X - gw / 2, Y - gh / 2, X + gw / 2, Y + gh / 2], fill=(20, 22, 24, 200), outline=col + (230,), width=K)
        for i in range(1, 4):
            xx = X - gw / 2 + i * gw / 4
            d.line([xx, Y - gh / 2, xx, Y + gh / 2], fill=col + (230,), width=K)
    elif kind == "plate":
        pw, ph = rng.uniform(24, 40) * K, rng.uniform(16, 26) * K
        d.rectangle([X - pw / 2, Y - ph / 2, X + pw / 2, Y + ph / 2], outline=(30, 34, 40, 140), width=K)
        for cx2, cy2 in ((X - pw / 2 + 3 * K, Y - ph / 2 + 3 * K), (X + pw / 2 - 3 * K, Y - ph / 2 + 3 * K), (X - pw / 2 + 3 * K, Y + ph / 2 - 3 * K), (X + pw / 2 - 3 * K, Y + ph / 2 - 3 * K)):
            d.ellipse([cx2 - K, cy2 - K, cx2 + K, cy2 + K], fill=col + (220,))
    elif kind == "nail":
        d.ellipse([X - K, Y - K, X + K, Y + K], fill=col + (200,))
    elif kind == "rivet":
        for i in range(4):
            xx = X + i * 7 * K
            d.ellipse([xx - 1.5 * K, Y - 1.5 * K, xx + 1.5 * K, Y + 1.5 * K], fill=(40, 44, 50, 200))
            d.ellipse([xx - 1.2 * K, Y - 1.6 * K, xx + 0.6 * K, Y], fill=col + (220,))
    elif kind == "rope":
        import math
        r = rng.uniform(6, 10) * K
        d.arc([X - r, Y - r * 0.5, X + r, Y + r * 0.5], 0, 300, fill=col + (220,), width=int(1.5 * K))
    elif kind == "bone":
        d.line([X - 6 * K, Y, X + 6 * K, Y + 2 * K], fill=col + (220,), width=int(1.6 * K))
        for ex in (-6, 6):
            d.ellipse([X + ex * K - 2 * K, Y - 2 * K + (2 * K if ex > 0 else 0) - K, X + ex * K + 2 * K, Y + 2 * K + (2 * K if ex > 0 else 0) - K], fill=col + (220,))


def detail(arena_id, info):
    src = os.path.join(BASE, info["img"])
    dst = os.path.join(ARENAS, info["img"])
    if not os.path.exists(src):
        os.makedirs(BASE, exist_ok=True)
        shutil.copy(dst, src)
    im = Image.open(src).convert("RGB")
    w, h = im.size
    rng = random.Random(hash(arena_id) & 0xffff)
    biome = BIOME.get(arena_id, "outpost")
    space = biome == "space"
    # 1) relief lighting: soft emboss of the luminance, light from upper-left
    lum = im.convert("L").filter(ImageFilter.GaussianBlur(1.2))
    a = np.asarray(lum, dtype=np.float32)
    gx = np.zeros_like(a); gy = np.zeros_like(a)
    gx[:, 1:-1] = a[:, 2:] - a[:, :-2]; gy[1:-1, :] = a[2:, :] - a[:-2, :]
    relief = np.clip(-(gx + gy) * 0.55, -38, 38)            # facing light => brighter
    rgb = np.asarray(im, dtype=np.float32)
    rgb += relief[..., None] * (0.35 if space else 1.0)
    # 2) grain: two octaves of value noise
    g1 = np.asarray(Image.fromarray((np.random.RandomState(rng.randint(0, 99999)).rand(h // 4, w // 4) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), dtype=np.float32) / 255 - 0.5
    g2 = np.random.RandomState(rng.randint(0, 99999)).rand(h, w).astype(np.float32) - 0.5
    grain = (g1 * 14 + g2 * 7) * (0.4 if space else 1.0)
    rgb += grain[..., None]
    macro = np.asarray(Image.fromarray((np.random.RandomState(rng.randint(0, 99999)).rand(8, 10) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), dtype=np.float32) / 255 - 0.5
    rgb *= (1 + macro * (0.05 if space else 0.16))[..., None]
    base = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8))
    # 3) contact shadows (ambient occlusion) around obstacles
    ao = Image.new("L", (w, h), 0)
    ad = ImageDraw.Draw(ao)
    for o in info.get("obstacles", []):
        x, y, ow, oh = [v * K for v in o]
        ad.rounded_rectangle([x - 4 * K, y + oh * 0.55, x + ow + 4 * K, y + oh + 7 * K], radius=6 * K, fill=110)
    ao = ao.filter(ImageFilter.GaussianBlur(7 * K))
    base = Image.composite(Image.new("RGB", (w, h), (8, 8, 12)), base, ao.point(lambda v: int(v * 0.55)))
    # 4) decals on the floor
    if not space:
        layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        pts = [info.get("playerStart", [320, 436])] + info.get("itemSpots", []) + info.get("spawns", [])
        kinds = DECALS[biome]
        placed = 0
        CAP = {"grate": 3, "plate": 5, "puddle": 5, "snowdrift": 6, "slime": 6, "lavacrack": 8, "ash": 8, "stain": 8, "rope": 3, "crack": 22, "rivet": 40}
        used = {}
        for _ in range(1400):
            if placed >= 170:
                break
            x, y = rng.uniform(16, 624), rng.uniform(WALL_H + 10, 470)
            if blocked(x, y, info.get("obstacles", []), pts):
                continue
            kind, col = kinds[rng.randrange(len(kinds))]
            if used.get(kind, 0) >= CAP.get(kind, 999):
                continue
            used[kind] = used.get(kind, 0) + 1
            decal(d, kind, col, x, y, rng)
            placed += 1
        layer = layer.filter(ImageFilter.GaussianBlur(0.35 * K))   # soften decal edges into the floor
        base = Image.alpha_composite(base.convert("RGBA"), layer).convert("RGB")
    # 5) key light + vignette + grade
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    key = 1.0 + 0.10 * np.exp(-(((xx - w * 0.35) / (w * 0.55)) ** 2 + ((yy - h * 0.35) / (h * 0.6)) ** 2))
    vig = 1.0 - 0.22 * np.clip(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2 - 0.35, 0, 1)
    out = np.asarray(base, dtype=np.float32) * (key * vig)[..., None]
    out = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))
    out = ImageEnhance.Contrast(out).enhance(1.06)
    out = out.filter(ImageFilter.UnsharpMask(radius=1.4, percent=60, threshold=2))
    out.save(dst)
    return dst


def main():
    data = load_data()
    want = sys.argv[1:] or list(data.keys())
    for aid in want:
        if aid in data:
            detail(aid, data[aid])
    print("detailed:", len(want))


if __name__ == "__main__":
    main()
