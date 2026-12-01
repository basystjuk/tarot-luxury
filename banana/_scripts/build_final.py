"""Повний набір 78 картинок (оригінальні фото) → out/final/NN.png|webp, NN = індекс карти колоди сайту."""
import json, os, shutil, sys
root = sys.argv[1]
d = json.load(open(os.path.join(root, "out", "banana-cards.json")))
src_dir = os.path.join(root, "out", "v1-photo")
dst = os.path.join(root, "out", "final")
os.makedirs(dst, exist_ok=True)
manifest = []
for c in d["cards"]:
    for ext in ("png", "webp"):
        shutil.copyfile(os.path.join(src_dir, f"{c['image_from']:02d}.{ext}"), os.path.join(dst, f"{c['index']:02d}.{ext}"))
    manifest.append(dict(index=c["index"], name=c["name"], name_uk=c["name_uk"], archetype=c["archetype"], type=c["type"],
                         image=f"{c['index']:02d}.webp", photo_of=c["image_from"], own_photo=c["source"] == "photo"))
json.dump(dict(archetypes=d["archetypes"], order=d["order"], types=d["types"], cards=manifest),
          open(os.path.join(dst, "manifest.json"), "w"), ensure_ascii=False, indent=1)
print("final:", len(manifest), "own photo:", sum(m["own_photo"] for m in manifest))
