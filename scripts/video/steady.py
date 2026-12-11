#!/usr/bin/env python3
"""Does a pinned element stand still while the page scrolls? (DESIGN_SYSTEM «Закріплене
при прокрутці», W42). Give the frames from frames.swift and a box around the element on
the first frame; prints how far the element sits from its first-frame place on every frame.

  python3 scripts/video/steady.py <frames-dir> <x0> <y0> <x1> <y1> [search=12]

The element is found by matching its rows (the box) a few px up and down in each frame.
Norm: every frame within 1 px. Needs Pillow (pip install pillow).
"""
import glob, sys
from PIL import Image

d, x0, y0, x1, y1 = sys.argv[1], *map(int, sys.argv[2:6])
search = int(sys.argv[6]) if len(sys.argv) > 6 else 12
files = sorted(glob.glob(f"{d}/*.jpg"))
if not files:
    sys.exit("no frames")

def rows(img, top):
    g = img.convert("L")
    return [list(g.crop((x0, y, x1, y + 1)).getdata()) for y in range(top, top + (y1 - y0))]

ref = rows(Image.open(files[0]), y0)
worst = 0
for f in files:
    img = Image.open(f)
    best = min(range(-search, search + 1),
               key=lambda dy: sum(abs(a - b) for r1, r2 in zip(ref, rows(img, y0 + dy)) for a, b in zip(r1, r2)))
    worst = max(worst, abs(best))
    print(f"{f.rsplit('_', 1)[-1][:-4]} s  {best:+d} px")
print(f"largest shift {worst} px —", "ok" if worst <= 1 else "SHAKES")
