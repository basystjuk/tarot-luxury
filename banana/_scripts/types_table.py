"""Таблиця «архетипи → види»: лише РЕАЛЬНІ банани (жартівливу форму прибрано 2026-11-30) + заміри + карти.
  Види без фото (архетип 0) — порожні місця «немає — згенерувати».
  out/collages/types-table.(png|jpg) — зображення;
  TYPES.md — та сама таблиця текстом (генерується, руками не правити).
Архетип 0 (обрізаний чи ні) — окремо від карти, реальні фото надасть власник; архетипи 1–9 — розміри.
Запуск: python3 _scripts/types_table.py <banana_dir>
"""
import json, os, sys
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
root = sys.argv[1]
import collages as C  # шрифти бренду, палітра, підписи

d = json.load(open(os.path.join(root, "out", "banana-cards.json")))
A, ORDER, TYPES, CARDS = d["archetypes"], d["order"], d["types"], d["cards"]
SEPARATE = set(d.get("separate", []))
CARD = {c["index"]: c for c in CARDS}
L_MAX = max(t["L"] for t in TYPES if t["L"])
T_MAX = max(t["T"] for t in TYPES if t["T"])
N_SIZE_TYPES = sum(1 for t in TYPES if not t["separate"])
from scale import realistic, UA_MEAN, STANDARD  # реалістична шкала (рішення власника 2026-11-30)
STD = next(t for t in TYPES if t["name"] == STANDARD)
REAL, T_STD_CM = realistic(TYPES)
L_CM_MAX = max(r["L"] for r in REAL.values())
T_CM_MAX = max(r["T"] for r in REAL.values())


def plural(n, one, few, many):
    if n % 10 == 1 and n % 100 != 11: return one
    if 2 <= n % 10 <= 4 and not 12 <= n % 100 <= 14: return few
    return many


def num(x, nd=2):
    return "—" if x is None else f"{x:.{nd}f}".replace(".", ",")


def cards_line(t):
    own = [CARD[i]["name_uk"] for i in t["cards"] if CARD[i]["source"] == "photo"]
    prop = [CARD[i]["name_uk"] + "*" for i in t["cards"] if CARD[i]["source"] != "photo"]
    return own, prop


def trimmed(path):
    im = Image.open(path).convert("RGBA")
    return im.crop(im.getbbox())


def fit(im, w, h):
    im = im.copy()
    im.thumbnail((w, h), Image.LANCZOS)
    return im


def wrap(text, fs, max_w):
    words, lines, cur = text.split(" "), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if C.text_w(t, fs) <= max_w or not cur:
            cur = t
        else:
            lines.append(cur); cur = w
    if cur:
        lines.append(cur)
    return lines


def table_image():
    W, M, COLS = 2000, 60, 6
    CW = (W - 2 * M) // COLS
    PH = 190                              # висота фото
    CELL_H = 14 + PH + 300
    SEC_H = 92
    rows_per = {k: (sum(1 for t in TYPES if t["archetype"] == k) + COLS - 1) // COLS for k in ORDER}
    H = 390 + sum(SEC_H + rows_per[k] * (CELL_H + 16) for k in ORDER) + 60
    cv = Image.new("RGB", (W, H), C.CREAM100)
    dr = ImageDraw.Draw(cv)
    have = sum(1 for t in TYPES if t["ref"] is not None)
    y = C.header(dr, W, "Реальні банани: є і бракує",
                 f"{len(TYPES)} {plural(len(TYPES), 'вид', 'види', 'видів')}  ·  є фото: {have}  ·  бракує: {len(TYPES) - have}  ·  архетип 0 — обрізаний чи ні, 1–{len(ORDER) - 1} — розміри")
    small = C.font("jost", 22, 400)
    lo, hi = min(r["L"] for r in REAL.values()), max(r["L"] for r in REAL.values())
    C.draw_text(dr, (W / 2, y + 26), f"Розмір — реалістичний: {STD['code']} «{STANDARD}» = середній в Україні ({num(UA_MEAN, 1)} см); решта — в межах ±3 SD ({num(lo, 1)}–{num(hi, 1)} см). ×ст — у скільки разів довший.",
                small, C.MUTED, anchor="ms")
    C.draw_text(dr, (W / 2, y + 56), "Карти: темні — банан з фото тренду; золоті з * — вид призначено за символізмом (карти не було на фото або там був шматочок).",
                small, C.MUTED, anchor="ms")
    C.draw_text(dr, (W / 2, y + 86), "Фото — з тренду, в межах архетипу в одному масштабі (форма; розмір — за цифрами). Пунктир — фото немає, згенерувати (PROMPT.md).",
                small, C.MUTED, anchor="ms")
    y += 120
    fs_code, fs_name = C.font("jost", 20, 500), C.font("cormorant", 34, 500)
    fs_small, fs_meas = C.font("jost", 19, 400), C.font("jost", 19, 500)
    for k in ORDER:
        n = ORDER.index(k)
        sep = k in SEPARATE
        ts = [t for t in TYPES if t["archetype"] == k]
        ncards = sum(len(t["cards"]) for t in ts)
        # фото в межах архетипу — в ОДНОМУ масштабі, щоб було видно різницю довжини й товщини
        phs = {t["code"]: trimmed(os.path.join(root, "out", "v1-photo", f"{t['ref']:02d}.png")) for t in ts if t["ref"] is not None}
        sk = min(min((CW - 40) / im.width, PH / im.height) for im in phs.values()) if phs else 1.0
        dr.line([(M, y + 10), (W - M, y + 10)], fill=C.SAND400, width=2)
        C.draw_text(dr, (M, y + 62), f"{n:02d}", C.font("jost", 26, 500), C.GOLD500, tracking=4)
        w = C.draw_text(dr, (M + 70, y + 66), A[k]["uk"], C.font("cormorant", 52, 500), C.WARM900)
        tail = "окремо від карти" if sep else f"{ncards} {plural(ncards, 'карта', 'карти', 'карт')} ({ncards / 78:.0%})"
        C.draw_text(dr, (M + 90 + w, y + 64), f"{A[k]['ru']} · {A[k]['en']}   ·   {len(ts)} {plural(len(ts), 'вид', 'види', 'видів')}   ·   {tail}",
                    small, C.MUTED)
        y += SEC_H
        for i, t in enumerate(ts):
            cx = M + (i % COLS) * CW
            cy = y + (i // COLS) * (CELL_H + 16)
            is_std = t["name"] == STANDARD
            dr.rounded_rectangle([cx + 6, cy, cx + CW - 6, cy + CELL_H], radius=18, fill=(253, 251, 247),
                                 outline=C.GOLD400 if is_std else C.SAND200, width=4 if is_std else 2)
            if is_std:
                C.draw_text(dr, (cx + CW - 22, cy + 32), "СТАНДАРТ", fs_code, C.GOLD500, anchor="rs", tracking=2)
            if t["code"] in phs:
                ph = phs[t["code"]]
                ph = ph.resize((max(1, round(ph.width * sk)), max(1, round(ph.height * sk))), Image.LANCZOS)
                cv.paste(ph, (int(cx + (CW - ph.width) / 2), int(cy + 14 + (PH - ph.height) / 2)), ph)
            else:  # фото немає — треба згенерувати
                x0b, y0b, x1b, y1b = cx + 30, cy + 18, cx + CW - 30, cy + 10 + PH
                for xx in range(int(x0b), int(x1b), 18):  # пунктирна рамка
                    dr.line([(xx, y0b), (min(xx + 9, x1b), y0b)], fill=C.SAND400, width=2)
                    dr.line([(xx, y1b), (min(xx + 9, x1b), y1b)], fill=C.SAND400, width=2)
                for yy0 in range(int(y0b), int(y1b), 18):
                    dr.line([(x0b, yy0), (x0b, min(yy0 + 9, y1b))], fill=C.SAND400, width=2)
                    dr.line([(x1b, yy0), (x1b, min(yy0 + 9, y1b))], fill=C.SAND400, width=2)
                C.draw_text(dr, (cx + CW / 2, (y0b + y1b) / 2 - 4), "НЕМАЄ ФОТО", C.font("jost", 22, 500), C.GOLD500, anchor="ms", tracking=2)
                C.draw_text(dr, (cx + CW / 2, (y0b + y1b) / 2 + 24), "згенерувати", fs_small, C.MUTED, anchor="ms")
            ty = cy + 22 + PH + 14
            dr.line([(cx + 24, ty), (cx + CW - 24, ty)], fill=C.SAND200, width=2)
            C.draw_text(dr, (cx + 22, ty + 32), t["code"], fs_code, C.GOLD500, tracking=2)
            C.draw_text(dr, (cx + 22, ty + 70), t["name"], fs_name, C.WARM900)
            yy = ty + 98
            for line in wrap(t["form"], fs_small, CW - 44)[:2]:
                C.draw_text(dr, (cx + 22, yy), line, fs_small, C.MUTED); yy += 25
            if sep:
                yy += 22
                C.draw_text(dr, (cx + 22, yy), f"розмір як у стандарту: {num(UA_MEAN, 1)} × {num(T_STD_CM, 1)} см", fs_small, C.WARM900); yy += 24
                C.draw_text(dr, (cx + 22, yy), "визначається окремо від карти", fs_small, C.GOLD500)
                continue
            # заміри + смужки
            yy += 6
            R = REAL[t["code"]]
            C.draw_text(dr, (cx + 22, yy + 16), f"{num(R['L'], 1)} × {num(R['T'], 1)} см", fs_meas, C.WARM900)
            C.draw_text(dr, (cx + CW - 22, yy + 16), f"×{num(R['LX'], 2)} ст", fs_meas, C.GOLD500, anchor="rs")
            bx, bw = cx + 22, CW - 50
            dr.rounded_rectangle([bx, yy + 26, bx + bw, yy + 33], radius=3, fill=C.SAND200)
            dr.rounded_rectangle([bx, yy + 26, bx + max(6, bw * R["L"] / L_CM_MAX), yy + 33], radius=3, fill=C.GOLD400)
            dr.rounded_rectangle([bx, yy + 39, bx + bw, yy + 46], radius=3, fill=C.SAND200)
            dr.rounded_rectangle([bx, yy + 39, bx + max(6, bw * R["T"] / T_CM_MAX), yy + 46], radius=3, fill=C.GOLD500)
            yy += 74
            own, prop = cards_line(t)
            for line in wrap(" · ".join(own), fs_small, CW - 44)[:3]:
                C.draw_text(dr, (cx + 22, yy), line, fs_small, C.WARM900); yy += 24
            for line in wrap(" · ".join(prop), fs_small, CW - 44)[:2]:
                C.draw_text(dr, (cx + 22, yy), line, fs_small, C.GOLD500); yy += 24
        y += rows_per[k] * (CELL_H + 16)
    cv = cv.crop((0, 0, W, int(y + 40)))
    cv.save(os.path.join(root, "out", "collages", "types-table.png"))
    cv.save(os.path.join(root, "out", "collages", "types-table.jpg"), quality=90)
    return cv.size


def types_md():
    L = ["# Архетипи і види бананів (згенеровано `_scripts/types_table.py`, руками не правити)", "",
         "Архетип 0 — обрізаний чи ні: визначається окремо від карти, реальні фото надасть власник. "
         "Архетипи 1–9 — розміри від меншого до більшого. "
         "Розмір, см — за реалістичною шкалою (стандарт «Класичний» = середній в Україні 14,2 см, решта в межах ±3 SD; деталі — PROMPT.md). "
         "Д і Т, к — заміри фото тренду в ширинах карти; Д:Т — стрункість на фото. "
         "Карти з `*` — вид призначено за символізмом (карти не було на фото або там був шматочок). "
         "Повтори (практично однакові банани, IoU ≥ 0,89) злиті в один вид — у колонці «карти з фото» їх кілька; "
         "Маг і Трійка жезлів розділені за рішенням власника.", ""]
    for k in ORDER:
        n = ORDER.index(k)
        ts = [t for t in TYPES if t["archetype"] == k]
        nc = sum(len(t["cards"]) for t in ts)
        tail = "окремо від карти" if k in SEPARATE else f"{nc} {plural(nc, 'карта', 'карти', 'карт')}"
        L += [f"## {n}. {A[k]['uk']} ({A[k]['ru']} · {A[k]['en']}) — {len(ts)} {plural(len(ts), 'вид', 'види', 'видів')}, {tail}", ""]
        if k in SEPARATE:
            L += ["| Код | Вид | Форма | Розмір, см | Фото |", "|---|---|---|---|---|"]
            for t in ts:
                R = REAL[t["code"]]
                L.append(f"| {t['code']} | {t['name']} | {t['form']} | {num(R['L'], 1)} × {num(R['T'], 1)} (як стандарт) | немає — згенерувати (PROMPT.md) |")
            L.append("")
            continue
        L += ["| Код | Вид | Форма | Розмір, см | ×ст | Д, к | Т, к | Д:Т | Карти з фото | Призначені (*) |", "|---|---|---|---|---|---|---|---|---|---|"]
        for t in ts:
            own, prop = cards_line(t)
            R = REAL[t["code"]]
            L.append(f"| {t['code']} | {t['name']} | {t['form']} | {num(R['L'], 1)} × {num(R['T'], 1)} | ×{num(R['LX'])} | {num(t['L'])} | {num(t['T'])} | {num(t['slender'], 1)} | "
                     f"{', '.join(own)} | {', '.join(p.rstrip('*') for p in prop) or '—'} |")
        L.append("")
    assigned = [c for c in CARDS if c["source"] != "photo"]
    L += [f"## Чому так призначені {len(assigned)} карт", "",
          "Карти, яких не було на фото, і колишні «шматочки» (по одній на кожен архетип розміру).", "",
          "| Карта | Вид | Чому |", "|---|---|---|"]
    tname = {t["code"]: t["name"] for t in TYPES}
    for c in sorted(assigned, key=lambda c: [int(x) for x in c["type"].split(".")]):
        mark = " (був шматочок)" if c["source"] == "former_slice" else ""
        L.append(f"| {c['name_uk']}{mark} | {c['type']} {tname[c['type']]} | {c['why'].split(' — ', 1)[-1]} |")
    open(os.path.join(root, "TYPES.md"), "w").write("\n".join(L) + "\n")


if __name__ == "__main__":
    print("table", table_image())
    types_md()
    print("TYPES.md ok")
