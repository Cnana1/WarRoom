#!/usr/bin/env python3
"""
War Room - Step 29: in-game sprite sheets in the detailed style at 2x
resolution (192 px frames instead of 96).  The game reads the frame size from
the image and draws 2x sheets at the same on-screen size (s29 module), so they
are simply sharper and richer.

  python3 tools/make_sprites_detail.py [ids...]   -> assets/sprites/<players|enemies>/<id>/*.png
"""
import os, sys, time
from PIL import Image
import make_sprites as MS

DENS = 2
MS.S = 4 * DENS


def flush_2x(self):
    for _, fn in sorted(self.parts, key=lambda t: t[0]):
        fn()
    return self.img.resize((MS.F * DENS, MS.F * DENS), Image.LANCZOS)


MS.Renderer.flush = flush_2x
import sprite_detail as SD  # noqa: E402
SD.wrap_flush()


def build(style, anim, weapon):
    st = dict(MS.DEFAULT)
    st.update(style)
    frames = MS.poses(anim, weapon)
    size = MS.F * DENS
    sheet = Image.new("RGBA", (size * len(frames), size * 8), (0, 0, 0, 0))
    for row, deg in enumerate(MS.DIR_DEGREES):
        for col, pose in enumerate(frames):
            sheet.paste(MS.render_character(deg, st, pose), (col * size, row * size))
    return sheet


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    sp = os.path.join(root, "assets", "sprites")
    want = set(sys.argv[1:])
    n, t0 = 0, time.time()
    for cid, style in MS.PLAYERS.items():
        if want and cid not in want:
            continue
        d = os.path.join(sp, "players", cid)
        os.makedirs(d, exist_ok=True)
        for weapon, anims in MS.PLAYER_SHEETS.items():
            for anim in anims:
                build(style, anim, weapon).save(os.path.join(d, "%s_%s.png" % (weapon, anim)), optimize=True)
                n += 1
        print(cid, n, int(time.time() - t0), "s", flush=True)
    for eid, style in MS.ENEMIES.items():
        if want and eid not in want:
            continue
        d = os.path.join(sp, "enemies", eid)
        os.makedirs(d, exist_ok=True)
        for weapon, anims in MS.ENEMY_SHEETS[eid].items():
            for anim in anims:
                build(style, anim, weapon).save(os.path.join(d, "%s_%s.png" % (weapon, anim)), optimize=True)
                n += 1
        print(eid, n, int(time.time() - t0), "s", flush=True)
    print("detailed sheets:", n)


if __name__ == "__main__":
    main()
