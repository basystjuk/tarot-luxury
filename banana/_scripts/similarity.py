"""Попарна схожість форм бананів (єдиний масштаб): IoU масок після найкращого
суміщення центрів, повороту (−36°…36°) і віддзеркалення. Результат: out/similarity.json"""
import json, os, sys, itertools
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
root = sys.argv[1]
M = {r["index"]: r for r in json.load(open(os.path.join(root, "out", "measure.json")))}
S = 100 / 400  # 100 px на ширину карти
C = 520        # спільне полотно
def load(i):
    im = Image.open(os.path.join(root, "out", "v1-photo", f"{i:02d}.png")).getchannel("A")
    im = im.resize((int(im.width * S), int(im.height * S)), Image.LANCZOS)
    a = np.asarray(im) > 128
    lab, n = ndi.label(a)
    if n > 1:
        sz = ndi.sum(a, lab, range(1, n + 1)); a = lab == int(np.argmax(sz)) + 1
    return a
def centered(a):
    cy, cx = ndi.center_of_mass(a)
    out = np.zeros((C, C), bool)
    ys, xs = np.where(a)
    ys = ys - int(round(cy)) + C // 2; xs = xs - int(round(cx)) + C // 2
    ok = (ys >= 0) & (ys < C) & (xs >= 0) & (xs < C)
    out[ys[ok], xs[ok]] = True
    return out
ids = sorted(M)
base = {i: load(i) for i in ids}
variants = {}
for i in ids:
    vs = []
    for flip in (False, True):
        b = base[i][:, ::-1] if flip else base[i]
        for ang in range(-36, 37, 4):
            r = ndi.rotate(b.astype(np.uint8), ang, reshape=True, order=0) > 0
            vs.append(centered(r))
    variants[i] = vs
ref = {i: centered(base[i]) for i in ids}
res = []
for i, j in itertools.combinations(ids, 2):
    Li, Lj = M[i]["L"], M[j]["L"]
    if abs(Li - Lj) / max(Li, Lj) > 0.35:
        continue
    a = ref[i]; best = 0.0
    for v in variants[j]:
        inter = np.logical_and(a, v).sum(); uni = np.logical_or(a, v).sum()
        best = max(best, inter / uni)
    res.append(dict(a=i, b=j, iou=round(float(best), 3)))
res.sort(key=lambda r: -r["iou"])
json.dump(res, open(os.path.join(root, "out", "similarity.json"), "w"), indent=1)
for r in res[:40]:
    a, b = M[r["a"]], M[r["b"]]
    print(f"{r['a']:2d}~{r['b']:2d} IoU={r['iou']:.3f}  L {a['L']:.2f}/{b['L']:.2f}  T {a['T']:.2f}/{b['T']:.2f}")
