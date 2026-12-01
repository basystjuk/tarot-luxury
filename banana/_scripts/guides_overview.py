"""Оглядовий аркуш усіх силуетів для Firefly: firefly/guides-overview.jpg.
Запуск: python3 _scripts/guides_overview.py <banana_dir>"""
import json, os, sys
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
import collages as C  # шрифти бренду, палітра (читає sys.argv[1] як корінь)

root = sys.argv[1]
d = json.load(open(os.path.join(root, "out", "banana-cards.json")))
TYPES, A, ORDER = d["types"], d["archetypes"], d["order"]
W, CW, CH, M, cols = 2000, 316, 240, 22, 6
rows_n = sum((sum(1 for t in TYPES if t["archetype"] == k) + cols - 1) // cols for k in ORDER)
H = 260 + rows_n * (CH + 12) + len(ORDER) * 70 + 40
cv = Image.new("RGB", (W, H), C.CREAM100)
dr = ImageDraw.Draw(cv)
y = C.header(dr, W, "Силуети для Adobe Firefly",
             "Composition reference  ·  наш малюнок за замірами  ·  реалістичні пропорції  ·  ніжка ліворуч")
for k in ORDER:
    ts = [t for t in TYPES if t["archetype"] == k]
    C.draw_text(dr, (M, y + 44), f"{ORDER.index(k):02d}", C.font("jost", 24, 500), C.GOLD500, tracking=4)
    C.draw_text(dr, (M + 56, y + 46), A[k]["uk"], C.font("cormorant", 40, 500), C.WARM900)
    y += 62
    for i, t in enumerate(ts):
        x, yy = M + (i % cols) * (CW + 6), y + (i // cols) * (CH + 12)
        im = Image.open(os.path.join(root, "firefly", "guides", f"{t['code']}.png")).convert("RGB")
        im.thumbnail((CW, CH - 40))
        cv.paste(im, (int(x + (CW - im.width) / 2), yy))
        C.draw_text(dr, (x + 6, yy + CH - 12), f"{t['code']}  {t['name']}", C.font("jost", 20, 500), C.WARM900)
    y += ((len(ts) + cols - 1) // cols) * (CH + 12) + 8
cv = cv.crop((0, 0, W, int(y + 20)))
cv.save(os.path.join(root, "firefly", "guides-overview.jpg"), quality=88)
print("overview", cv.size)
