#!/usr/bin/env python3
"""
War Room - HD sprite sheets for close-ups (menu showcase, fighter cards,
perk screen, ghost realm, cutscenes).  Re-renders the SAME procedural models
from make_sprites.py with a 3x larger frame (288 px), so nothing is upscaled.

  python3 tools/make_portraits.py   -> assets/sprites/hd/<players|enemies>/<id>/<weapon>_<anim>.png
"""
import os

from PIL import Image

import make_sprites as MS

HD = 3
MS.S = 4 * HD

_flush = MS.Renderer.flush


def flush_hd(self):
    for _, fn in sorted(self.parts, key=lambda t: t[0]):
        fn()
    return self.img.resize((MS.F * HD, MS.F * HD), Image.LANCZOS)


MS.Renderer.flush = flush_hd
import sprite_detail as SD  # noqa: E402  (Step 29 detailed style)
SD.wrap_flush()


def build(style, anim, weapon):
    st = dict(MS.DEFAULT)
    st.update(style)
    frames = MS.poses(anim, weapon)
    size = MS.F * HD
    sheet = Image.new("RGBA", (size * len(frames), size * 8), (0, 0, 0, 0))
    for row, deg in enumerate(MS.DIR_DEGREES):
        for col, pose in enumerate(frames):
            sheet.paste(MS.render_character(deg, st, pose), (col * size, row * size))
    return sheet


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out = os.path.join(root, "assets", "sprites", "hd")
    n = 0
    for cid, style in MS.PLAYERS.items():
        d = os.path.join(out, "players", cid)
        os.makedirs(d, exist_ok=True)
        for weapon, anim in (("blade", "idle"), ("gun", "idle"), ("blade", "walk"), ("gun", "shoot"), ("blade", "slash")):
            build(style, anim, weapon).save(os.path.join(d, "%s_%s.png" % (weapon, anim)), optimize=True)
            n += 1
    for eid in ("rook", "warden", "drake", "regent", "grunt", "spitter", "crawler", "bloater", "mender", "imp", "archer", "brute", "guard",
                "stalker", "zombie", "hunter", "mossgolem", "golem", "sailor", "harpooner", "diver", "cultist", "sentinel"):
        if eid not in MS.ENEMIES:
            continue
        w = list(MS.ENEMY_SHEETS[eid].keys())[0]
        d = os.path.join(out, "enemies", eid)
        os.makedirs(d, exist_ok=True)
        build(MS.ENEMIES[eid], "idle", w).save(os.path.join(d, "%s_idle.png" % w), optimize=True)
        n += 1
    print("hd sheets:", n)


if __name__ == "__main__":
    main()
