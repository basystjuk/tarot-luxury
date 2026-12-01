"""Силуети-орієнтири форми для Adobe Firefly (Composition reference): firefly/guides/<код>.png.

Наш власний малюнок (не фото тренду): вісь і профіль товщини — із замірів (out/measure.json),
товщину підігнано під РЕАЛІСТИЧНЕ співвідношення довжини до товщини (_scripts/scale.py).
Ніжка ліворуч, кінчик праворуч; банан займає ~75% ширини кадру (для закручених — ~75% висоти).
Для архетипу 0 — силует стандарту (+ `0-duo.png`: обидва стани в одному кадрі).
Запуск: python3 _scripts/silhouette.py <banana_dir>
"""
import json, math, os, sys
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(__file__))
from scale import realistic, STANDARD

root = sys.argv[1]
OUT = os.path.join(root, "firefly", "guides")
os.makedirs(OUT, exist_ok=True)
d = json.load(open(os.path.join(root, "out", "banana-cards.json")))
M = {r["index"]: r for r in json.load(open(os.path.join(root, "out", "measure.json")))}
TYPES = d["types"]
REAL, _ = realistic(TYPES)
STD = next(t for t in TYPES if t["name"] == STANDARD)

BG = (243, 240, 245)
YELLOW, LIGHT, DARK = (233, 197, 74), (247, 222, 128), (196, 156, 48)
STEM, TIP = (120, 88, 52), (60, 44, 30)
SS = 2  # суперсемплінг


def catmull(pts, n=240):
    P = [pts[0]] + pts + [pts[-1]]
    out = []
    per = max(6, n // (len(pts) - 1))
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for k in range(per):
            t = k / per
            out.append(tuple(0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t
                                    + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t ** 3) for j in (0, 1)))
    out.append(pts[-1])
    return out


def resample(pts, n):
    cum = [0.0]
    for a, b in zip(pts, pts[1:]):
        cum.append(cum[-1] + math.dist(a, b))
    L, res, j = cum[-1], [], 0
    for i in range(n):
        s = L * i / (n - 1)
        while j < len(cum) - 2 and cum[j + 1] < s:
            j += 1
        seg = (cum[j + 1] - cum[j]) or 1
        t = (s - cum[j]) / seg
        a, b = pts[j], pts[j + 1]
        res.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return res


def profile(ws, n):
    out = []
    for i in range(n):
        t = i / (n - 1) * (len(ws) - 1)
        j = min(int(t), len(ws) - 2)
        out.append(ws[j] + (ws[j + 1] - ws[j]) * (t - j))
    return out


def smooth(vals, k, pin=True):
    """ковзне середнє; pin — не зсувати кінці (для осі не можна: дає злам на кінчику)"""
    out = []
    for i in range(len(vals)):
        lo, hi = max(0, i - k), min(len(vals), i + k + 1)
        seg = vals[lo:hi]
        if isinstance(vals[0], tuple):
            out.append((sum(p[0] for p in seg) / len(seg), sum(p[1] for p in seg) / len(seg)))
        else:
            out.append(sum(seg) / len(seg))
    if pin:
        out[0], out[-1] = vals[0], vals[-1]
    return out


def guide(t):
    base = t if t["ref"] is not None else STD
    m = M[base["ref"]]
    ax = [tuple(p) for p in m["axis"]]
    if ax[0][0] > ax[-1][0]:                       # ніжка ліворуч
        ax = [(-x, y) for x, y in ax]
    n = 240
    ax = smooth(ax, 1, pin=False)
    P = resample(smooth(smooth(resample(catmull(ax, 480), n), 5, pin=False), 5, pin=False), n)  # заміри шумні — згладжуємо вісь
    w = smooth(smooth(profile(m["widths"], n), 9), 9)        # і профіль товщини
    # товщина під реалістичне Д:Т
    k = (base["L"] / REAL[t["code"]]["LT"]) / base["T"]
    w = [max(v * k, 0.012) for v in w]
    N, th = [], []
    for i in range(n):
        a, b = P[max(i - 1, 0)], P[min(i + 1, n - 1)]
        tx, ty = b[0] - a[0], b[1] - a[1]
        l = math.hypot(tx, ty) or 1
        N.append((-ty / l, tx / l))
        th.append(math.atan2(ty, tx))
    for i in range(1, n):  # розгорнути кути
        while th[i] - th[i - 1] > math.pi: th[i] -= 2 * math.pi
        while th[i] - th[i - 1] < -math.pi: th[i] += 2 * math.pi
    kap = []
    for i in range(n):
        a, b = max(i - 2, 0), min(i + 2, n - 1)
        ds = sum(math.dist(P[j], P[j + 1]) for j in range(a, b)) or 1e-6
        kap.append((th[b] - th[a]) / ds)
    kap = smooth(kap, 4, pin=False)

    def off(i, kk):
        """зсув від осі; з внутрішнього боку вигину не глибше за радіус кривини (інакше контур перекручується)"""
        hw = w[i] * kk
        if hw * kap[i] > 0:
            lim = 0.85 / abs(kap[i])
            hw = math.copysign(min(abs(hw), lim), hw)
        return (P[i][0] + N[i][0] * hw, P[i][1] + N[i][1] * hw)
    xs = [off(i, s)[0] for i in range(n) for s in (-0.5, 0.5)]
    ys = [off(i, s)[1] for i in range(n) for s in (-0.5, 0.5)]
    bw, bh = max(xs) - min(xs), max(ys) - min(ys)
    wide = bw / bh > 2.2
    W, H = (1792, 1008) if wide else (1440, 1080)
    scale = min(0.75 * W / bw, 0.75 * H / bh)
    cx, cy = (max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2
    tr = lambda p: ((p[0] - cx) * scale * SS + W * SS / 2, (p[1] - cy) * scale * SS + H * SS / 2)

    def poly(k0, k1, i0=0, i1=n):
        left = [tr(off(i, k0)) for i in range(i0, i1)]
        right = [tr(off(i, k1)) for i in range(i1 - 1, i0 - 1, -1)]
        return left + right

    img = Image.new("RGB", (W * SS, H * SS), BG)
    # мʼяка тінь праворуч-донизу
    sh = Image.new("L", img.size, 0)
    ImageDraw.Draw(sh).polygon(poly(-0.5, 0.5), fill=90)
    sh = sh.filter(ImageFilter.GaussianBlur(18 * SS))
    shadow = Image.new("RGB", img.size, (120, 108, 118))
    img.paste(shadow, (int(0.012 * W * SS), int(0.03 * H * SS)), sh)
    # тіло з обʼємом: основа, світла смуга зверху, темна знизу (розмиті в межах силуету)
    body = Image.new("L", img.size, 0)
    ImageDraw.Draw(body).polygon(poly(-0.5, 0.5), fill=255)
    layer = Image.new("RGB", img.size, YELLOW)
    dr = ImageDraw.Draw(layer)
    dr.polygon(poly(0.18, 0.5), fill=DARK)
    dr.polygon(poly(-0.36, -0.05), fill=LIGHT)
    layer = layer.filter(ImageFilter.GaussianBlur(10 * SS))
    img.paste(layer, (0, 0), body)
    dr = ImageDraw.Draw(img)
    stem_n = max(3, int(0.06 * n))
    dr.polygon(poly(-0.55, 0.55, 0, stem_n), fill=STEM)          # ніжка
    dr.polygon(poly(-0.6, 0.6, n - max(2, int(0.015 * n)), n), fill=TIP)  # кінчик
    img = img.resize((W, H), Image.LANCZOS)
    img.save(os.path.join(OUT, f"{t['code']}.png"))
    return ("16:9" if wide else "4:3"), round(bw / bh, 2)


if __name__ == "__main__":
    res = {}
    for t in TYPES:
        res[t["code"]] = guide(t)
    json.dump({k: v[0] for k, v in res.items()}, open(os.path.join(OUT, "_aspect.json"), "w"), indent=0)
    # Архетип 0: два стани в одному кадрі (необрізаний над обрізаним) — орієнтир для спільної генерації
    one = Image.open(os.path.join(OUT, "0.1.png")).convert("RGB")
    mask = Image.eval(one.convert("L"), lambda v: 255 if v < 225 else 0)
    x0, y0, x1, y1 = mask.getbbox()
    pad = 60  # запас під мʼяку тінь
    crop = one.crop((max(x0 - pad, 0), max(y0 - pad, 0), min(x1 + pad, one.width), min(y1 + pad, one.height)))
    W, H = 1440, 1080
    duo = Image.new("RGB", (W, H), BG)
    k = min(0.85 * W / crop.width, 0.44 * H / crop.height)
    crop = crop.resize((int(crop.width * k), int(crop.height * k)), Image.LANCZOS)
    for cy in (0.26 * H, 0.74 * H):  # без перекриття, щоб не зрізати тінь
        duo.paste(crop, (int((W - crop.width) / 2), int(cy - crop.height / 2)))
    duo.save(os.path.join(OUT, "0-duo.png"))
    from collections import Counter
    print("guides:", len(res), Counter(v[0] for v in res.values()))
