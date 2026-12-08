#!/usr/bin/env python3
"""
War Room - Step 30: emote dances for every fighter, 2x detailed style.

  python3 tools/make_dances.py   -> assets/sprites/players/<id>/dance_<name>.png  (192 px frames, 8 dirs)
                                    assets/sprites/icons/dance_<name>.png         (Locker icons)
"""
import math
import os
import sys

from PIL import Image, ImageDraw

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

N = 8   # frames per dance


def dance_poses(name):
    out = []
    for f in range(N):
        u = f / float(N)
        a = u * 2 * math.pi
        p = {"weapon": "dance"}
        if name == "groove":
            up = math.sin(a)
            p.update(bob=abs(math.sin(a)) * 1.6, phase=a, stride=2.5,
                     rh=(6.0, 10.0, 18.0 + 8.0 * up), lh=(6.0, -10.0, 18.0 - 8.0 * up))
        elif name == "wave":
            p.update(bob=0.4 * math.sin(a), rh=(4.0, 11.0 + 3.5 * math.sin(a * 2), 31.0), lh=(2.0, -9.8, 10.5))
        elif name == "clap":
            k = abs(math.sin(a * 2))
            p.update(bob=0.8 * k, rh=(10.0, 1.6 + 5.0 * k, 18.0 + k), lh=(10.0, -1.6 - 5.0 * k, 18.0 + k))
        elif name == "salute":
            hold = min(1.0, f / 2.0)
            p.update(bob=0.3 * math.sin(a), rh=(7.0 - 2.0 * hold, 9.0 - 5.0 * hold, 13.0 + 13.0 * hold), lh=(2.0, -9.8, 11.0))
        elif name == "spin":
            p.update(bob=0.6 * abs(math.sin(a)), spin=u * 360.0, rh=(2.0, 15.0, 18.0), lh=(2.0, -15.0, 18.0))
        elif name == "flex":
            pump = abs(math.sin(a))
            p.update(bob=0.5 * pump, rh=(2.0, 13.0, 25.0 + 4.0 * pump), lh=(2.0, -13.0, 25.0 + 4.0 * pump))
        elif name == "robot":
            st = f % 4
            arms = [((10.0, 9.0, 18.0), (2.0, -9.8, 26.0)), ((10.0, 9.0, 18.0), (10.0, -9.0, 18.0)),
                    ((2.0, 9.8, 26.0), (10.0, -9.0, 18.0)), ((10.0, 9.0, 18.0), (10.0, -9.0, 18.0))][st]
            p.update(phase=(math.pi / 2) * (1 if f % 8 < 4 else -1), stride=1.8, rh=arms[0], lh=arms[1])
        elif name == "victory":
            hop = max(0.0, math.sin(a)) * 6.0
            p.update(bob=hop, rh=(4.0, 7.0, 32.0 + hop * 0.2), lh=(4.0, -7.0, 32.0 + hop * 0.2))
        elif name == "shuffle":
            p.update(phase=a * 2, stride=5.5, bob=abs(math.sin(a * 2)) * 1.0,
                     rh=(8.0 + 4.0 * math.sin(a), 8.0, 16.0), lh=(8.0 - 4.0 * math.sin(a), -8.0, 16.0))
        out.append(p)
    return out


DANCES = ["groove", "wave", "clap", "salute", "spin", "flex", "robot", "victory", "shuffle"]


def build(style, name):
    st = dict(MS.DEFAULT)
    st.update(style)
    frames = dance_poses(name)
    size = MS.F * DENS
    sheet = Image.new("RGBA", (size * len(frames), size * 8), (0, 0, 0, 0))
    for row, deg in enumerate(MS.DIR_DEGREES):
        for col, pose in enumerate(frames):
            sheet.paste(MS.render_character((deg + pose.get("spin", 0.0)) % 360, st, pose), (col * size, row * size))
    return sheet


def icon(name, frame_img):
    """locker icon: the south-facing frame on a dark badge"""
    im = Image.new("RGBA", (96, 96), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([2, 2, 93, 93], radius=16, fill=(26, 30, 40, 255), outline=(255, 211, 90, 200), width=3)
    f = frame_img.crop(frame_img.getbbox()) if frame_img.getbbox() else frame_img
    f.thumbnail((78, 78), Image.LANCZOS)
    im.alpha_composite(f, ((96 - f.width) // 2, (96 - f.height) // 2 + 2))
    return im


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    sp = os.path.join(root, "assets", "sprites")
    want = set(sys.argv[1:])
    n = 0
    for cid, style in MS.PLAYERS.items():
        if want and cid not in want:
            continue
        for name in DANCES:
            sh = build(style, name)
            sh.save(os.path.join(sp, "players", cid, "dance_%s.png" % name), optimize=True)
            n += 1
            if cid == "soldier":
                fr = sh.crop((MS.F * DENS * 2, 0, MS.F * DENS * 3, MS.F * DENS))
                icon(name, fr).save(os.path.join(sp, "icons", "dance_%s.png" % name))
        print(cid, n, flush=True)
    print("dance sheets:", n)


if __name__ == "__main__":
    main()
