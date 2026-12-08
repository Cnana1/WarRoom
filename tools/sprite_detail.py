#!/usr/bin/env python3
"""
War Room - Step 29 detail style for the procedural characters (approved art example).
Import AFTER make_sprites and after any flush override, then call wrap_flush():
  * 3-tone shading on every limb / blob (shadow, mid, highlight)
  * fighters: belt with buckle, pouches, bandolier, knee pads, shoulder rivets
  * warm rim light on the finished frame
"""
import sys, math, inspect
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import make_sprites as MS

def shade(c, k):   # k<0 darker, k>0 lighter
    if k < 0: return tuple(int(v*(1+k)) for v in c[:3]) + (c[3],)
    return tuple(int(v+(255-v)*k) for v in c[:3]) + (c[3],)

DETAIL = {"on": True}
_cap, _blob = MS.Renderer.capsule, MS.Renderer.blob
def capsule(self, p0, p1, w, fill, ow=1.1):
    if not DETAIL["on"] or fill[3] < 255 or w < 1.5:
        return _cap(self, p0, p1, w, fill, ow)
    _cap(self, p0, p1, w, shade(fill, -0.32), ow)                  # shadow tone
    o = -w * 0.14 * MS.S
    _cap(self, (p0[0]+o, p0[1]+o), (p1[0]+o, p1[1]+o), w*0.72, fill, 0)          # mid tone
    o2 = -w * 0.26 * MS.S
    _cap(self, (p0[0]+o2, p0[1]+o2), (p1[0]+o2, p1[1]+o2), w*0.26, shade(fill, 0.22), 0)  # highlight
def blob(self, x, y, z, a, b, fill, ow=1.1):
    if not DETAIL["on"] or fill[3] < 255 or a < 1.2:
        return _blob(self, x, y, z, a, b, fill, ow)
    _blob(self, x, y, z, a, b, shade(fill, -0.3), ow)
    self.poly_blob(x-a*0.12, y-b*0.1, z+0.35, a*0.8, b*0.8, fill)
    self.poly_blob(x-a*0.3, y-b*0.3, z+0.7, a*0.32, b*0.3, shade(fill, 0.4))
MS.Renderer.capsule, MS.Renderer.blob = capsule, blob

# extra gear: belt, pouches, bandolier, knee pads, rivets, helmet strap
src = inspect.getsource(MS.render_character)
src = src.replace("""    r.add(r.depth(tx, 0), draw_torso)""", """    r.add(r.depth(tx, 0), draw_torso)
    if DETAIL["on"] and st.get("_gear"):
        def draw_gear():
            cd = r.depth(tx, 0)
            pts = []
            for i in range(41):
                u = 2 * math.pi * i / 40
                pts.append((tx + (ta + 0.5) * math.cos(u), (tb + 0.5) * math.sin(u)))
            for i in range(40):
                (x0, y0), (x1, y1) = pts[i], pts[i + 1]
                if r.depth((x0 + x1) / 2, (y0 + y1) / 2) > cd + 0.5:
                    r.capsule(r.p(x0, y0, z0 + 2.0), r.p(x1, y1, z0 + 2.0), 2.2, MS.C(82, 60, 38), ow=0.5)
            for k, u in enumerate((0.0, 0.9, -0.9, 1.6, -1.6)):
                px_, py_ = tx + (ta + 0.9) * math.cos(u), (tb + 0.9) * math.sin(u)
                if r.depth(px_, py_) > cd + 1.0:
                    if k == 0: r.blob(px_, py_, z0 + 2.2, 0.9, 1.3, MS.C(220, 192, 100), ow=0.5)
                    else: r.blob(px_, py_, z0 + 2.6, 1.5, 1.3, MS.C(104, 80, 50), ow=0.5)
            if facing_viewer:
                a0, a1 = (tx + ta * 0.8, -tb * 0.7, z0 + 8.6), (tx + ta * 0.95, tb * 0.55, z0 + 2.6)
                r.capsule(r.p(*a0), r.p(*a1), 1.4, MS.C(96, 72, 44), ow=0.5)
                for k in range(4):
                    u = (k + 0.5) / 4.0
                    r.blob(a0[0] + (a1[0]-a0[0])*u, a0[1] + (a1[1]-a0[1])*u, a0[2] + (a1[2]-a0[2])*u + 0.5, 0.5, 0.65, MS.C(226, 200, 112), ow=0.3)
            for sd in (-1, 1):
                for q in (-0.6, 0.6):
                    r.blob(tx + q * 1.6, sd * tb * 0.86, z0 + 11.2, 0.42, 0.42, MS.C(222, 228, 234), ow=0)
        r.add(r.depth(tx, 0) + 0.01, draw_gear)""")
src = src.replace("""            r.capsule(foot, toe, 4.6 * bulk, st["boot"])""", """            r.capsule(foot, toe, 4.6 * bulk, st["boot"])
            if DETAIL["on"] and st.get("_gear"):
                kx = ((hip[0] + foot[0]) / 2, (hip[1] + foot[1]) / 2 - 0.6 * MS.S)
                r.capsule(kx, kx, 3.0 * bulk, MS.C(70, 76, 72), ow=0.6)
""")
MS.DETAIL = DETAIL; MS.shade = shade; MS.MS = MS
_orig = MS.render_character
exec(src, MS.__dict__)
render_detailed = MS.render_character   # stays installed: importing this module turns detail on

# fighters get the belt / bandolier / pouches / knee pads; enemies keep their own silhouettes
for _cid in MS.PLAYERS:
    MS.PLAYERS[_cid]["_gear"] = True

# rim light on every finished frame
_flush0 = MS.Renderer.flush
def _install_rim(flush):
    def f(self):
        return rim(flush(self))
    return f
def wrap_flush():
    MS.Renderer.flush = _install_rim(MS.Renderer.flush)

def rim(img, col=(255, 236, 190)):
    a = img.split()[3]
    k = max(3, int(img.width / 192.0 * 7) | 1)   # edge width scales with frame size
    inner = a.filter(ImageFilter.MinFilter(k if k % 2 else k + 1))
    sc = max(1.0, img.width / 192.0)
    shifted = ImageChops.offset(inner, int(round(2 * sc)), int(round(3 * sc)))
    edge = ImageChops.subtract(inner, shifted).point(lambda v: 85 if v > 128 else 0)
    layer = Image.new("RGBA", img.size, col + (0,)); layer.putalpha(edge)
    return Image.alpha_composite(img, layer)

