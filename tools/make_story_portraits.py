#!/usr/bin/env python3
"""
War Room - extra-sharp cutscene actors.
Re-renders the same procedural models from make_sprites.py at 6x (576 px
frames) for the idle pose only, so story scenes never upscale a sprite.

  python3 tools/make_story_portraits.py -> assets/sprites/hd6/<players|enemies>/<id>/<weapon>_idle.png
                                         and assets/sprites/hd6/ships/<char>.png (256 px frames)
"""
import os
from PIL import Image
import make_sprites as MS

HD = 6
MS.S = 3 * HD


def flush_hd(self):
    for _, fn in sorted(self.parts, key=lambda t: t[0]):
        fn()
    return self.img.resize((MS.F * HD, MS.F * HD), Image.LANCZOS)


MS.Renderer.flush = flush_hd
import sprite_detail as SD  # noqa: E402  (Step 29 detailed style)
SD.wrap_flush()


def build(style, weapon):
    # one idle frame, facing rows E, SE, S, SW, W only (all a story scene uses);
    # breathing is animated in code, so a single frame keeps memory low
    st = dict(MS.DEFAULT)
    st.update(style)
    pose = MS.poses("idle", weapon)[0]
    size = MS.F * HD
    sheet = Image.new("RGBA", (size, size * 5), (0, 0, 0, 0))
    for row, deg in enumerate(MS.DIR_DEGREES[:5]):
        sheet.paste(MS.render_character(deg, st, pose), (0, row * size))
    return sheet


def main():
    import sys
    only = sys.argv[1:]          # e.g. "sentinel": render just these enemies
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out = os.path.join(root, "assets", "sprites", "hd6")
    n = 0
    if only:
        for eid in only:
            w = list(MS.ENEMY_SHEETS[eid].keys())[0]
            d = os.path.join(out, "enemies", eid)
            os.makedirs(d, exist_ok=True)
            build(MS.ENEMIES[eid], w).save(os.path.join(d, "%s_idle.png" % w), optimize=True)
            n += 1
        print("story sheets:", n)
        return
    for cid, style in MS.PLAYERS.items():
        d = os.path.join(out, "players", cid)
        os.makedirs(d, exist_ok=True)
        build(style, "blade").save(os.path.join(d, "blade_idle.png"), optimize=True)
        n += 1
    for eid in ("rook", "warden", "drake", "regent", "golem", "sentinel"):    # sentinel = the Obsidian Champion (step 66)
        w = list(MS.ENEMY_SHEETS[eid].keys())[0]
        d = os.path.join(out, "enemies", eid)
        os.makedirs(d, exist_ok=True)
        build(MS.ENEMIES[eid], w).save(os.path.join(d, "%s_idle.png" % w), optimize=True)
        n += 1
    # starfighters (story scenes in space): keep the 4x supersampled render
    import make_space as SP
    FS = SP.F * SP.S
    for cid, (hull, accent, canopy) in SP.SHIPS.items():
        out_im = Image.new("RGBA", (FS * 2, FS * 8), (0, 0, 0, 0))
        for fr in range(2):
            base = SP.ship_east(fr, SP.C(*hull), SP.C(*accent), SP.C(*canopy), SP.C(110, 210, 255), "fighter")
            for row, deg in enumerate(SP.DIRS):
                out_im.paste(base.rotate(-deg, resample=Image.BICUBIC), (fr * FS, row * FS))
        d = os.path.join(out, "ships")
        os.makedirs(d, exist_ok=True)
        out_im.save(os.path.join(d, cid + ".png"), optimize=True)
        n += 1
    print("story sheets:", n)


if __name__ == "__main__":
    main()
