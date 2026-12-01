"""Фото бананів для сайту: public/banana-tarot/photos/<N>.webp + lib/banana-tarot/photos.json.

По одному файлу на фото-джерело (44 шт.), щільно обрізані, у ЄДИНОМУ масштабі PX_PER_K пікселів на ширину карти «к».
У photos.json — розмір файлу й заміряна довжина банана (lengthK). Сторінка масштабує фото під довжину карти з бази:
  ширина на екрані = (w / PX_PER_K) × (lengthCm / lengthK) / FRAME_CM частки кадру.
Тому правки довжин у base.json не потребують перегенерації фото.
Запуск: python3 _scripts/export_web_photos.py <banana_dir> <repo_root>
"""
import json, os, sys
from PIL import Image

root, repo = sys.argv[1], sys.argv[2]
PX_PER_K = 300
SRC_PX_PER_K = 400  # out/v1-photo — 400 px на «к»
out_dir = os.path.join(repo, "public", "banana-tarot", "photos")
os.makedirs(out_dir, exist_ok=True)
base = json.load(open(os.path.join(repo, "lib", "banana-tarot", "base.json")))
measure = {r["index"]: r for r in json.load(open(os.path.join(root, "out", "measure.json")))}
photos = sorted({c["photo"] for c in base["cards"]})
meta = {}
total = 0
for p in photos:
    im = Image.open(os.path.join(root, "out", "v1-photo", f"{p:02d}.png")).convert("RGBA")
    # обрізати по банану (альфа > 8), лишивши трохи поля під мʼяку тінь
    alpha = im.getchannel("A").point(lambda v: 255 if v > 8 else 0)
    x0, y0, x1, y1 = alpha.getbbox()
    pad = 24
    im = im.crop((max(x0 - pad, 0), max(y0 - pad, 0), min(x1 + pad, im.width), min(y1 + pad, im.height)))
    s = PX_PER_K / SRC_PX_PER_K
    im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
    path = os.path.join(out_dir, f"{p}.webp")
    im.save(path, "WEBP", quality=84, method=6)
    total += os.path.getsize(path)
    meta[str(p)] = {"w": im.width, "h": im.height, "lengthK": round(measure[p]["L"], 3)}
json.dump({"pxPerK": PX_PER_K, "about": "згенеровано banana/_scripts/export_web_photos.py; файли — /banana-tarot/photos/<N>.webp",
           "photos": meta}, open(os.path.join(repo, "lib", "banana-tarot", "photos.json"), "w"), ensure_ascii=False, indent=1)
print(f"photos: {len(photos)}, total {total / 1024:.0f} KB")
