"""Заміри кожного банана з фото (єдиний масштаб: 1 cw = ширина карти на фото).

Для кожного out/v1-photo/NN.png:
  маска → скелет (Zhang-Suen) → найдовший шлях = вісь банана (продовжена до кінчиків)
  довжина L (cw), товщина T = макс. 2×відстань до краю (cw), стрункість L/T,
  вигин: хорда/L, сумарний поворот осі (°), зміни знаку кривини (S-хвиля), напрям кінчика,
  профіль товщини вздовж осі (для малювання жартівливого варіанту тієї ж форми).
Результат: out/measure.json
Запуск: python3 _scripts/measure.py <banana_dir>
"""
import json, math, os, sys
from collections import deque
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

root = sys.argv[1]
SRC = os.path.join(root, "out", "v1-photo")
PX_PER_CW = 400 / 2  # працюємо на половинній роздільності
# перевірено очима (2026-11-30): де ніжка, коли ні колір, ні товщина не розрізняють кінці
STEM_OVERRIDE = {51: "left"}


def zhang_suen(img):
    img = img.astype(np.uint8).copy()
    changed = True
    while changed:
        changed = False
        for step in (0, 1):
            P = np.pad(img, 1)
            p2, p3, p4 = P[:-2, 1:-1], P[:-2, 2:], P[1:-1, 2:]
            p5, p6, p7 = P[2:, 2:], P[2:, 1:-1], P[2:, :-2]
            p8, p9 = P[1:-1, :-2], P[:-2, :-2]
            Bn = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9
            seq = [p2, p3, p4, p5, p6, p7, p8, p9, p2]
            A = sum(((seq[i] == 0) & (seq[i + 1] == 1)).astype(np.uint8) for i in range(8))
            if step == 0:
                c = ((p2 * p4 * p6) == 0) & ((p4 * p6 * p8) == 0)
            else:
                c = ((p2 * p4 * p8) == 0) & ((p2 * p6 * p8) == 0)
            m = (img == 1) & (Bn >= 2) & (Bn <= 6) & (A == 1) & c
            if m.any():
                img[m] = 0
                changed = True
    return img


NB = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]


def bfs_far(pix, start):
    dist, prev = {start: 0.0}, {start: None}
    q = deque([start])
    while q:
        p = q.popleft()
        for dy, dx in NB:
            n = (p[0] + dy, p[1] + dx)
            if n in pix and n not in dist:
                dist[n] = dist[p] + (1.4142 if dy and dx else 1.0)
                prev[n] = p
                q.append(n)
    far = max(dist, key=dist.get)
    return far, dist, prev


def smooth(path, k=9):
    a = np.array(path, dtype=float)
    if len(a) < k:
        return a
    ker = np.ones(k) / k
    pad = k // 2
    out = np.empty_like(a)
    for j in range(2):
        b = np.pad(a[:, j], pad, mode="edge")
        out[:, j] = np.convolve(b, ker, mode="valid")
    return out


def extend(mask, p, d):
    """крокуємо від кінця осі по дотичній, поки в масці"""
    y, x = p
    n = 0
    while True:
        y2, x2 = y + d[0], x + d[1]
        iy, ix = int(round(y2)), int(round(x2))
        if not (0 <= iy < mask.shape[0] and 0 <= ix < mask.shape[1]) or not mask[iy, ix]:
            break
        y, x, n = y2, x2, n + 1
        if n > 400:
            break
    return (y, x), n


def resample(a, n):
    seg = np.r_[0, np.cumsum(np.hypot(*np.diff(a, axis=0).T))]
    t = np.linspace(0, seg[-1], n)
    return np.c_[np.interp(t, seg, a[:, 0]), np.interp(t, seg, a[:, 1])], seg[-1]


def measure(idx):
    im = Image.open(os.path.join(SRC, f"{idx:02d}.png")).convert("RGBA")
    a = np.asarray(im.resize((im.width // 2, im.height // 2), Image.LANCZOS).getchannel("A")) > 128
    lab, n = ndi.label(a)
    if n > 1:
        sz = ndi.sum(a, lab, range(1, n + 1))
        a = lab == (int(np.argmax(sz)) + 1)
    ys, xs = np.where(a)
    y0, x0 = ys.min() - 2, xs.min() - 2
    m = a[y0:ys.max() + 3, x0:xs.max() + 3]
    m = ndi.binary_opening(m, iterations=1) | ndi.binary_erosion(m, iterations=0)
    edt = ndi.distance_transform_edt(m)
    sk = zhang_suen(m)
    pix = set(zip(*np.where(sk > 0)))
    area_cw2 = m.sum() / PX_PER_CW ** 2
    if len(pix) < 3:
        return None
    s0 = next(iter(pix))
    A_, _, _ = bfs_far(pix, s0)
    B_, dist, prev = bfs_far(pix, A_)
    path, p = [], B_
    while p is not None:
        path.append(p); p = prev[p]
    path = path[::-1]
    sp = smooth(path, 9)
    # продовжити до кінчиків
    k = min(12, len(sp) - 1)
    d0 = sp[0] - sp[k]; d0 = d0 / (np.hypot(*d0) or 1)
    d1 = sp[-1] - sp[-1 - k]; d1 = d1 / (np.hypot(*d1) or 1)
    e0, n0 = extend(m, sp[0], d0)
    e1, n1 = extend(m, sp[-1], d1)
    axis = np.vstack([[e0], sp, [e1]])
    axis, L_px = resample(axis, 120)
    # товщина вздовж осі
    widths = np.array([2 * edt[min(max(int(round(y)), 0), m.shape[0] - 1), min(max(int(round(x)), 0), m.shape[1] - 1)] for y, x in axis])
    widths = np.maximum(widths, 1.0)
    T_px = float(np.percentile(widths, 95))
    # кривина
    tang = np.diff(axis, axis=0)
    ang = np.unwrap(np.arctan2(tang[:, 0], tang[:, 1]))
    angs = np.convolve(np.pad(ang, 4, mode="edge"), np.ones(9) / 9, mode="valid")
    dang = np.diff(angs)
    turn = float(np.degrees(angs[-1] - angs[0]))
    absturn = float(np.degrees(np.sum(np.abs(dang))))
    # S-хвиля: суттєві ділянки кривини різного знаку
    win = 15
    seg_curv = [np.sum(dang[i:i + win]) for i in range(0, len(dang) - win + 1, 5)]
    pos = max([c for c in seg_curv if c > 0], default=0)
    neg = -min([c for c in seg_curv if c < 0], default=0)
    s_wave = float(min(pos, neg))  # радіани
    chord = float(np.hypot(*(axis[-1] - axis[0])))
    # який кінець — ніжка. 1) колір: зріз ніжки — бежево-коричнева «корона» (кінчик — темна цятка);
    # 2) якщо колір не розрізняє — геометрія: на 6–14% довжини ніжка вужча за кінчик; 3) ручне уточнення.
    lo, hi = int(0.06 * 120), int(0.14 * 120)
    w_start, w_end = widths[lo:hi].mean(), widths[-hi:-lo].mean()
    full = np.asarray(im.convert("RGBA")).astype(np.float32) / 255

    def tan_frac(pt):
        fy, fx = (pt[0] + y0) * 2, (pt[1] + x0) * 2
        r = int(0.09 * 400)
        ya, yb = max(int(fy) - r, 0), min(int(fy) + r, full.shape[0])
        xa, xb = max(int(fx) - r, 0), min(int(fx) + r, full.shape[1])
        sub = full[ya:yb, xa:xb]
        yy, xx = np.mgrid[ya:yb, xa:xb]
        sel = ((yy - fy) ** 2 + (xx - fx) ** 2 < r * r) & (sub[..., 3] > 0.8)
        px = sub[sel][:, :3]
        if len(px) == 0:
            return 0.0
        mxp, mnp = px.max(1), px.min(1)
        S = (mxp - mnp) / np.maximum(mxp, 1e-3)
        R, G, Bc = px[:, 0], px[:, 1], px[:, 2]
        hue = np.degrees(np.arctan2(np.sqrt(3) * (G - Bc), 2 * R - G - Bc)) % 360
        return float(((hue > 15) & (hue < 45) & (S > 0.2) & (S < 0.65) & (mxp > 0.35)).mean())

    t0, t1 = tan_frac(axis[0]), tan_frac(axis[-1])
    if idx in STEM_OVERRIDE:
        side = STEM_OVERRIDE[idx]  # "left" | "right" | "top" | "bottom" — де на фото ніжка
        k = 1 if side in ("left", "right") else 0
        a0, a1 = axis[0][k], axis[-1][k]
        stem_first = bool(a0 < a1) if side in ("left", "top") else bool(a0 > a1)
    elif abs(t0 - t1) > 0.2:
        stem_first = bool(t0 > t1)
    else:
        stem_first = bool(w_start <= w_end)
    if not stem_first:
        axis, widths = axis[::-1], widths[::-1]
    # кінчик униз? (для «Зажуреного»): дотична в кінці направлена вниз
    tip_dir = axis[-1] - axis[-8]
    tip_down = bool(tip_dir[0] > 0.6 * np.hypot(*tip_dir))
    return dict(
        index=idx,
        L=round(L_px / PX_PER_CW, 3),
        T=round(T_px / PX_PER_CW, 3),
        slender=round(L_px / T_px, 2),
        chord_ratio=round(chord / L_px, 3),
        turn_deg=round(turn, 1),
        abs_turn_deg=round(absturn, 1),
        s_wave_deg=round(math.degrees(s_wave), 1),
        area=round(area_cw2, 3),
        tip_down=tip_down,
        stem_neck=round(float(min(w_start, w_end) / T_px), 2),
        # вісь і товщина у cw, від ніжки до кінчика (для малювання)
        axis=[[round((x + x0) / PX_PER_CW, 3), round((y + y0) / PX_PER_CW, 3)] for y, x in axis[::4]] + [[round((axis[-1][1] + x0) / PX_PER_CW, 3), round((axis[-1][0] + y0) / PX_PER_CW, 3)]],
        widths=[round(float(w) / PX_PER_CW, 3) for w in widths[::4]] + [round(float(widths[-1]) / PX_PER_CW, 3)],
    )


if __name__ == "__main__":
    ids = sorted(int(f[:2]) for f in os.listdir(SRC) if f.endswith(".png"))
    res = [r for r in (measure(i) for i in ids) if r]
    json.dump(res, open(os.path.join(root, "out", "measure.json"), "w"), indent=1)
    for r in sorted(res, key=lambda r: r["L"]):
        print(f"{r['index']:2d} L={r['L']:.2f} T={r['T']:.2f} L/T={r['slender']:5.2f} chord={r['chord_ratio']:.2f} "
              f"turn={r['turn_deg']:7.1f} |turn|={r['abs_turn_deg']:6.1f} S={r['s_wave_deg']:5.1f} tipdown={r['tip_down']} neck={r['stem_neck']}")
