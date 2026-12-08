#!/usr/bin/env python3
"""
War Room - sprite generator (v2, step 3).

Everything here is drawn procedurally with Pillow: no downloaded or stock art.
Outputs (run from anywhere):
  assets/sprites/players/<id>/<weapon>_<anim>.png   6 playable characters
  assets/sprites/enemies/<id>/<weapon>_<anim>.png   Level 1 enemies
  assets/sprites/*.png                              icons, bullet, pickups

Every sheet: 8 rows (facing E,SE,S,SW,W,NW,N,NE - clockwise on screen) x N
frames of 96x96, transparent, ground pivot at frame centre.  (v3: frames grew
from 64 to 96 px with the SAME character size, so long blades, guns and
raised swings are never clipped by the frame edge in any direction.  The
game reads the frame size from each sheet.)
Frame counts are shared by every character: idle 2, walk 6, sprint 6, slash 3,
shoot 2, reload 3, hurt 1, death 5.

Usage:  python3 tools/make_sprites.py        (needs Pillow)
"""
import math
import os
from PIL import Image, ImageDraw

S = 4            # supersample factor
F = 96           # frame size (character model is still drawn on the 64-unit scale)
HALF = F / 2.0
SQUISH = 0.8     # top-down 3/4 camera squash
DIR_DEGREES = [0, 45, 90, 135, 180, 225, 270, 315]
OUT = (20, 24, 22, 255)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(4))


def C(r, g, b):
    return (r, g, b, 255)


# ----------------------------------------------------------------------
# STYLES - the default is the green Soldier; every character overrides some keys
# ----------------------------------------------------------------------
DEFAULT = dict(
    skin=C(224, 180, 138), glove=C(58, 52, 44),
    pants=C(58, 74, 66), pants_far=C(46, 60, 53), boot=C(36, 34, 32),
    arm=C(74, 124, 89), arm_far=C(60, 102, 73),
    vest_lo=C(58, 100, 72), vest_hi=C(104, 160, 124), pad=C(52, 88, 64),
    pack=C(110, 80, 48),
    helm_lo=C(78, 92, 82), helm_hi=C(132, 148, 136), visor=C(24, 40, 32),
    glow=None, head="helmet", cape=None, band=C(200, 52, 48), hair=C(50, 36, 30),
    accent=C(230, 220, 200),
    bulk=1.0, hunch=0.0,
    steel=C(214, 222, 230), hilt=C(140, 104, 58), blade_len=19.0, blade_w=2.3,
    gun=C(44, 48, 56), gun_hi=C(88, 94, 106), gun_w=3.0, gun_len=13.5,
    flash=(C(255, 190, 60), C(255, 244, 190)),
)

PLAYERS = {
    "soldier": dict(),
    "ranger": dict(
        blade_len=15.0, blade_w=3.0, steel=C(190, 196, 200), hilt=C(96, 70, 44),
        gun=C(110, 80, 50), gun_hi=C(168, 128, 84), gun_len=18.5,
        flash=(C(255, 160, 60), C(255, 230, 170)),
        pants=C(86, 70, 48), pants_far=C(70, 58, 40), boot=C(52, 40, 30),
        arm=C(118, 94, 62), arm_far=C(98, 78, 50),
        vest_lo=C(96, 74, 48), vest_hi=C(152, 122, 80), pad=C(80, 62, 40),
        pack=C(66, 96, 58), head="hood", helm_lo=C(92, 76, 52), helm_hi=C(142, 116, 78),
        visor=C(30, 22, 16), cape=C(84, 112, 70)),
    "phantom": dict(
        blade_len=24.0, blade_w=1.8, steel=C(188, 238, 255), hilt=C(70, 60, 110),
        gun=C(34, 32, 48), gun_hi=C(90, 230, 255), gun_w=2.4, gun_len=15.0,
        flash=(C(90, 230, 255), C(230, 255, 255)),
        pants=C(38, 36, 50), pants_far=C(30, 28, 40), boot=C(24, 22, 30),
        arm=C(62, 54, 90), arm_far=C(48, 42, 72),
        vest_lo=C(44, 40, 68), vest_hi=C(98, 86, 142), pad=C(34, 30, 52),
        pack=None, head="mask", helm_lo=C(36, 32, 54), helm_hi=C(80, 72, 112),
        glow=C(90, 230, 255), glove=C(30, 28, 40), cape=C(78, 52, 124)),
    "crimson": dict(
        blade_len=22.0, blade_w=4.6, steel=C(176, 168, 176), hilt=C(70, 24, 28),
        gun=C(86, 44, 44), gun_hi=C(170, 90, 80), gun_w=4.8, gun_len=15.5,
        flash=(C(255, 110, 40), C(255, 220, 120)),
        pants=C(62, 42, 46), pants_far=C(48, 32, 36), boot=C(30, 26, 28),
        arm=C(150, 44, 48), arm_far=C(122, 34, 38),
        vest_lo=C(120, 34, 40), vest_hi=C(214, 84, 84), pad=C(86, 86, 96),
        pack=C(60, 60, 68), head="horns", helm_lo=C(110, 110, 122), helm_hi=C(172, 172, 186),
        visor=C(40, 16, 16)),
    "arctic": dict(
        blade_len=20.0, blade_w=2.6, steel=C(170, 225, 255), hilt=C(210, 226, 240),
        gun=C(150, 182, 214), gun_hi=C(240, 248, 255), gun_w=3.4, gun_len=17.0,
        flash=(C(130, 220, 255), C(240, 255, 255)),
        pants=C(82, 98, 122), pants_far=C(66, 82, 106), boot=C(50, 56, 70),
        arm=C(122, 152, 192), arm_far=C(100, 130, 170),
        vest_lo=C(112, 142, 188), vest_hi=C(204, 228, 252), pad=C(240, 245, 250),
        pack=C(182, 202, 228), head="goggles", helm_lo=C(206, 222, 240), helm_hi=C(248, 252, 255)),
    "engineer": dict(
        blade_len=15.5, blade_w=3.8, steel=C(206, 150, 70), hilt=C(90, 90, 100),
        gun=C(120, 120, 132), gun_hi=C(255, 226, 90), gun_w=4.4, gun_len=14.0,
        flash=(C(255, 226, 90), C(255, 250, 200)),
        pants=C(72, 72, 78), pants_far=C(58, 58, 64), boot=C(62, 46, 32),
        arm=C(232, 142, 42), arm_far=C(202, 120, 32),
        vest_lo=C(214, 130, 34), vest_hi=C(255, 192, 84), pad=C(160, 100, 30),
        pack=C(124, 124, 134), head="hardhat", helm_lo=C(222, 182, 32), helm_hi=C(255, 228, 96)),
    # ---- unlockable fighters (v3) ----
    "corsair": dict(
        blade_len=20.0, blade_w=3.2, steel=C(220, 214, 196), hilt=C(214, 170, 60),
        gun=C(96, 62, 40), gun_hi=C(214, 170, 70), gun_w=5.6, gun_len=14.0,
        flash=(C(255, 170, 70), C(255, 240, 190)),
        skin=C(214, 164, 120), pants=C(54, 48, 60), pants_far=C(42, 38, 48), boot=C(40, 28, 22),
        arm=C(170, 40, 44), arm_far=C(140, 30, 36),
        vest_lo=C(140, 30, 38), vest_hi=C(204, 62, 62), pad=C(220, 176, 70),
        pack=None, head="tricorn", helm_lo=C(34, 30, 36), helm_hi=C(66, 60, 70), accent=C(226, 186, 80),
        feather=C(230, 70, 60), hair=C(40, 28, 22), cape=None),
    "dragoon": dict(
        blade_len=30.0, blade_w=2.4, steel=C(236, 226, 214), hilt=C(110, 60, 40),
        gun=C(110, 54, 36), gun_hi=C(255, 150, 60), gun_w=3.6, gun_len=19.0,
        flash=(C(255, 110, 30), C(255, 220, 120)),
        pants=C(70, 36, 34), pants_far=C(56, 28, 26), boot=C(44, 30, 26),
        arm=C(160, 110, 60), arm_far=C(130, 88, 46),
        vest_lo=C(120, 40, 36), vest_hi=C(190, 74, 54), pad=C(196, 150, 80),
        pack=None, head="dragoon", helm_lo=C(130, 90, 54), helm_hi=C(210, 166, 100), accent=C(236, 220, 190),
        band=C(200, 50, 40), glow=C(255, 150, 60), cape=C(120, 30, 30)),
}

ENEMIES = {
    "grunt": dict(
        skin=C(214, 170, 130), glove=C(70, 52, 40),
        pants=C(76, 64, 54), pants_far=C(62, 52, 44), boot=C(48, 38, 30),
        arm=C(152, 76, 58), arm_far=C(126, 60, 46),
        vest_lo=C(104, 80, 56), vest_hi=C(152, 122, 86), pad=C(82, 62, 46),
        pack=C(92, 70, 48), head="bandana", band=C(204, 54, 50), hair=C(46, 34, 28),
        bulk=1.08, hunch=1.6,
        steel=C(182, 166, 148), hilt=C(84, 58, 42), blade_len=15.0, blade_w=3.2),
    "spitter": dict(
        skin=C(170, 200, 150), glove=C(36, 48, 44),
        pants=C(46, 64, 66), pants_far=C(36, 52, 54), boot=C(30, 38, 38),
        arm=C(62, 98, 94), arm_far=C(48, 80, 76),
        vest_lo=C(50, 84, 84), vest_hi=C(98, 152, 142), pad=C(40, 66, 66),
        pack=C(92, 142, 112), head="gasmask", helm_lo=C(42, 70, 70), helm_hi=C(84, 122, 114),
        bulk=0.92, hunch=1.0,
        gun=C(48, 68, 52), gun_hi=C(116, 156, 94), gun_w=5.0, gun_len=14.0,
        flash=(C(150, 255, 110), C(236, 255, 170))),
    "rook": dict(
        skin=C(200, 160, 128), glove=C(30, 28, 34),
        pants=C(52, 48, 58), pants_far=C(40, 36, 46), boot=C(30, 28, 34),
        arm=C(80, 84, 98), arm_far=C(64, 68, 84),
        vest_lo=C(74, 78, 96), vest_hi=C(152, 158, 180), pad=C(150, 40, 44),
        pack=None, head="plume", helm_lo=C(92, 98, 118), helm_hi=C(178, 184, 202),
        visor=C(20, 16, 22), cape=C(150, 28, 36), band=C(190, 40, 48),
        bulk=1.22, hunch=0.5,
        steel=C(204, 210, 218), hilt=C(176, 124, 40), blade_len=26.0, blade_w=3.6),
    "crawler": dict(
        skin=C(150, 196, 104), glove=C(60, 90, 50),
        pants=C(54, 80, 56), pants_far=C(42, 66, 44), boot=C(34, 52, 36),
        arm=C(120, 170, 84), arm_far=C(96, 144, 66),
        vest_lo=C(70, 112, 62), vest_hi=C(130, 190, 96), pad=C(54, 90, 50),
        pack=None, head="mask", helm_lo=C(70, 112, 62), helm_hi=C(150, 200, 110), glow=C(190, 255, 90),
        bulk=0.9, hunch=3.2,
        steel=C(210, 224, 170), hilt=C(80, 110, 60), blade_len=11.0, blade_w=2.6),
    "bloater": dict(
        skin=C(190, 196, 110), glove=C(90, 96, 50),
        pants=C(82, 90, 54), pants_far=C(66, 74, 42), boot=C(50, 54, 34),
        arm=C(176, 170, 90), arm_far=C(150, 146, 72),
        vest_lo=C(150, 140, 70), vest_hi=C(214, 206, 120), pad=C(120, 110, 56),
        pack=C(96, 140, 70), head="hazmat", helm_lo=C(120, 130, 66), helm_hi=C(196, 204, 120), glow=C(255, 240, 90),
        bulk=1.75, hunch=1.2,
        steel=C(220, 214, 180), hilt=C(110, 100, 60), blade_len=8.0, blade_w=5.0),
    "mender": dict(
        skin=C(200, 220, 210), glove=C(240, 244, 240),
        pants=C(70, 110, 108), pants_far=C(56, 92, 90), boot=C(44, 70, 70),
        arm=C(230, 238, 234), arm_far=C(200, 214, 210),
        vest_lo=C(180, 214, 206), vest_hi=C(246, 252, 248), pad=C(70, 190, 160),
        pack=C(70, 190, 160), head="hood", helm_lo=C(196, 224, 218), helm_hi=C(250, 255, 252), visor=C(30, 60, 56),
        cape=C(110, 210, 180), bulk=0.95, hunch=0.8,
        gun=C(60, 170, 140), gun_hi=C(200, 255, 230), gun_w=3.6, gun_len=17.0,
        flash=(C(120, 255, 200), C(230, 255, 245))),
    "warden": dict(
        skin=C(170, 190, 120), glove=C(40, 60, 40),
        pants=C(44, 64, 50), pants_far=C(34, 52, 40), boot=C(30, 40, 30),
        arm=C(70, 110, 70), arm_far=C(56, 92, 58),
        vest_lo=C(58, 96, 64), vest_hi=C(120, 176, 100), pad=C(150, 190, 60),
        pack=C(96, 140, 70), head="hazmat", helm_lo=C(70, 104, 70), helm_hi=C(150, 196, 120), glow=C(190, 255, 80),
        cape=C(40, 110, 54), bulk=1.4, hunch=1.0,
        steel=C(170, 190, 150), hilt=C(80, 100, 60), blade_len=24.0, blade_w=5.0),
    "imp": dict(
        skin=C(226, 110, 70), glove=C(90, 30, 24),
        pants=C(86, 40, 34), pants_far=C(70, 30, 26), boot=C(50, 24, 22),
        arm=C(214, 96, 58), arm_far=C(180, 76, 46),
        vest_lo=C(130, 44, 36), vest_hi=C(230, 120, 66), pad=C(255, 170, 60),
        pack=None, head="horns", helm_lo=C(180, 70, 50), helm_hi=C(240, 130, 80), visor=C(255, 220, 90), accent=C(255, 190, 90),
        bulk=0.82, hunch=2.0,
        gun=C(90, 36, 30), gun_hi=C(255, 170, 60), gun_w=3.4, gun_len=12.0,
        flash=(C(255, 120, 30), C(255, 230, 120))),
    "brute": dict(
        skin=C(190, 100, 70), glove=C(50, 36, 34),
        pants=C(70, 50, 48), pants_far=C(56, 40, 38), boot=C(40, 30, 28),
        arm=C(176, 86, 56), arm_far=C(146, 70, 46),
        vest_lo=C(80, 70, 70), vest_hi=C(140, 126, 124), pad=C(255, 130, 40),
        pack=None, head="horns", helm_lo=C(96, 86, 86), helm_hi=C(160, 146, 144), visor=C(255, 140, 40), accent=C(210, 190, 160),
        bulk=1.6, hunch=1.4,
        steel=C(84, 74, 74), hilt=C(60, 44, 40), blade_len=15.0, blade_w=7.0),
    "drake": dict(
        skin=C(190, 80, 56), glove=C(60, 30, 26),
        pants=C(96, 40, 36), pants_far=C(78, 30, 28), boot=C(50, 26, 24),
        arm=C(200, 74, 48), arm_far=C(166, 58, 38),
        vest_lo=C(140, 46, 38), vest_hi=C(240, 130, 70), pad=C(255, 180, 60),
        pack=C(120, 50, 40), head="drake", helm_lo=C(170, 60, 44), helm_hi=C(236, 120, 74), accent=C(240, 210, 150),
        cape=C(120, 36, 34), bulk=1.5, hunch=1.6,
        gun=C(90, 40, 34), gun_hi=C(255, 160, 50), gun_w=5.0, gun_len=13.0,
        flash=(C(255, 120, 30), C(255, 230, 120))),
    "archer": dict(
        skin=C(214, 226, 238), glove=C(70, 100, 130),
        pants=C(70, 96, 130), pants_far=C(56, 80, 112), boot=C(44, 60, 84),
        arm=C(150, 190, 230), arm_far=C(120, 160, 204),
        vest_lo=C(96, 136, 186), vest_hi=C(190, 224, 250), pad=C(230, 244, 255),
        pack=C(120, 160, 210), head="hood", helm_lo=C(130, 170, 220), helm_hi=C(220, 240, 255), visor=C(20, 40, 70),
        cape=C(110, 150, 206), bulk=0.95, hunch=0.5,
        gun=C(120, 160, 210), gun_hi=C(130, 240, 255), gun_w=2.8, gun_len=23.0,
        flash=(C(120, 240, 255), C(240, 255, 255))),
    "guard": dict(
        skin=C(200, 216, 232), glove=C(120, 150, 186),
        pants=C(110, 134, 170), pants_far=C(90, 112, 148), boot=C(64, 80, 108),
        arm=C(190, 214, 240), arm_far=C(160, 186, 216),
        vest_lo=C(150, 178, 214), vest_hi=C(226, 240, 255), pad=C(120, 190, 255),
        pack=None, head="helmet", helm_lo=C(170, 196, 226), helm_hi=C(240, 248, 255), visor=C(30, 60, 110),
        bulk=1.38, hunch=0.4,
        steel=C(190, 224, 250), hilt=C(110, 140, 180), blade_len=17.0, blade_w=3.4),
    "regent": dict(
        skin=C(190, 214, 236), glove=C(60, 90, 140),
        pants=C(70, 90, 140), pants_far=C(56, 74, 120), boot=C(40, 50, 90),
        arm=C(120, 160, 230), arm_far=C(96, 134, 204),
        vest_lo=C(80, 110, 180), vest_hi=C(190, 220, 255), pad=C(240, 250, 255),
        pack=None, head="crown", helm_lo=C(130, 170, 230), helm_hi=C(226, 244, 255), visor=C(20, 30, 70), glow=C(140, 240, 255),
        accent=C(230, 248, 255), cape=C(60, 90, 170), bulk=1.4, hunch=0.2,
        steel=C(210, 240, 255), hilt=C(120, 170, 230), blade_len=28.0, blade_w=4.4),
    # ---- Level 6: Verdant Ruins (jungle) ----
    "stalker": dict(
        skin=C(214, 160, 70), glove=C(60, 40, 24),
        pants=C(120, 84, 40), pants_far=C(100, 70, 32), boot=C(60, 42, 24),
        arm=C(206, 150, 64), arm_far=C(176, 126, 52),
        vest_lo=C(160, 110, 46), vest_hi=C(226, 176, 86), pad=C(70, 50, 30),
        pack=None, head="beast", helm_lo=C(176, 120, 50), helm_hi=C(232, 182, 92), accent=C(255, 210, 160),
        glow=C(255, 230, 80), bulk=0.95, hunch=3.0,
        steel=C(250, 240, 220), hilt=C(150, 110, 60), blade_len=9.0, blade_w=3.0),
    "zombie": dict(
        skin=C(150, 170, 130), glove=C(110, 130, 96), hair=C(60, 60, 44),
        pants=C(70, 62, 52), pants_far=C(56, 50, 42), boot=C(44, 38, 32),
        arm=C(140, 160, 120), arm_far=C(116, 136, 98),
        vest_lo=C(96, 96, 70), vest_hi=C(140, 136, 100), pad=C(80, 80, 60),
        pack=None, head="zombie", accent=C(196, 110, 200), glow=C(210, 255, 120),
        shrooms=[(-2.5, 2.5), (1.0, -3.0)], bulk=1.05, hunch=2.6,
        steel=C(150, 170, 130), hilt=C(110, 130, 96), blade_len=6.0, blade_w=3.4),
    "hunter": dict(
        skin=C(220, 176, 136), glove=C(70, 54, 40), hair=C(70, 48, 30),
        pants=C(140, 120, 80), pants_far=C(118, 100, 66), boot=C(70, 52, 36),
        arm=C(176, 156, 108), arm_far=C(150, 132, 90),
        vest_lo=C(150, 132, 86), vest_hi=C(208, 190, 136), pad=C(110, 84, 50),
        pack=C(110, 84, 50), head="pith", helm_lo=C(196, 178, 128), helm_hi=C(236, 222, 176), band=C(90, 64, 40),
        bulk=0.95, hunch=0.6,
        gun=C(110, 80, 50), gun_hi=C(160, 230, 100), gun_w=2.4, gun_len=22.0,
        flash=(C(150, 255, 110), C(236, 255, 190))),
    "mossgolem": dict(
        skin=C(130, 136, 128), glove=C(96, 100, 94),
        pants=C(96, 102, 92), pants_far=C(80, 86, 76), boot=C(70, 74, 66),
        arm=C(130, 138, 126), arm_far=C(108, 116, 104),
        vest_lo=C(110, 118, 106), vest_hi=C(156, 164, 150), pad=C(86, 150, 70),
        pack=None, head="golem", helm_lo=C(116, 124, 112), helm_hi=C(170, 178, 164), moss=C(96, 170, 70),
        glow=C(170, 255, 130), bulk=1.65, hunch=1.2,
        steel=C(130, 138, 126), hilt=C(96, 100, 94), blade_len=9.0, blade_w=7.0),
    "golem": dict(
        skin=C(150, 146, 136), glove=C(110, 108, 100),
        pants=C(110, 106, 98), pants_far=C(92, 88, 80), boot=C(80, 76, 70),
        arm=C(150, 146, 136), arm_far=C(126, 122, 114),
        vest_lo=C(126, 122, 112), vest_hi=C(186, 180, 166), pad=C(90, 220, 210),
        pack=None, head="golem", helm_lo=C(136, 132, 122), helm_hi=C(196, 190, 176), moss=C(90, 160, 70),
        glow=C(110, 255, 240), cape=C(70, 130, 60), bulk=2.0, hunch=1.0,
        steel=C(160, 156, 146), hilt=C(90, 220, 210), blade_len=22.0, blade_w=8.0),
    # ---- Level 7: Drowned Fleet (sea) ----
    "sailor": dict(
        skin=C(140, 170, 176), glove=C(100, 130, 136), hair=C(40, 60, 54),
        pants=C(40, 60, 96), pants_far=C(32, 48, 80), boot=C(30, 34, 40),
        arm=C(220, 224, 228), arm_far=C(190, 196, 200),
        vest_lo=C(190, 200, 210), vest_hi=C(236, 240, 244), pad=C(40, 70, 110),
        pack=None, head="zombie", cap=C(40, 60, 100), glow=C(140, 255, 230), accent=C(70, 140, 80),
        shrooms=[], bulk=1.0, hunch=2.2,
        steel=C(160, 130, 100), hilt=C(90, 70, 50), blade_len=16.0, blade_w=3.0),
    "harpooner": dict(
        skin=C(214, 170, 136), glove=C(60, 56, 50), hair=C(120, 80, 50),
        pants=C(60, 70, 80), pants_far=C(48, 56, 66), boot=C(40, 40, 44),
        arm=C(230, 196, 60), arm_far=C(200, 168, 46),
        vest_lo=C(210, 176, 46), vest_hi=C(250, 220, 90), pad=C(70, 70, 76),
        pack=None, head="sailor", helm_lo=C(30, 60, 110), helm_hi=C(60, 100, 160),
        bulk=1.1, hunch=0.6,
        gun=C(90, 90, 100), gun_hi=C(220, 220, 230), gun_w=4.0, gun_len=22.0,
        flash=(C(200, 230, 255), C(255, 255, 255))),
    "diver": dict(
        skin=C(200, 160, 120), glove=C(70, 60, 50),
        pants=C(120, 110, 90), pants_far=C(100, 92, 74), boot=C(60, 56, 50),
        arm=C(150, 136, 110), arm_far=C(126, 114, 92),
        vest_lo=C(130, 118, 94), vest_hi=C(176, 162, 132), pad=C(196, 150, 70),
        pack=C(196, 150, 70), head="diver", helm_lo=C(176, 128, 60), helm_hi=C(236, 196, 110), visor=C(60, 120, 120),
        accent=C(240, 220, 160), bulk=1.55, hunch=0.8,
        steel=C(60, 64, 72), hilt=C(110, 90, 60), blade_len=14.0, blade_w=6.0),
    # ---- Level 8: Dragon Spire ----
    "cultist": dict(
        skin=C(200, 150, 120), glove=C(40, 20, 20),
        pants=C(50, 24, 26), pants_far=C(40, 18, 20), boot=C(30, 16, 16),
        arm=C(90, 30, 34), arm_far=C(72, 24, 28),
        vest_lo=C(80, 26, 30), vest_hi=C(140, 46, 46), pad=C(220, 150, 60),
        pack=None, head="cowl", helm_lo=C(70, 22, 26), helm_hi=C(130, 40, 42), glow=C(255, 140, 40),
        cape=C(60, 18, 22), bulk=0.95, hunch=0.8,
        gun=C(70, 40, 30), gun_hi=C(255, 140, 50), gun_w=2.6, gun_len=20.0,
        flash=(C(255, 120, 30), C(255, 230, 120))),
    "sentinel": dict(
        skin=C(60, 56, 62), glove=C(40, 38, 44),
        pants=C(50, 46, 54), pants_far=C(40, 36, 44), boot=C(34, 30, 36),
        arm=C(66, 62, 70), arm_far=C(54, 50, 58),
        vest_lo=C(56, 52, 60), vest_hi=C(96, 90, 100), pad=C(255, 120, 40),
        pack=None, head="golem", helm_lo=C(60, 56, 64), helm_hi=C(104, 98, 110), cracks=C(255, 130, 40),
        glow=C(255, 160, 60), bulk=1.75, hunch=1.0,
        steel=C(70, 66, 74), hilt=C(255, 120, 40), blade_len=10.0, blade_w=7.5),
}


# ----------------------------------------------------------------------
# renderer
# ----------------------------------------------------------------------
class Renderer:
    def __init__(self, theta_deg):
        self.t = math.radians(theta_deg)
        self.c = math.cos(self.t)
        self.s = math.sin(self.t)
        self.img = Image.new("RGBA", (F * S, F * S), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.img)
        self.parts = []

    def p(self, x, y, z=0.0):
        xr = x * self.c - y * self.s
        yr = x * self.s + y * self.c
        return ((HALF + xr) * S, (HALF + yr * SQUISH - z) * S)

    def depth(self, x, y):
        return x * self.s + y * self.c

    def poly_blob(self, x, y, z, a, b, fill):
        pts = []
        for i in range(32):
            u = 2 * math.pi * i / 32
            pts.append(self.p(x + a * math.cos(u), y + b * math.sin(u), z))
        self.d.polygon(pts, fill=fill)

    def blob(self, x, y, z, a, b, fill, ow=1.1):
        if ow > 0:
            self.poly_blob(x, y, z, a + ow, b + ow, OUT)
        self.poly_blob(x, y, z, a, b, fill)

    def poly(self, pts, fill, ow=1.0):
        if ow > 0:
            cx = sum(q[0] for q in pts) / len(pts)
            cy = sum(q[1] for q in pts) / len(pts)
            grown = []
            for q in pts:
                vx, vy = q[0] - cx, q[1] - cy
                n = math.hypot(vx, vy) or 1.0
                grown.append((q[0] + vx / n * ow * S, q[1] + vy / n * ow * S))
            self.d.polygon(grown, fill=OUT)
        self.d.polygon(pts, fill=fill)

    def capsule(self, p0, p1, w, fill, ow=1.1):
        def stroke(width, color):
            self.d.line([p0, p1], fill=color, width=max(1, int(width * S)))
            r = width * S / 2
            for q in (p0, p1):
                self.d.ellipse([q[0] - r, q[1] - r, q[0] + r, q[1] + r], fill=color)
        if ow > 0:
            stroke(w + 2 * ow, OUT)
        stroke(w, fill)

    def add(self, depth, fn):
        self.parts.append((depth, fn))

    def flush(self):
        for _, fn in sorted(self.parts, key=lambda t: t[0]):
            fn()
        return self.img.resize((F, F), Image.LANCZOS)


def draw_head(r, st, hx, hz, facing_viewer):
    kind = st["head"]

    def dome(rad, lo, hi, z=hz):
        r.poly_blob(hx, 0, z, rad + 1.2, rad + 1.2, OUT)
        facs = (1.0, 0.972, 0.861, 0.667)
        for k, f in enumerate(facs):
            r.poly_blob(hx, 0, z + k * 1.2, rad * f, rad * f, lerp(lo, hi, k / 3.0))

    if kind == "helmet":
        dome(7.2, st["helm_lo"], st["helm_hi"])
        if facing_viewer:
            r.blob(hx + 4.4, 0, hz + 1.6, 2.3, 4.6, st["visor"], ow=0.6)
    elif kind == "hood":
        dome(7.8, st["helm_lo"], st["helm_hi"])
        r.blob(hx - 5.8, 0, hz + 2.6, 2.6, 2.8, st["helm_hi"], ow=0.8)  # hood tip
        if facing_viewer:
            r.blob(hx + 4.8, 0, hz + 1.4, 2.7, 5.0, st["visor"], ow=0.6)
            r.blob(hx + 5.4, 0, hz + 1.6, 1.3, 2.6, st["skin"], ow=0)
    elif kind == "mask":
        dome(7.2, st["helm_lo"], st["helm_hi"])
        if facing_viewer:
            r.blob(hx + 4.4, 0, hz + 1.6, 2.0, 5.2, st["glow"] or st["visor"], ow=0.7)
    elif kind == "horns":
        for sd in (-1, 1):
            r.capsule(r.p(hx, sd * 6.0, hz + 3), r.p(hx + 1.2, sd * 11.5, hz + 9), 2.6, st["accent"])
        dome(7.2, st["helm_lo"], st["helm_hi"])
        if facing_viewer:
            r.blob(hx + 4.4, 0, hz + 1.6, 2.3, 4.6, st["visor"], ow=0.6)
    elif kind == "goggles":
        r.poly_blob(hx, 0, hz - 0.6, 9.2, 9.2, OUT)
        r.poly_blob(hx, 0, hz - 0.6, 8.2, 8.2, C(236, 240, 244))  # fur trim
        dome(6.8, st["helm_lo"], st["helm_hi"], z=hz + 0.4)
        if facing_viewer:
            r.blob(hx + 4.2, 0, hz + 1.8, 2.3, 5.8, C(232, 150, 44), ow=0.7)
            r.blob(hx + 4.9, -1.9, hz + 2.2, 0.9, 1.5, C(255, 244, 200), ow=0)
            r.blob(hx + 4.9, 1.9, hz + 2.2, 0.9, 1.5, C(255, 244, 200), ow=0)
    elif kind == "hardhat":
        r.poly_blob(hx + 1.2, 0, hz + 0.1, 9.6, 8.8, OUT)
        r.poly_blob(hx + 1.2, 0, hz + 0.1, 8.5, 7.7, lerp(st["helm_lo"], C(0, 0, 0), 0.2))  # brim
        dome(6.6, st["helm_lo"], st["helm_hi"], z=hz + 0.8)
        r.capsule(r.p(hx + 2.5, 0, hz + 5.6), r.p(hx - 4.5, 0, hz + 5.2), 1.6, st["helm_hi"], ow=0)
        if facing_viewer:
            r.blob(hx + 5.6, 0, hz + 0.4, 1.8, 4.0, st["skin"], ow=0.6)
    elif kind == "bandana":
        dome(6.4, lerp(st["skin"], C(0, 0, 0), 0.25), st["skin"])
        r.poly_blob(hx, 0, hz + 2.6, 6.7, 6.7, OUT)
        r.poly_blob(hx, 0, hz + 2.6, 6.0, 6.0, st["band"])
        r.poly_blob(hx - 1.0, 0, hz + 3.8, 4.4, 4.4, st["hair"])
        r.blob(hx - 7.0, 0, hz + 1.6, 2.4, 2.6, st["band"], ow=0.8)  # knot
        if facing_viewer:
            r.blob(hx + 4.6, 0, hz + 0.6, 1.2, 3.6, lerp(st["skin"], C(0, 0, 0), 0.45), ow=0)
    elif kind == "gasmask":
        dome(7.2, st["helm_lo"], st["helm_hi"])
        if facing_viewer:
            r.blob(hx + 5.0, 0, hz + 0.8, 3.0, 4.4, C(118, 128, 118), ow=0.8)
            for sd in (-1, 1):
                r.blob(hx + 6.0, sd * 2.4, hz + 1.8, 1.4, 1.7, C(150, 255, 120), ow=0.6)
            r.blob(hx + 8.3, 0, hz + 0.4, 1.7, 2.1, C(70, 76, 70), ow=0.7)
    elif kind == "plume":
        dome(7.8, st["helm_lo"], st["helm_hi"])
        r.capsule(r.p(hx + 4, 0, hz + 5.6), r.p(hx - 8.5, 0, hz + 4.2), 3.4, st["band"])
        if facing_viewer:
            r.blob(hx + 4.8, 0, hz + 1.4, 1.6, 5.0, st["visor"], ow=0.5)

    elif kind == "hazmat":
        dome(8.2, st["helm_lo"], st["helm_hi"])
        if facing_viewer:
            r.blob(hx + 5.0, 0, hz + 1.2, 3.2, 6.2, st["glow"] or C(150, 255, 120), ow=0.8)
            r.blob(hx + 5.8, -2.0, hz + 2.4, 1.0, 1.6, C(255, 255, 255), ow=0)
    elif kind == "crown":
        dome(7.2, st["helm_lo"], st["helm_hi"])
        for k in range(-2, 3):
            r.capsule(r.p(hx, k * 3.0, hz + 6), r.p(hx - 0.5, k * 3.4, hz + 11.5 - abs(k) * 1.6), 1.9, st["accent"])
        if facing_viewer:
            r.blob(hx + 4.4, 0, hz + 1.6, 2.2, 4.8, st["glow"] or st["visor"], ow=0.6)
    elif kind == "drake":
        for sd in (-1, 1):
            r.capsule(r.p(hx - 1.0, sd * 5.0, hz + 4), r.p(hx - 8.0, sd * 9.5, hz + 8.5), 2.8, st["accent"])
        dome(7.8, st["helm_lo"], st["helm_hi"])
        r.blob(hx + 6.8, 0, hz + 0.4, 4.6, 3.8, st["helm_hi"], ow=0.9)
        if facing_viewer:
            r.blob(hx + 10.2, -1.4, hz + 0.8, 0.9, 0.9, C(40, 20, 16), ow=0)
            r.blob(hx + 10.2, 1.4, hz + 0.8, 0.9, 0.9, C(40, 20, 16), ow=0)
            for sd in (-1, 1):
                r.blob(hx + 3.6, sd * 3.4, hz + 3.0, 1.1, 1.6, C(255, 220, 80), ow=0.5)
    # ---- Act II heads (v3) ------------------------------------------------
    elif kind == "zombie":            # rotting skin, glowing sunken eyes, optional fungus / sailor cap
        dome(6.9, lerp(st["skin"], C(0, 0, 0), 0.35), st["skin"])
        r.poly_blob(hx - 1.6, 1.5, hz + 4.2, 3.2, 2.6, st["hair"])           # patchy hair
        if st.get("cap"):
            r.poly_blob(hx - 0.8, 0, hz + 3.6, 6.6, 6.6, OUT)
            r.poly_blob(hx - 0.8, 0, hz + 3.6, 5.9, 5.9, st["cap"])
            r.capsule(r.p(hx + 3.0, -3.0, hz + 4.0), r.p(hx + 3.0, 3.0, hz + 4.0), 1.2, C(240, 240, 236), ow=0.4)
        for k, (ox, oy) in enumerate(st.get("shrooms", [])):
            r.blob(hx + ox, oy, hz + 6.6, 2.4, 2.0, st["accent"], ow=0.7)
            r.blob(hx + ox + 0.4, oy - 0.5, hz + 7.4, 0.7, 0.6, C(255, 255, 230), ow=0)
        if facing_viewer:
            for sd in (-1, 1):
                r.blob(hx + 4.6, sd * 2.4, hz + 1.8, 1.4, 1.3, C(20, 24, 20), ow=0)
                r.blob(hx + 4.9, sd * 2.4, hz + 1.9, 0.7, 0.7, st["glow"] or C(220, 255, 140), ow=0)
            r.blob(hx + 5.6, 0, hz - 1.4, 1.2, 2.6, C(40, 26, 24), ow=0)          # slack jaw
    elif kind == "pith":              # safari pith helmet
        r.poly_blob(hx + 0.6, 0, hz + 0.6, 10.4, 9.6, OUT)
        r.poly_blob(hx + 0.6, 0, hz + 0.6, 9.4, 8.6, lerp(st["helm_lo"], C(0, 0, 0), 0.1))
        dome(6.4, st["helm_lo"], st["helm_hi"], z=hz + 1.4)
        r.poly_blob(hx, 0, hz + 2.4, 6.6, 6.6, st["band"])
        r.poly_blob(hx, 0, hz + 3.0, 6.0, 6.0, st["helm_hi"])
        if facing_viewer:
            r.blob(hx + 5.4, 0, hz - 0.2, 1.9, 4.2, st["skin"], ow=0.6)
            r.blob(hx + 6.4, 0, hz - 1.6, 1.0, 2.6, st["hair"], ow=0)              # moustache
    elif kind == "beast":             # panther-like jungle stalker
        for sd in (-1, 1):
            r.capsule(r.p(hx - 1.4, sd * 4.4, hz + 5.0), r.p(hx - 2.0, sd * 6.4, hz + 8.0), 3.6, st["helm_lo"])
            r.blob(hx - 1.9, sd * 6.0, hz + 7.4, 1.1, 1.1, st["accent"], ow=0)
        dome(7.0, st["helm_lo"], st["helm_hi"])
        r.blob(hx + 6.2, 0, hz + 0.2, 3.6, 3.0, st["helm_hi"], ow=0.9)              # muzzle
        for k in range(3):
            r.blob(hx - 3.0 + k * 2.6, (k - 1) * 3.0, hz + 6.4, 0.9, 0.9, lerp(st["helm_lo"], C(0, 0, 0), 0.5), ow=0)
        if facing_viewer:
            r.blob(hx + 8.8, 0, hz + 1.2, 1.1, 1.0, C(24, 18, 18), ow=0)
            for sd in (-1, 1):
                r.blob(hx + 4.2, sd * 3.0, hz + 2.8, 1.3, 1.0, st["glow"] or C(255, 220, 60), ow=0.5)
    elif kind == "golem":             # stone block head, glowing eye slit, optional moss / lava cracks
        r.poly(
            [r.p(hx + x, y, hz + z) for x, y, z in ((-6.5, -6.8, -1), (6.5, -6.8, -1), (7.2, -6.2, 7.5), (-6.0, -6.2, 8.5))],
            st["helm_lo"], ow=1.1)
        r.poly(
            [r.p(hx + x, y, hz + z) for x, y, z in ((-6.5, 6.8, -1), (6.5, 6.8, -1), (7.2, 6.2, 7.5), (-6.0, 6.2, 8.5))],
            st["helm_lo"], ow=1.1)
        dome(7.4, st["helm_lo"], st["helm_hi"])
        r.capsule(r.p(hx - 2.0, -4.0, hz + 6.4), r.p(hx + 1.0, 1.0, hz + 7.2), 0.8, lerp(st["helm_lo"], C(0, 0, 0), 0.45), ow=0)
        if st.get("moss"):
            for (ox, oy) in ((-2.5, 3.0), (1.5, -3.5), (-4.0, -1.0)):
                r.blob(hx + ox, oy, hz + 7.0, 2.2, 1.8, st["moss"], ow=0)
        if st.get("cracks"):
            r.capsule(r.p(hx - 4.0, 2.0, hz + 6.2), r.p(hx + 2.0, 4.6, hz + 5.2), 0.9, st["cracks"], ow=0)
            r.capsule(r.p(hx + 1.0, -2.0, hz + 7.0), r.p(hx - 3.0, -5.0, hz + 5.6), 0.9, st["cracks"], ow=0)
        if facing_viewer:
            r.capsule(r.p(hx + 6.2, -3.4, hz + 2.4), r.p(hx + 6.2, 3.4, hz + 2.4), 1.6, C(16, 18, 20), ow=0)
            r.capsule(r.p(hx + 6.5, -2.8, hz + 2.5), r.p(hx + 6.5, 2.8, hz + 2.5), 0.9, st["glow"] or C(120, 255, 230), ow=0)
    elif kind == "diver":             # brass deep-sea helmet with a porthole
        dome(8.6, st["helm_lo"], st["helm_hi"])
        for sd in (-1, 1):
            r.blob(hx - 1.0, sd * 8.0, hz + 1.0, 1.8, 1.8, st["helm_lo"], ow=0.7)        # side ports
        if facing_viewer:
            r.blob(hx + 5.6, 0, hz + 1.8, 4.2, 4.2, st["helm_lo"], ow=0.9)
            r.blob(hx + 6.2, 0, hz + 1.9, 3.0, 3.0, st["visor"], ow=0.5)
            r.blob(hx + 6.8, -1.2, hz + 3.0, 0.9, 0.9, C(240, 255, 255), ow=0)
            for k in range(4):
                a = k * math.pi / 2 + 0.6
                r.blob(hx + 6.0, math.cos(a) * 3.8, hz + 1.9 + math.sin(a) * 3.8, 0.6, 0.6, st["accent"], ow=0)
    elif kind == "tricorn":           # pirate tricorn hat
        dome(6.6, lerp(st["skin"], C(0, 0, 0), 0.2), st["skin"])
        r.poly_blob(hx, 0, hz + 3.4, 10.0, 10.0, OUT)
        for k in range(3):
            a = k * 2 * math.pi / 3
            r.poly_blob(hx + math.cos(a) * 3.0, math.sin(a) * 3.0, hz + 3.6, 6.6, 6.6, st["helm_lo"])
        dome(5.6, st["helm_lo"], st["helm_hi"], z=hz + 4.2)
        r.capsule(r.p(hx + 3.0, -4.6, hz + 5.0), r.p(hx + 3.0, 4.6, hz + 5.0), 1.0, st["accent"], ow=0)
        if st.get("feather"):
            r.capsule(r.p(hx - 2.0, 3.0, hz + 7.0), r.p(hx - 9.0, 6.5, hz + 10.5), 2.2, st["feather"])
        if facing_viewer:
            r.blob(hx + 5.0, 0, hz + 0.4, 1.8, 4.0, st["skin"], ow=0.6)
            r.blob(hx + 5.8, 1.8, hz + 1.4, 1.0, 1.0, C(20, 16, 14), ow=0)            # eye patch
            r.capsule(r.p(hx + 5.6, -3.6, hz + 3.0), r.p(hx + 5.6, 3.6, hz + 1.0), 0.5, C(20, 16, 14), ow=0)
    elif kind == "sailor":            # knit cap + beard
        dome(6.8, lerp(st["skin"], C(0, 0, 0), 0.2), st["skin"])
        r.poly_blob(hx - 0.6, 0, hz + 3.2, 7.0, 7.0, OUT)
        r.poly_blob(hx - 0.6, 0, hz + 3.2, 6.3, 6.3, st["helm_lo"])
        r.poly_blob(hx - 1.0, 0, hz + 4.6, 5.0, 5.0, st["helm_hi"])
        if facing_viewer:
            r.blob(hx + 5.2, 0, hz - 1.2, 2.6, 4.4, st["hair"], ow=0.6)              # beard
            for sd in (-1, 1):
                r.blob(hx + 5.4, sd * 2.0, hz + 1.8, 0.7, 0.7, C(20, 20, 24), ow=0)
    elif kind == "cowl":              # deep cultist hood, ember eyes
        dome(8.0, st["helm_lo"], st["helm_hi"])
        r.blob(hx - 6.6, 0, hz + 3.0, 2.8, 3.0, st["helm_hi"], ow=0.8)
        if facing_viewer:
            r.blob(hx + 5.0, 0, hz + 1.4, 3.0, 5.2, C(10, 8, 10), ow=0.5)
            for sd in (-1, 1):
                r.blob(hx + 6.0, sd * 1.9, hz + 2.2, 0.9, 0.8, st["glow"] or C(255, 120, 40), ow=0)
    elif kind == "dragoon":           # knight helm with a dragon crest
        for sd in (-1, 1):
            r.capsule(r.p(hx - 2.0, sd * 5.4, hz + 4.0), r.p(hx - 9.0, sd * 8.0, hz + 6.0), 2.4, st["accent"])
        dome(7.6, st["helm_lo"], st["helm_hi"])
        for k in range(4):
            r.capsule(r.p(hx + 3.0 - k * 3.2, 0, hz + 7.4 - k * 0.5), r.p(hx + 2.0 - k * 3.2, 0, hz + 10.6 - k * 0.8), 1.8, st["band"])
        if facing_viewer:
            r.capsule(r.p(hx + 5.6, -3.6, hz + 2.0), r.p(hx + 5.6, 3.6, hz + 2.0), 1.4, C(14, 10, 10), ow=0)
            r.capsule(r.p(hx + 5.9, -3.0, hz + 2.1), r.p(hx + 5.9, 3.0, hz + 2.1), 0.7, st["glow"] or C(255, 150, 60), ow=0)


def render_character(theta, st, pose):
    r = Renderer(theta)
    weapon = pose.get("weapon", "blade")
    ph = pose.get("phase", 0.0)
    stride = pose.get("stride", 0.0)
    bob = pose.get("bob", 0.0)
    lean = pose.get("lean", 0.0) + st["hunch"]
    fall = pose.get("fall", 0.0)
    back = pose.get("back", 0.0)
    bulk = st["bulk"]
    facing_viewer = r.s > -0.3

    r.blob(0, 0, 0, (12 + fall * 4) * bulk, 11 * bulk, (0, 0, 0, 70), ow=0)

    # legs
    hip_z = 9.0 - 6.0 * fall
    hip_x = lean * 0.4 - back * 0.5
    for side, col in ((-1, st["pants_far"]), (1, st["pants"])):
        sgn = 1 if side == -1 else -1
        fx = sgn * math.sin(ph) * stride - back * 0.8
        lift = max(0.0, sgn * math.cos(ph)) * 3.0 if stride > 0 else 0.0
        hip = r.p(hip_x, side * 4.0 * bulk, hip_z)
        foot = r.p(fx, side * 4.2 * bulk, lift)
        toe = r.p(fx + 3.4, side * 4.2 * bulk, lift)
        dep = r.depth(fx, side * 4.2 * bulk)

        def draw_leg(hip=hip, foot=foot, toe=toe, col=col):
            r.capsule(hip, foot, 4.4 * bulk, col)
            r.capsule(foot, toe, 4.6 * bulk, st["boot"])
        r.add(dep, draw_leg)

    tx = lean * 0.6 - back * 0.5
    z0 = 10.0 + bob - 7.0 * fall
    ta = (6.3 + 3.7 * fall) * bulk
    tb = (10.3 - 3.2 * fall) * bulk

    # cape (behind the body, trailing backwards)
    if st["cape"] is not None:
        sway = math.sin(ph) * stride * 0.25

        def draw_cape():
            pts = [r.p(tx - 1.0, -tb * 0.95, z0 + 9), r.p(tx - 1.0, tb * 0.95, z0 + 9),
                   r.p(tx - 12.5 - back - sway, tb * 0.8, z0 + 1.5 - 4 * fall),
                   r.p(tx - 13.5 - back - sway, 0, z0 + 0.5 - 4 * fall),
                   r.p(tx - 12.5 - back + sway, -tb * 0.8, z0 + 1.5 - 4 * fall)]
            r.poly(pts, st["cape"], ow=1.0)
        r.add(r.depth(tx - 7.0, 0) - 0.1, draw_cape)

    # backpack
    if st["pack"] is not None:
        def draw_pack():
            r.blob(tx - 6.4 * bulk, 0, z0 + 5, 3.4 * bulk, 5.2 * bulk, st["pack"])
        r.add(r.depth(tx - 6.4, 0) - 0.05, draw_pack)

    def draw_torso():
        for k in range(10):
            r.poly_blob(tx, 0, z0 + k, ta + 1.2, tb + 1.2, OUT)
        for k in range(10):
            r.poly_blob(tx, 0, z0 + k, ta, tb, lerp(st["vest_lo"], st["vest_hi"], k / 9.0))
        for sd in (-1, 1):
            r.blob(tx, sd * tb * 0.86, z0 + 9, 3.4 * bulk, 3.2 * bulk, st["pad"], ow=0.9)
    r.add(r.depth(tx, 0), draw_torso)

    hx = lean + 0.6 - back * 1.6
    hz = 23.0 + bob - 17.0 * fall
    r.add(r.depth(hx, 0) + 0.5, lambda: draw_head(r, st, hx, hz, facing_viewer))

    # arms + weapon
    sh_z = z0 + 8
    sy = 9.4 * bulk
    shoulders = {-1: r.p(tx, -sy, sh_z), 1: r.p(tx, sy, sh_z)}

    def arm(side, hand_local, col):
        hx_, hy_, hz_ = hand_local
        hand = r.p(hx_, hy_, hz_)
        sh = shoulders[side]

        def draw():
            r.capsule(sh, hand, 4.2 * bulk, col)
            r.capsule(hand, hand, 4.4 * bulk, st["glove"], ow=0.8)
        r.add((r.depth(tx, side * sy) + r.depth(hx_, hy_)) / 2.0, draw)

    sw = math.sin(ph) * stride * 0.45
    recoil = pose.get("recoil", 0.0)
    L = st["blade_len"]

    if weapon == "blade":
        sa = pose.get("slash")
        if sa is not None:
            rh = (8.5, 3.0, 14.5)
            lh = (5.0, -7.0, 12.5)
            ang = math.radians(sa)
            reach = L + 2
        else:
            rh = (7.5 + sw, 9.0 * bulk, 13.0 + bob * 0.3)
            lh = (3.0 - sw, -9.8 * bulk, 12.0)
            ang = math.radians(18)
            reach = L
        base = (rh[0], rh[1])
        tip = (base[0] + reach * math.cos(ang), base[1] + reach * math.sin(ang))
        gl = (base[0] + 4.2 * math.cos(ang) - 3 * math.sin(ang), base[1] + 4.2 * math.sin(ang) + 3 * math.cos(ang))
        gr = (base[0] + 4.2 * math.cos(ang) + 3 * math.sin(ang), base[1] + 4.2 * math.sin(ang) - 3 * math.cos(ang))
        if fall > 0:
            rh = (8.0 - back, 11.0 + fall * 3, 8.0 - 6 * fall)
            lh = (4.0 - back, -11.0 - fall * 3, 8.0 - 6 * fall)
        arm(-1, lh, st["arm_far"])
        arm(1, rh, st["arm"])
        bz = rh[2] + 0.5
        if fall < 0.5:
            def draw_blade(base=base, tip=tip, gl=gl, gr=gr, bz=bz):
                r.capsule(r.p(base[0], base[1], bz), r.p(tip[0], tip[1], bz), st["blade_w"], st["steel"], ow=0.9)
                r.capsule(r.p(gl[0], gl[1], bz), r.p(gr[0], gr[1], bz), 1.6, st["hilt"], ow=0.8)
            r.add(r.depth((base[0] + tip[0]) / 2, (base[1] + tip[1]) / 2) + 0.2, draw_blade)
        else:
            def draw_dropped():
                r.capsule(r.p(15, 10, 1), r.p(15 + L * 0.6, 16, 1), st["blade_w"], st["steel"], ow=0.9)
            r.add(r.depth(20, 13), draw_dropped)
    elif weapon == "throw":
        # grenade throw: the throwing hand winds up over the shoulder and releases forward
        th = pose.get("throw")
        if th is None:
            rh = (7.0 + sw, 7.5 * bulk, 15.0 + bob * 0.3)      # grenade held at the chest
            lh = (6.0 - sw, -8.0 * bulk, 13.0)
        else:
            rh = [(-5.0, 9.5 * bulk, 24.0), (4.0, 7.0 * bulk, 27.0), (15.0, 3.0, 17.0)][th]
            lh = [(11.0, -6.0, 16.0), (9.0, -7.0, 15.0), (2.0, -9.0 * bulk, 12.0)][th]
        if fall > 0:
            rh = (8.0 - back, 11.0 + fall * 3, 8.0 - 6 * fall)
            lh = (4.0 - back, -11.0 - fall * 3, 8.0 - 6 * fall)
        arm(-1, lh, st["arm_far"])
        arm(1, rh, st["arm"])
        if fall < 0.5 and (th is None or th < 2):
            def draw_nade(rh=rh):
                q = r.p(rh[0] + 1.2, rh[1], rh[2] + 1.6)
                rr = 2.3 * S
                r.d.ellipse([q[0] - rr - S, q[1] - rr - S, q[0] + rr + S, q[1] + rr + S], fill=OUT)
                r.d.ellipse([q[0] - rr, q[1] - rr, q[0] + rr, q[1] + rr], fill=C(86, 104, 70))
                r.d.ellipse([q[0] - rr * 0.4 - rr * 0.3, q[1] - rr * 0.7, q[0] + rr * 0.1, q[1] - rr * 0.1], fill=C(150, 170, 120))
                r.d.line([q[0], q[1] - rr, q[0] + rr * 0.9, q[1] - rr * 1.6], fill=C(200, 190, 150), width=max(1, int(0.7 * S)))
            r.add(r.depth(rh[0], rh[1]) + 0.3, draw_nade)
    elif weapon == "dance":
        # emote dances (Step 30): free hand positions, no weapon drawn
        rh = pose.get("rh", (7.0, 9.0 * bulk, 12.0))
        lh = pose.get("lh", (3.0, -9.8 * bulk, 12.0))
        arm(-1, lh, st["arm_far"])
        arm(1, rh, st["arm"])
    else:
        rl = pose.get("reload")
        if rl is not None:
            t = rl / 2.0
            rh = (9.0, 5.5, 11.0)
            lh = (13.0 - 5.0 * t, -3.0 + 8.0 * t, 11.5 - 1.0 * t)
            g0, g1, gz = (5.5, 5.0), (5.5 + st["gun_len"] - 4, 7.5), 11.5
        else:
            rh = (12.0 + recoil, 3.0, 15.0)
            lh = (14.0 + recoil, -1.4, 15.0)
            g0, g1, gz = (8.0 + recoil, 1.4), (8.0 + st["gun_len"] + recoil, 1.4), 15.5
        if fall > 0:
            rh = (8.0 - back, 11.0 + fall * 3, 8.0 - 6 * fall)
            lh = (4.0 - back, -11.0 - fall * 3, 8.0 - 6 * fall)
        arm(-1, lh, st["arm_far"])
        arm(1, rh, st["arm"])
        if fall < 0.5:
            def draw_gun():
                r.capsule(r.p(g0[0], g0[1], gz), r.p(g1[0], g1[1], gz), st["gun_w"], st["gun"])
                r.capsule(r.p(g0[0] + 1, g0[1], gz + 0.8), r.p(g1[0] - 2, g1[1], gz + 0.8), 1.0, st["gun_hi"], ow=0)
                if pose.get("flash"):
                    fp = r.p(g1[0] + 2.5, g1[1], gz)
                    for rad, col in ((5.2, st["flash"][0]), (3.2, st["flash"][1])):
                        rr = rad * S
                        r.d.ellipse([fp[0] - rr, fp[1] - rr, fp[0] + rr, fp[1] + rr], fill=col)
            r.add(r.depth((g0[0] + g1[0]) / 2, (g0[1] + g1[1]) / 2) + 0.2, draw_gun)
        else:
            def draw_dropped_gun():
                r.capsule(r.p(15, 10, 1), r.p(23, 14, 1), st["gun_w"], st["gun"])
            r.add(r.depth(19, 12), draw_dropped_gun)
        if rl is not None and rl == 2:
            def draw_mag():
                r.capsule(r.p(7, 9.5, 0.6), r.p(9, 9.5, 0.6), 2.2, st["gun_hi"], ow=0.8)
            r.add(r.depth(8, 9.5), draw_mag)

    img = r.flush()
    t = pose.get("tint", 0.0)
    if t > 0:
        px = img.load()
        for yy in range(F):
            for xx in range(F):
                R, G, B, A = px[xx, yy]
                if A > 0:
                    px[xx, yy] = (int(R + (255 - R) * t), int(G * (1 - t) + 40 * t), int(B * (1 - t) + 40 * t), A)
    return img


# ----------------------------------------------------------------------
# animations (frame counts are shared by every character)
# ----------------------------------------------------------------------
def poses(anim, weapon):
    base = {"weapon": weapon}
    out = []
    if anim == "idle":
        for f in range(2):
            out.append(dict(base, bob=math.sin(f * math.pi) * 0.7))
    elif anim == "walk":
        for f in range(6):
            ph = f / 6.0 * 2 * math.pi
            out.append(dict(base, phase=ph, stride=6.0, bob=abs(math.sin(ph)) * 1.2))
    elif anim == "sprint":
        for f in range(6):
            ph = f / 6.0 * 2 * math.pi
            out.append(dict(base, phase=ph, stride=9.5, bob=abs(math.sin(ph)) * 2.2, lean=3.2))
    elif anim == "slash":
        for a, l in ((78, 0.0), (0, 2.0), (-72, 3.0)):
            out.append(dict(base, slash=a, lean=l))
    elif anim == "shoot":
        out.append(dict(base, recoil=-2.5, flash=True))
        out.append(dict(base, recoil=-0.8))
    elif anim == "reload":
        for f in range(3):
            out.append(dict(base, reload=f, bob=0.4 * f))
    elif anim == "throw":
        for f, l in ((0, -1.5), (1, 0.5), (2, 2.5)):
            out.append(dict(base, throw=f, lean=l))
    elif anim == "hurt":
        out.append(dict(base, back=3.2, lean=-2.0, bob=-1.0, tint=0.45))
    elif anim == "death":
        for f in (0.15, 0.4, 0.65, 0.85, 1.0):
            out.append(dict(base, fall=f, back=f * 8.0))
    return out


PLAYER_SHEETS = {
    "blade": ["idle", "walk", "sprint", "slash", "hurt", "death"],
    "gun": ["idle", "walk", "sprint", "shoot", "reload", "hurt", "death"],
    "throw": ["idle", "walk", "sprint", "throw"],      # gadget slot (grenades); hurt/death reuse the gun sheets
}
ENEMY_SHEETS = {
    "grunt": {"blade": ["idle", "walk", "slash", "death"]},
    "spitter": {"gun": ["idle", "walk", "shoot", "death"]},
    "rook": {"blade": ["idle", "walk", "slash", "sprint", "death"]},
    "crawler": {"blade": ["idle", "walk", "slash", "sprint", "death"]},
    "bloater": {"blade": ["idle", "walk", "slash", "death"]},
    "mender": {"gun": ["idle", "walk", "shoot", "death"]},
    "warden": {"blade": ["idle", "walk", "slash", "sprint", "death"]},
    "imp": {"gun": ["idle", "walk", "shoot", "death"]},
    "brute": {"blade": ["idle", "walk", "slash", "death"]},
    "drake": {"gun": ["idle", "walk", "shoot", "sprint", "death"]},
    "archer": {"gun": ["idle", "walk", "shoot", "death"]},
    "guard": {"blade": ["idle", "walk", "slash", "death"]},
    "regent": {"blade": ["idle", "walk", "slash", "sprint", "death"]},
    "stalker": {"blade": ["idle", "walk", "slash", "sprint", "death"]},
    "zombie": {"blade": ["idle", "walk", "slash", "death"]},
    "hunter": {"gun": ["idle", "walk", "shoot", "death"]},
    "mossgolem": {"blade": ["idle", "walk", "slash", "death"]},
    "golem": {"blade": ["idle", "walk", "slash", "sprint", "death"]},
    "sailor": {"blade": ["idle", "walk", "slash", "death"]},
    "harpooner": {"gun": ["idle", "walk", "shoot", "death"]},
    "diver": {"blade": ["idle", "walk", "slash", "death"]},
    "cultist": {"gun": ["idle", "walk", "shoot", "death"]},
    "sentinel": {"blade": ["idle", "walk", "slash", "death"]},
}


def build_sheet(style, anim, weapon):
    st = dict(DEFAULT)
    st.update(style)
    frames = poses(anim, weapon)
    sheet = Image.new("RGBA", (F * len(frames), F * 8), (0, 0, 0, 0))
    for row, deg in enumerate(DIR_DEGREES):
        for col, pose in enumerate(frames):
            sheet.paste(render_character(deg, st, pose), (col * F, row * F))
    return sheet


# ----------------------------------------------------------------------
# icons / pickups / projectiles
# ----------------------------------------------------------------------
def make_icons(out_dir):
    k = 4

    def new(size):
        im = Image.new("RGBA", (size * k, size * k), (0, 0, 0, 0))
        return im, ImageDraw.Draw(im)

    def cap(d, p0, p1, w, col, ow=2.0):
        for width, c in ((w + 2 * ow, OUT), (w, col)):
            d.line([p0, p1], fill=c, width=int(width * k))
            rr = width * k / 2
            for q in (p0, p1):
                d.ellipse([q[0] - rr, q[1] - rr, q[0] + rr, q[1] + rr], fill=c)

    steel, hilt = DEFAULT["steel"], DEFAULT["hilt"]
    im, d = new(64)
    cap(d, (18 * k, 46 * k), (52 * k, 12 * k), 6, steel)
    cap(d, (26 * k, 54 * k), (36 * k, 44 * k), 3.5, hilt)
    cap(d, (15 * k, 38 * k), (27 * k, 50 * k), 4, hilt)
    im.resize((64, 64), Image.LANCZOS).save(os.path.join(out_dir, "icon_blade.png"))

    im, d = new(64)
    cap(d, (12 * k, 26 * k), (52 * k, 26 * k), 11, DEFAULT["gun"])
    cap(d, (20 * k, 26 * k), (46 * k, 24 * k), 3, DEFAULT["gun_hi"], ow=0)
    cap(d, (22 * k, 34 * k), (18 * k, 52 * k), 9, C(110, 80, 48))
    cap(d, (30 * k, 36 * k), (35 * k, 40 * k), 2.5, DEFAULT["gun_hi"], ow=1.2)
    im.resize((64, 64), Image.LANCZOS).save(os.path.join(out_dir, "icon_pistol.png"))

    im = Image.new("RGBA", (16 * 8, 6 * 8), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([4, 4, 16 * 8 - 4, 6 * 8 - 4], radius=18, fill=C(255, 170, 40))
    d.rounded_rectangle([20, 12, 16 * 8 - 10, 6 * 8 - 14], radius=10, fill=C(255, 240, 180))
    im.resize((16, 6), Image.LANCZOS).save(os.path.join(out_dir, "bullet.png"))

    # enemy spit glob
    im, d = new(16)
    d.ellipse([2 * k, 2 * k, 14 * k, 14 * k], fill=OUT)
    d.ellipse([3 * k, 3 * k, 13 * k, 13 * k], fill=C(120, 220, 80))
    d.ellipse([5 * k, 4 * k, 9 * k, 8 * k], fill=C(214, 255, 160))
    im.resize((16, 16), Image.LANCZOS).save(os.path.join(out_dir, "spit.png"))

    # pickups 24x24
    def pickup(name, base, draw_glyph):
        im, d = new(24)
        d.rounded_rectangle([1 * k, 1 * k, 23 * k, 23 * k], radius=5 * k, fill=OUT)
        d.rounded_rectangle([2 * k, 2 * k, 22 * k, 22 * k], radius=4 * k, fill=base)
        draw_glyph(d)
        im.resize((24, 24), Image.LANCZOS).save(os.path.join(out_dir, name))

    def glyph_health(d):
        d.rectangle([10 * k, 5 * k, 14 * k, 19 * k], fill=C(255, 255, 255))
        d.rectangle([5 * k, 10 * k, 19 * k, 14 * k], fill=C(255, 255, 255))

    def glyph_ammo(d):
        for i in range(3):
            x = (7 + i * 4.5) * k
            d.rounded_rectangle([x, 6 * k, x + 3 * k, 18 * k], radius=1.4 * k, fill=C(255, 226, 150))
            d.rectangle([x, 14 * k, x + 3 * k, 18 * k], fill=C(190, 120, 40))

    def glyph_armor(d):
        d.polygon([(12 * k, 4.5 * k), (19 * k, 7.5 * k), (18 * k, 14 * k), (12 * k, 19.5 * k),
                   (6 * k, 14 * k), (5 * k, 7.5 * k)], fill=C(230, 244, 255))
        d.polygon([(12 * k, 7 * k), (16.5 * k, 9 * k), (15.8 * k, 13.2 * k), (12 * k, 16.5 * k)], fill=C(120, 190, 240))

    pickup("pickup_health.png", C(200, 60, 64), glyph_health)
    pickup("pickup_ammo.png", C(224, 140, 50), glyph_ammo)
    pickup("pickup_armor.png", C(70, 140, 210), glyph_armor)
    return ["icon_blade.png", "icon_pistol.png", "bullet.png", "spit.png",
            "pickup_health.png", "pickup_ammo.png", "pickup_armor.png"]


def contact_sheet(items, path, tile_pick):
    """items: list of (label_unused, sheet_path); shows frame 0 of every direction."""
    rows = len(items)
    prev = Image.new("RGBA", (F * 8 + 8, F * rows + 8), (30, 34, 40, 255))
    for ri, sp in enumerate(items):
        sheet = Image.open(sp)
        for dd in range(8):
            tile = sheet.crop((tile_pick * F, dd * F, tile_pick * F + F, dd * F + F))
            prev.alpha_composite(tile, (dd * F + 4, ri * F + 4))
    prev.resize((prev.width * 2, prev.height * 2), Image.NEAREST).save(path)


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    sprites = os.path.join(root, "assets", "sprites")
    os.makedirs(sprites, exist_ok=True)
    count = 0

    player_idle = []
    for cid, style in PLAYERS.items():
        d = os.path.join(sprites, "players", cid)
        os.makedirs(d, exist_ok=True)
        for weapon, anims in PLAYER_SHEETS.items():
            for anim in anims:
                build_sheet(style, anim, weapon).save(os.path.join(d, "%s_%s.png" % (weapon, anim)))
                count += 1
        player_idle.append(os.path.join(d, "blade_idle.png"))
    contact_sheet(player_idle, os.path.join(root, "tools", "_players_preview.png"), 0)

    enemy_idle = []
    for eid, style in ENEMIES.items():
        d = os.path.join(sprites, "enemies", eid)
        os.makedirs(d, exist_ok=True)
        for weapon, anims in ENEMY_SHEETS[eid].items():
            for anim in anims:
                build_sheet(style, anim, weapon).save(os.path.join(d, "%s_%s.png" % (weapon, anim)))
                count += 1
        w = list(ENEMY_SHEETS[eid].keys())[0]
        enemy_idle.append(os.path.join(d, "%s_idle.png" % w))
    contact_sheet(enemy_idle, os.path.join(root, "tools", "_enemies_preview.png"), 0)

    count += len(make_icons(sprites))
    print("wrote %d PNG files" % count)


if __name__ == "__main__":
    main()
