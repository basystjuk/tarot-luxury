"""Вирізає банани з фото тренду → прозорі PNG/WebP 2000×1000 в ЄДИНОМУ масштабі.

Лінійка масштабу — ширина карти на кожному фото (карти фізично однакові), тож
банан із «крупного» фото (891) не виходить більшим за банан з «дрібного» (885).
Кроки: маска банана → розділення злиплих сусідів → очистка краю від фону (без
світлої облямівки) → апскейл Lanczos → різкість → мʼяка тінь → полотно.

Запуск: python3 _scripts/crop_photos.py <banana_dir> [одне_фото.jpg]
"""
import sys, json, os
import numpy as np
from PIL import Image, ImageFilter, ImageEnhance
from scipy import ndimage as ndi
sys.path.insert(0, os.path.dirname(__file__))
from mapping import PHOTOS

root = sys.argv[1]
only = sys.argv[2] if len(sys.argv) > 2 else None
out = os.path.join(root, "out", "v1-photo")
os.makedirs(out, exist_ok=True)

X0 = 295            # праворуч від колонки карт
PX_PER_CARD = 400   # ширина однієї карти у фінальних пікселях = одиниця масштабу
CW, CH = 2000, 1000  # полотно

rep_path = os.path.join(out, "_report.json")
report = json.load(open(rep_path)) if (only and os.path.exists(rep_path)) else []
report = [r for r in report if r["photo"] != only] if only else []


def card_width(a):
    bg = np.median(a[:, 600:640].reshape(-1, 3), axis=0)
    diff = np.abs(a - bg).sum(axis=2) > 40
    reg = diff[:, :330]
    rows = reg[:, 120:230].mean(axis=1) > 0.5
    cols = reg[rows].mean(axis=0) > 0.5
    xs = np.where(cols)[0]
    return int(xs.max() - xs.min() + 1)


def bands_of(a):
    bg = np.median(a[:, 600:640].reshape(-1, 3), axis=0)
    col = np.abs(a[:, 120:230] - bg).sum(axis=2).mean(axis=1) > 25
    bands, inb, st = [], False, 0
    for y, v in enumerate(col):
        if v and not inb: st, inb = y, True
        if not v and inb:
            if y - st > 60: bands.append((st, y))
            inb = False
    if inb and len(col) - st > 60: bands.append((st, len(col)))
    return bands


for fname, cards in PHOTOS.items():
    if only and fname != only:
        continue
    a = np.asarray(Image.open(os.path.join(root, fname)).convert("RGB")).astype(np.int16)
    R, B = a[..., 0], a[..., 2]
    rb = R - B                       # банан/ніжка тепліші за бузковий фон
    mx = a.max(axis=2).astype(np.float32); mn = a.min(axis=2).astype(np.float32)
    S = (mx - mn) / np.maximum(mx, 1)  # насиченість: шкірка й ніжка ≥0.5, контактна тінь — сіро-бура, нижче
    V = mx
    cw = card_width(a)
    scale = PX_PER_CARD / cw

    # банан = насичене (шкірка, ніжка, кінчик) АБО світла тепла мʼякоть зрізу; контактна тінь — ні
    hard = (S > 0.45) | ((V > 200) & (rb > 18))
    hard[:, :X0] = False
    hard = ndi.binary_closing(hard, iterations=1)
    filled = ndi.binary_fill_holes(hard)
    # дірка, крізь яку видно фон (банан-кільце), лишається діркою; мʼякоть/цятки — заповнюємо
    holes = filled & ~hard
    hl, hn = ndi.label(holes)
    if hn:
        ids = range(1, hn + 1)
        mS, mrb, hsz = ndi.mean(S, hl, ids), ndi.mean(rb, hl, ids), ndi.sum(holes, hl, ids)
        bg_holes = [i + 1 for i in range(hn) if hsz[i] > 30 and mS[i] < 0.3 and mrb[i] < 15]
        filled &= ~np.isin(hl, bg_holes)
    hard = filled
    lab, n = ndi.label(hard)
    objs = ndi.find_objects(lab)

    bands = bands_of(a)
    cen = np.array([(s + e) / 2 for s, e in bands])
    if len(cen) != len(cards):
        # зайві «смуги» (шум) — лишаємо найбільші за висотою
        order = np.argsort([e - s for s, e in bands])[::-1][:len(cards)]
        cen = np.sort(cen[order])
    yy = np.arange(a.shape[0])
    near_row = np.argmin(np.abs(yy[:, None] - cen[None, :]), axis=1)

    masks = {k: np.zeros(hard.shape, bool) for k in range(len(cards))}
    for i, sl in enumerate(objs, 1):
        if sl is None:
            continue
        sub = lab[sl] == i
        if sub.sum() < 250:
            continue
        rows = np.broadcast_to(near_row[sl[0]][:, None], sub.shape)[sub]
        cnt = np.bincount(rows, minlength=len(cen))
        order = np.argsort(cnt)[::-1]
        if len(cen) > 1 and cnt[order[1]] > 0.15 * cnt.sum():
            # злиплися банани сусідніх рядків → ріжемо по найвужчому місцю між центрами
            sig = sorted(k for k in range(len(cen)) if cnt[k] > 0.15 * cnt.sum())
            prof = sub.sum(axis=1)
            y0 = sl[0].start
            cuts = []
            for ka, kb in zip(sig, sig[1:]):
                lo = max(int(cen[ka] + 0.25 * (cen[kb] - cen[ka])) - y0, 0)
                hi = min(int(cen[kb] - 0.25 * (cen[kb] - cen[ka])) - y0, len(prof) - 1)
                cuts.append(lo + int(np.argmin(prof[lo:hi + 1])) if hi > lo else (lo + hi) // 2)
            seg = np.searchsorted(np.array(cuts), np.arange(sub.shape[0]), side="right")
            for j, k in enumerate(sig):
                masks[k][sl] |= sub & (seg == j)[:, None]
        else:
            masks[order[0]][sl] |= sub

    for k, card in enumerate(cards):
        m = masks[k]
        if not m.any():
            print("MISSING banana", fname, k); continue
        ml, mn = ndi.label(m)
        if mn > 1:  # уламки сусідів (<5% від головної компоненти) — геть
            sz = ndi.sum(m, ml, range(1, mn + 1))
            m = np.isin(ml, [i + 1 for i, v in enumerate(sz) if v >= 0.05 * sz.max()])
        ys, xs = np.where(m)
        pad = 10
        y1, y2 = max(ys.min() - pad, 0), min(ys.max() + pad + 1, a.shape[0])
        x1, x2 = max(xs.min() - pad, 0), min(xs.max() + pad + 1, a.shape[1])
        crop = a[y1:y2, x1:x2].astype(np.float32)
        mc = m[y1:y2, x1:x2]

        # альфа: тверде ядро + мʼякий край за «теплотою» пікселя
        Sc, Vc, rbc = S[y1:y2, x1:x2], V[y1:y2, x1:x2], rb[y1:y2, x1:x2]
        core = ndi.binary_erosion(mc, iterations=2)
        near = ndi.binary_dilation(mc, iterations=1)
        # край визначає лише насиченість; «світла мʼякоть» діє тільки всередині маски,
        # інакше світлі пікселі на межі з фоном дають світлу облямівку
        s_soft = np.clip((Sc - 0.25) / 0.25, 0, 1)
        flesh = np.clip((Vc - 195) / 20.0, 0, 1) * np.clip((rbc - 12) / 10.0, 0, 1) * ndi.binary_erosion(mc, iterations=1)
        alpha = np.maximum(np.maximum(s_soft * near, flesh), core.astype(np.float32))
        alpha = ndi.gaussian_filter(alpha, 0.45)

        # очистка краю: колір напівпрозорих пікселів беремо з найближчого «чистого» пікселя банана
        interior = ndi.binary_erosion(alpha > 0.92, iterations=1)
        if interior.any():
            _, (iy, ix) = ndi.distance_transform_edt(~interior, return_indices=True)
            # зона з запасом: розмиття альфи далі не «витягне» бузковий фон на край
            edge = ndi.binary_dilation(alpha > 0.01, iterations=4) & ~interior
            crop[edge] = crop[iy[edge], ix[edge]]

        rgba = np.dstack([np.clip(crop, 0, 255).astype(np.uint8), (alpha * 255).astype(np.uint8)])
        im = Image.fromarray(rgba)
        w, h = im.size
        tw, th = max(1, round(w * scale)), max(1, round(h * scale))
        rgb = im.convert("RGB").resize((tw, th), Image.LANCZOS)
        rgb = rgb.filter(ImageFilter.GaussianBlur(0.5))                     # гасимо JPEG-«квадратики»
        rgb = rgb.filter(ImageFilter.UnsharpMask(radius=2.4, percent=95, threshold=3))
        rgb = ImageEnhance.Color(rgb).enhance(1.06)
        rgb = ImageEnhance.Contrast(rgb).enhance(1.03)
        al = im.getchannel("A").resize((tw, th), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.5))
        al = al.point(lambda v: 0 if v < 40 else 255 if v > 215 else int((v - 40) * 255 / 175))  # чіткіший край
        im = rgb.convert("RGBA"); im.putalpha(al)

        canvas = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
        ox, oy = (CW - tw) // 2, (CH - th) // 2
        if ox < 0 or oy < 0:
            print("WARN too big", card, tw, th)
        sh = Image.new("RGBA", (tw, th), (28, 21, 18, 0))
        sh.putalpha(al.point(lambda v: int(v * 0.26)))
        sh = sh.filter(ImageFilter.GaussianBlur(16))
        canvas.alpha_composite(sh, (max(ox + 8, 0), max(oy + 22, 0)))
        canvas.alpha_composite(im, (max(ox, 0), max(oy, 0)))
        name = f"{card:02d}"
        canvas.save(os.path.join(out, name + ".png"), compress_level=6)
        canvas.save(os.path.join(out, name + ".webp"), quality=90, method=4)
        report.append({"card": card, "photo": fname, "row": k + 1, "card_w_px": cw, "scale": round(scale, 3),
                       "banana_px": [tw, th], "size_cards": [round((x2 - x1 - 2 * pad) / cw, 2), round((y2 - y1 - 2 * pad) / cw, 2)]})
        print("ok", name, flush=True)

report.sort(key=lambda r: (r["photo"], r["row"]))
json.dump(report, open(rep_path, "w"), indent=1)
print("done", len(report))
