#!/usr/bin/env python3
"""
War Room - Step 30: full-body story actors for the people met between
levels (Mags, Sister Wren, Tobin, Kestrel), same 6x detailed style as the
fighters' cutscene actors.  Unarmed, hands at rest.

  python3 tools/make_npc_actors.py -> assets/sprites/hd6/npcs/<id>.png  (576 px frames, 5 facing rows)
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
import sprite_detail as SD  # noqa: E402
SD.wrap_flush()

C = MS.C
NPC_STYLES = {
    "mags": dict(head="hood", helm_lo=C(150, 52, 40), helm_hi=C(206, 92, 66), visor=C(40, 30, 26), vest_lo=C(110, 96, 74), vest_hi=C(160, 142, 110),
                 pad=C(96, 80, 60), arm=C(140, 122, 96), arm_far=C(116, 100, 78), pants=C(84, 76, 64), pants_far=C(70, 62, 52), boot=C(60, 46, 34),
                 pack=C(120, 96, 64), cape=None, bulk=0.95, hunch=1.2, skin=C(196, 150, 114), glove=C(110, 84, 60), _gear=True),
    "wren": dict(head="hood", helm_lo=C(214, 216, 222), helm_hi=C(250, 250, 252), visor=C(40, 30, 26), vest_lo=C(130, 150, 160), vest_hi=C(190, 208, 214),
                 pad=C(236, 238, 240), arm=C(170, 188, 196), arm_far=C(146, 164, 172), pants=C(96, 106, 120), pants_far=C(80, 90, 104), boot=C(60, 50, 44),
                 pack=C(200, 60, 60), cape=None, bulk=0.9, skin=C(238, 204, 176), glove=C(236, 238, 240), _gear=False),
    "tobin": dict(head="helmet", helm_lo=C(84, 88, 98), helm_hi=C(126, 130, 142), visor=C(30, 32, 40), vest_lo=C(80, 84, 96), vest_hi=C(122, 126, 138),
                  pad=C(64, 66, 76), arm=C(104, 108, 120), arm_far=C(86, 90, 100), pants=C(66, 70, 80), pants_far=C(54, 58, 66), boot=C(36, 36, 42),
                  pack=None, cape=None, bulk=0.92, hunch=0.8, skin=C(214, 180, 150), glove=C(50, 50, 56), _gear=True),
    "kestrel": dict(head="hood", helm_lo=C(130, 98, 66), helm_hi=C(180, 144, 104), visor=C(30, 22, 16), vest_lo=C(96, 118, 76), vest_hi=C(140, 166, 112),
                    pad=C(160, 126, 88), arm=C(124, 92, 70), arm_far=C(104, 76, 58), pants=C(90, 72, 52), pants_far=C(74, 58, 42), boot=C(56, 42, 30),
                    pack=C(110, 84, 56), cape=C(120, 92, 62), bulk=1.0, skin=C(124, 84, 62), glove=C(124, 84, 62), _gear=True),
    # step 61: room characters
    "pell": dict(head="hood", helm_lo=C(84, 78, 72), helm_hi=C(118, 110, 100), visor=C(30, 26, 22), vest_lo=C(92, 84, 72), vest_hi=C(128, 118, 100),
                 pad=C(70, 64, 56), arm=C(110, 100, 86), arm_far=C(90, 82, 70), pants=C(70, 64, 56), pants_far=C(58, 52, 46), boot=C(44, 38, 32),
                 pack=None, cape=None, bulk=0.85, hunch=1.4, skin=C(210, 170, 140), glove=C(210, 170, 140), _gear=False),
    "vey": dict(head="helmet", helm_lo=C(66, 86, 66), helm_hi=C(104, 128, 100), visor=C(30, 36, 30), vest_lo=C(70, 98, 70), vest_hi=C(108, 140, 104),
                pad=C(90, 72, 46), arm=C(96, 120, 92), arm_far=C(80, 100, 76), pants=C(66, 80, 62), pants_far=C(54, 66, 50), boot=C(46, 38, 30),
                pack=C(96, 80, 54), cape=None, bulk=0.95, skin=C(180, 130, 98), glove=C(60, 54, 44), _gear=True),
    "sefa": dict(head="hood", helm_lo=C(96, 56, 124), helm_hi=C(140, 92, 168), visor=C(30, 22, 30), vest_lo=C(104, 66, 126), vest_hi=C(150, 110, 172),
                 pad=C(200, 170, 90), arm=C(120, 84, 140), arm_far=C(100, 68, 118), pants=C(84, 60, 96), pants_far=C(70, 50, 80), boot=C(60, 44, 40),
                 pack=None, cape=C(120, 80, 140), bulk=0.9, hunch=1.5, skin=C(150, 108, 82), glove=C(150, 108, 82), _gear=False),
}
REST = {"weapon": "dance", "rh": (-0.5, 11.6, 8.5), "lh": (-0.5, -11.6, 8.5)}


def build(style):
    st = dict(MS.DEFAULT)
    st.update(style)
    size = MS.F * HD
    sheet = Image.new("RGBA", (size, size * 5), (0, 0, 0, 0))
    for row, deg in enumerate(MS.DIR_DEGREES[:5]):
        sheet.paste(MS.render_character(deg, st, REST), (0, row * size))
    return sheet


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out = os.path.join(root, "assets", "sprites", "hd6", "npcs")
    os.makedirs(out, exist_ok=True)
    import sys
    only = [a for a in sys.argv[1:] if a in NPC_STYLES]
    for nid, st in NPC_STYLES.items():
        if only and nid not in only:
            continue
        build(st).save(os.path.join(out, nid + ".png"), optimize=True)
    print("npc actors:", len(NPC_STYLES))


if __name__ == "__main__":
    main()
