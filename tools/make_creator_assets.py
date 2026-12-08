#!/usr/bin/env python3
"""
War Room - Step 36: Creator mode assets.
  * empty floors (floor + back wall, no props) for 8 biomes, with the same
    detail pass as the campaign arenas  -> assets/arenas/arena_floor_<biome>.png
  * every prop as its own sprite + collision box, painted by the SAME
    procedures that paint the campaign arenas -> assets/creator/<prop>.png
  * assets/creator/creator_data.js : CREATOR_FLOORS, CREATOR_PROPS
  python3 tools/make_creator_assets.py
"""
import json
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
import make_arenas as MA          # noqa: E402
import make_levels as ML          # noqa: E402
import make_act2_arenas as M2     # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "creator")
K = MA.K

FLOORS = [
    ("outpost", "Outpost Concrete", lambda: MA.Painter(901, MA.FLOOR[0], MA.FLOOR[1], MA.WALL[0], MA.WALL[1])),
    ("sewer", "Toxic Underworks", lambda: ML.ThemePainter(902, ML.SEWER_FLOOR[0], ML.SEWER_FLOOR[1], ML.SEWER_WALL[0], ML.SEWER_WALL[1])),
    ("ember", "Ember Caverns", lambda: ML.ThemePainter(903, ML.EMBER_FLOOR[0], ML.EMBER_FLOOR[1], ML.EMBER_WALL[0], ML.EMBER_WALL[1])),
    ("frost", "Frozen Citadel", lambda: ML.ThemePainter(904, ML.FROST_FLOOR[0], ML.FROST_FLOOR[1], ML.FROST_WALL[0], ML.FROST_WALL[1])),
    ("jungle", "Jungle Grass", lambda: M2.ActPainter(905, "grass", *M2.JUNGLE)),
    ("temple", "Temple Stones", lambda: M2.ActPainter(906, "stone", *M2.TEMPLE)),
    ("deck", "Ship Deck", lambda: M2.ActPainter(907, "planks", *M2.PLANK)),
    ("metal", "Steel Hold", lambda: M2.ActPainter(908, "metal", *M2.STEEL)),
    ("spire", "Dragon Spire", lambda: M2.ActPainter(909, "darkstone", *M2.SPIRE)),
]
DETAIL_BIOME = {"outpost": "outpost", "sewer": "sewer", "ember": "ember", "frost": "frost", "jungle": "jungle", "temple": "jungle", "deck": "deck", "metal": "metal", "spire": "spire"}

# prop id -> (name, painter factory key, call(painter, x, y), group)
TOXIC = ((36, 84, 44), (96, 180, 76), (92, 100, 90))
LAVA = ((130, 36, 20), (255, 150, 44), (60, 40, 40))
PROPS = [
    ("crate", "Crate", "basic", lambda p, x, y: p.crate(x, y, 62, 52, 0), "cover"),
    ("crate_dark", "Dark crate", "basic", lambda p, x, y: p.crate(x, y, 62, 52, 1), "cover"),
    ("crate_small", "Small crate", "basic", lambda p, x, y: p.crate(x, y, 40, 34, 2), "cover"),
    ("sandbags", "Sandbags", "basic", lambda p, x, y: p.sandbags(x, y, 110, rows=2), "cover"),
    ("barrel", "Barrel", "basic", lambda p, x, y: p.barrel(x, y), "cover"),
    ("block", "Concrete block", "basic", lambda p, x, y: p.block(x, y, 60, 50), "cover"),
    ("pillar", "Pillar", "basic", lambda p, x, y: p.pillar(x, y, 44), "cover"),
    ("pallet", "Pallet (walkable)", "basic", lambda p, x, y: p.pallet(x, y), "decor"),
    ("toxic_pool", "Toxic pool", "theme", lambda p, x, y: p.pool(x, y, 120, 54, *TOXIC, glow=(120, 255, 90), bubbles=8), "hazard"),
    ("toxic_barrel", "Toxic barrel", "theme", lambda p, x, y: p.toxic_barrel(x, y), "cover"),
    ("grate", "Grate (walkable)", "theme", lambda p, x, y: p.grate(x, y), "decor"),
    ("lava_pool", "Lava pool", "theme", lambda p, x, y: p.pool(x, y, 120, 54, *LAVA, glow=(255, 120, 30), bubbles=8), "hazard"),
    ("rocks", "Rocks", "theme", lambda p, x, y: p.rocks(x, y, 80, 56), "cover"),
    ("crystal_fire", "Ember crystals", "theme", lambda p, x, y: p.crystal(x, y, (255, 150, 70), 3), "decor"),
    ("iceblock", "Ice block", "theme", lambda p, x, y: p.iceblock(x, y, 64, 52), "cover"),
    ("snow", "Snow drift (walkable)", "theme", lambda p, x, y: p.snow(x, y, 110, 56), "decor"),
    ("ice_pillar", "Ice pillar", "theme", lambda p, x, y: p.tpillar(x, y, 50, (216, 238, 252), (130, 176, 214)), "cover"),
    ("crystal_ice", "Ice crystals", "theme", lambda p, x, y: p.crystal(x, y, (140, 220, 255), 3), "decor"),
    ("tree", "Tree", "act", lambda p, x, y: p.tree(x, y, 28), "cover"),
    ("ruin", "Ruin block", "act", lambda p, x, y: p.ruin(x, y, 56, 46), "cover"),
    ("fern", "Fern (walkable)", "act", lambda p, x, y: p.fern(x, y), "decor"),
    ("statue", "Statue", "act", lambda p, x, y: p.statue(x, y), "cover"),
    ("cannon", "Cannon", "act", lambda p, x, y: p.cannon(x, y, 1), "cover"),
    ("mast", "Mast", "act", lambda p, x, y: p.mast(x, y), "cover"),
    ("console", "Console", "act", lambda p, x, y: p.console(x, y), "cover"),
    ("torpedo_rack", "Torpedo rack", "act", lambda p, x, y: p.torpedo_rack(x, y), "cover"),
    ("brazier", "Brazier", "act", lambda p, x, y: p.brazier(x, y), "cover"),
    ("bones", "Bones (walkable)", "act", lambda p, x, y: p.bones(x, y, True), "decor"),
]


class Clear:
    """mixin: no floor / wall, transparent canvas"""
    def floor(self, a, b):
        pass

    def wall(self, a, b):
        pass


class ClearBasic(Clear, MA.Painter):
    pass


class ClearTheme(Clear, ML.ThemePainter):
    pass


class ClearAct(Clear, M2.ActPainter):
    pass


def clear_painter(kind):
    if kind == "basic":
        p = ClearBasic(1, (0, 0, 0), (0, 0, 0), (0, 0, 0), (0, 0, 0))
    elif kind == "theme":
        p = ClearTheme(1, (0, 0, 0), (0, 0, 0), (0, 0, 0), (0, 0, 0))
    else:
        p = ClearAct(1, "stone", (0, 0, 0), (0, 0, 0), (0, 0, 0), (0, 0, 0))
    p.img = Image.new("RGBA", p.img.size, (0, 0, 0, 0))
    p.d = ImageDraw.Draw(p.img)
    p.obstacles = []
    return p


def main():
    os.makedirs(OUT, exist_ok=True)
    floors = []
    import detail_arenas as DA
    for fid, name, make in FLOORS:
        p = make()
        if fid == "sewer":
            p.pipes(30)
        aid = "floor_" + fid
        base = os.path.join(DA.BASE, "arena_%s.png" % aid)
        os.makedirs(DA.BASE, exist_ok=True)
        p.img.convert("RGB").save(base)
        DA.BIOME[aid] = DETAIL_BIOME[fid]
        DA.detail(aid, {"img": "arena_%s.png" % aid, "obstacles": [], "playerStart": [320, 436], "spawns": [], "itemSpots": []})
        floors.append({"id": fid, "name": name, "img": "arena_%s.png" % aid})
    props = []
    AX, AY = 300, 260          # draw every prop around this anchor
    for pid, name, kind, call, group in PROPS:
        p = clear_painter(kind)
        call(p, AX, AY)
        bb = p.img.getbbox()
        if not bb:
            print("empty prop", pid)
            continue
        pad = 2 * K
        bb = (max(0, bb[0] - pad), max(0, bb[1] - pad), min(p.img.width, bb[2] + pad), min(p.img.height, bb[3] + pad))
        p.img.crop(bb).save(os.path.join(OUT, pid + ".png"), optimize=True)
        sx, sy = bb[0] / K - AX, bb[1] / K - AY                   # sprite offset from the anchor (world px)
        sw, sh = (bb[2] - bb[0]) / K, (bb[3] - bb[1]) / K
        solid = [[round(o[0] - AX, 1), round(o[1] - AY, 1), round(o[2], 1), round(o[3], 1)] for o in p.obstacles]
        props.append({"id": pid, "name": name, "group": group, "img": pid + ".png", "ox": round(sx, 1), "oy": round(sy, 1),
                      "w": round(sw, 1), "h": round(sh, 1), "solid": solid, "hazard": group == "hazard"})
    with open(os.path.join(OUT, "creator_data.js"), "w") as f:
        f.write("// generated by tools/make_creator_assets.py\nvar CREATOR_FLOORS = " + json.dumps(floors) + ";\nvar CREATOR_PROPS = " + json.dumps(props, indent=0) + ";\n")
    print("floors", len(floors), "props", len(props))


if __name__ == "__main__":
    main()
