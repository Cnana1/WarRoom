#!/usr/bin/env python3
"""War Room - site icon (browser tab, home screen, app manifest).
A gold door arch on a dark tile with a blade through it: the game in one picture.
  python3 tools/make_site_icon.py -> favicon.ico, icons/*.png"""
import os
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
K = 4
N = 512 * K


def emblem(full_bleed=False):
    im = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    pad = 0 if full_bleed else int(N * 0.04)
    rad = 0 if full_bleed else int(N * 0.2)
    # tile: deep navy with a warm glow behind the door
    d.rounded_rectangle([pad, pad, N - pad, N - pad], radius=rad, fill=(14, 16, 24, 255))
    glow = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([N * 0.18, N * 0.14, N * 0.82, N * 0.86], fill=(242, 160, 60, 120))
    im = Image.alpha_composite(im, glow.filter(ImageFilter.GaussianBlur(N * 0.08)))
    d = ImageDraw.Draw(im)
    s = 0.84 if full_bleed else 1.0          # keep the art inside the maskable safe zone
    cx, cy = N / 2, N / 2

    def P(x, y):
        return (cx + (x - 0.5) * N * s, cy + (y - 0.5) * N * s)

    def arch(x0, y0, x1, y1, col):
        w = x1 - x0
        a, b = P(x0, y0), P(x1, y0 + w)
        d.pieslice([a[0], a[1], b[0], b[1]], 180, 360, fill=col)
        c, e = P(x0, y0 + w / 2), P(x1, y1)
        d.rectangle([c[0], c[1], e[0], e[1]], fill=col)
    arch(0.24, 0.16, 0.76, 0.86, (60, 40, 18, 255))       # outline
    arch(0.27, 0.19, 0.73, 0.84, (242, 201, 76, 255))     # gold frame
    arch(0.33, 0.25, 0.67, 0.84, (24, 20, 30, 255))       # dark doorway
    arch(0.36, 0.28, 0.64, 0.84, (70, 42, 26, 255))       # wooden leaf
    for xx in (0.45, 0.55):                                # planks
        a, b = P(xx - 0.004, 0.36), P(xx + 0.004, 0.84)
        d.rectangle([a[0], a[1], b[0], b[1]], fill=(48, 28, 18, 255))
    # blade across the door
    blade = [P(0.30, 0.78), P(0.335, 0.81), P(0.72, 0.30), P(0.74, 0.24), P(0.68, 0.265)]
    d.polygon([(x + K * 6, y + K * 6) for x, y in blade], fill=(0, 0, 0, 120))
    d.polygon(blade, fill=(232, 238, 246, 255))
    d.line([P(0.315, 0.795), P(0.71, 0.27)], fill=(160, 176, 196, 255), width=int(N * 0.008))
    g0, g1 = P(0.28, 0.70), P(0.40, 0.80)                 # guard
    d.line([g0, g1], fill=(242, 201, 76, 255), width=int(N * 0.035))
    h0, h1 = P(0.30, 0.78), P(0.24, 0.86)                 # grip + pommel
    d.line([h0, h1], fill=(110, 70, 40, 255), width=int(N * 0.04))
    p = P(0.235, 0.87)
    r = N * 0.03 * s
    d.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=(242, 201, 76, 255))
    # floor line
    a, b = P(0.18, 0.86), P(0.82, 0.885)
    d.rounded_rectangle([a[0], a[1], b[0], b[1]], radius=int(N * 0.01), fill=(242, 201, 76, 255))
    return im


def size(im, n):
    return im.resize((n, n), Image.LANCZOS)


def main():
    big = emblem()
    out = os.path.join(ROOT, "icons")
    os.makedirs(out, exist_ok=True)
    for n in (16, 32, 48, 180, 192, 512):
        name = "apple-touch-icon.png" if n == 180 else ("favicon-%d.png" % n if n <= 48 else "icon-%d.png" % n)
        im = size(big, n)
        if n == 180:   # iOS ignores transparency: give it a solid background
            bg = Image.new("RGBA", im.size, (14, 16, 24, 255)); bg.alpha_composite(size(emblem(True), 180)); im = bg
        im.save(os.path.join(out, name), optimize=True)
    size(emblem(True), 512).save(os.path.join(out, "icon-maskable-512.png"), optimize=True)
    size(big, 48).save(os.path.join(ROOT, "favicon.ico"), sizes=[(16, 16), (32, 32), (48, 48)])
    print("icons written")


if __name__ == "__main__":
    main()
