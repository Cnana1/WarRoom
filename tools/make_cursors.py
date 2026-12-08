#!/usr/bin/env python3
"""War Room - custom mouse cursors (32x32, drawn at 4x then downsampled)."""
import os
from PIL import Image, ImageDraw, ImageFilter
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.join(ROOT, "assets", "sprites", "ui")
S = 4

def canvas():
    im = Image.new("RGBA", (32 * S, 32 * S), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)

def finish(im, name):
    sh = Image.new("RGBA", im.size, (0, 0, 0, 0))
    a = im.split()[3].filter(ImageFilter.GaussianBlur(S * 1.2))
    sh.putalpha(a.point(lambda v: int(v * 0.6)))
    base = Image.new("RGBA", im.size, (0, 0, 0, 0))
    base.alpha_composite(sh, (S, S * 2))
    base.alpha_composite(im)
    base.resize((32, 32), Image.LANCZOS).save(os.path.join(OUT, name))

def P(pts):
    return [(x * S, y * S) for x, y in pts]

# arrow
im, d = canvas()
pts = [(2, 1), (2, 24), (8, 18.5), (12.5, 28), (16.5, 26.2), (12.2, 17), (20, 17)]
d.polygon(P(pts), fill=(16, 16, 20, 255))
inner = [(4, 5.5), (4, 19.5), (8.4, 15.4), (13.4, 25.4), (14.4, 24.9), (9.6, 14.8), (15.5, 14.8)]
d.polygon(P(inner), fill=(242, 201, 76, 255))
d.polygon(P([(4, 5.5), (4, 12), (9, 12.5)]), fill=(255, 236, 160, 255))
finish(im, "cursor_arrow.png")

# hand / pointer
im, d = canvas()
out = [(9, 2), (13, 2), (13, 11), (16, 10), (19, 11), (22, 12), (25, 13), (27, 15), (27, 23), (24, 30), (11, 30), (5, 21), (4, 17), (7, 16), (9, 18)]
d.polygon(P(out), fill=(16, 16, 20, 255))
inn = [(10.5, 3.5), (11.5, 3.5), (11.5, 13), (14, 12), (16.5, 12.6), (19, 13.4), (21.5, 14), (24.5, 15), (25.5, 16.5), (25.5, 22.5), (23, 28.5), (12, 28.5), (6.8, 20.6), (6.2, 18.5), (7.2, 18.2), (10.5, 21.5)]
d.polygon(P(inn), fill=(240, 240, 246, 255))
for x in (15.5, 19, 22.5):
    d.line(P([(x, 15), (x, 20)]), fill=(140, 140, 160, 255), width=S)
d.rectangle(P([(11, 26), (24, 28.5)]), fill=(242, 201, 76, 255))
finish(im, "cursor_hand.png")

# crosshair (game)
im, d = canvas()
c = 16 * S
d.ellipse([c - 10 * S, c - 10 * S, c + 10 * S, c + 10 * S], outline=(16, 16, 20, 255), width=int(3.4 * S))
d.ellipse([c - 10 * S, c - 10 * S, c + 10 * S, c + 10 * S], outline=(255, 255, 255, 255), width=int(1.6 * S))
for dx, dy in ((0, -1), (0, 1), (-1, 0), (1, 0)):
    a = (c + dx * 6 * S, c + dy * 6 * S); b = (c + dx * 14.5 * S, c + dy * 14.5 * S)
    d.line([a, b], fill=(16, 16, 20, 255), width=int(3.6 * S))
    d.line([a, b], fill=(255, 90, 80, 255), width=int(1.8 * S))
d.ellipse([c - 1.6 * S, c - 1.6 * S, c + 1.6 * S, c + 1.6 * S], fill=(255, 90, 80, 255))
finish(im, "cursor_cross.png")
print("cursors written")
