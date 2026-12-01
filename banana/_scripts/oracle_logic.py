"""Логіка Banana Tarot на затвердження: розміри 78 карт, шанси першої карти, шанси другої карти.

Розмір (довжина) — реалістична шкала (_scripts/scale.py): стандарт 14,2 см (Україна), SD 1,66 см, види на ±3 SD.
Товщина (діаметр) — середній обхват 11,66 см (SD 1,10; Veale 2015) → діаметр 3,71 см, SD 0,35 см.
Кожна карта має свій розмір (пара довжина + товщина, крок 0,1 см): карти з власним фото — із заміру свого банана;
карти з позиченим фото — розмір свого виду зі зсувом.
Шанс першої карти ∝ вага розміру (нормальний розподіл, «розм'якшений» параметром TAU) × вага форми.
Друга карта: статистика обрізання за континентом (Morris et al. 2016, зважено за населенням 2023) + 5% «напівобрізаний».
Запуск: python3 _scripts/oracle_logic.py <banana_dir> [tau]
"""
import csv, json, math, os, sys
from collections import defaultdict

sys.path.insert(0, os.path.dirname(__file__))
from scale import UA_MEAN, SD_L, STANDARD, _z

root = sys.argv[1]
TAU = float(sys.argv[2]) if len(sys.argv) > 2 else 1.3  # затверджено 2026-12-01 (Гігант ≈1,8%, Міні ≈5,8%)
d = json.load(open(os.path.join(root, "out", "banana-cards.json")))
M = {r["index"]: r for r in json.load(open(os.path.join(root, "out", "measure.json")))}
A, ORDER, TYPES, CARDS = d["archetypes"], d["order"], d["types"], d["cards"]
TBY = {t["code"]: t for t in TYPES}
size_types = [t for t in TYPES if t["ref"] is not None]
STD = next(t for t in TYPES if t["name"] == STANDARD)
LMIN, LMAX = min(t["L"] for t in size_types), max(t["L"] for t in size_types)
TMIN, TMAX = min(t["T"] for t in size_types), max(t["T"] for t in size_types)

D_MEAN, D_SD = 11.66 / math.pi, 1.10 / math.pi      # діаметр із обхвату (Veale 2015)
L_LO, L_HI = round(UA_MEAN - 3 * SD_L, 1), round(UA_MEAN + 3 * SD_L, 1)
OFFSETS = [0.3, -0.3, 0.6, -0.6, 0.9, -0.9]          # зсуви для карт із позиченим фото, см

# Вага форми: наскільки така форма звична в житті (1 — звичайна). Рішення на затвердження.
SHAPE_W = dict(mini=1.0, stocky=1.0, classic=1.0, long=1.0, giant=1.0, smile=0.8, wave=0.6, droop=0.6, curl=0.35)

# ── 1. Розміри ─────────────────────────────────────────────────────────────────
rows = {}
borrowed_by_type = defaultdict(list)
for c in CARDS:
    t = TBY[c["type"]]
    if c["source"] == "photo":
        Lk, Tk = M[c["index"]]["L"], M[c["index"]]["T"]
    else:
        Lk, Tk = t["L"], t["T"]
        borrowed_by_type[c["type"]].append(c["index"])
    rows[c["index"]] = dict(index=c["index"], name=c["name"], name_uk=c["name_uk"], archetype=c["archetype"],
                            type=c["type"], type_name=t["name"], source=c["source"],
                            L=UA_MEAN + SD_L * _z(Lk, STD["L"], LMIN, LMAX),
                            D=D_MEAN + D_SD * _z(Tk, STD["T"], TMIN, TMAX))
for code, ids in borrowed_by_type.items():
    for k, i in enumerate(sorted(ids)):
        off = OFFSETS[k % len(OFFSETS)]
        rows[i]["L"] = min(max(rows[i]["L"] + off, L_LO + 0.1), L_HI - 0.1)
        rows[i]["D"] += 0.1 if off > 0 else -0.1

# Унікальний РОЗМІР (пара довжина + товщина), крок 0,1 см.
# Чому не унікальна довжина: вище стандарту 58 карт, а місць по 0,1 см від 14,3 до 19,2 см — лише 50;
# унікальні довжини зсунули б усе вгору (у середньому на 0,8 см, максимум до 20,1 см) і змінили б шанси.
# Стандартна карта (еталон виду «Класичний») — рівно 14,2 см. При збігу пари спершу зсуваємо товщину на ±0,1,
# потім довжину на ±0,1.
D_LO, D_HI = round(D_MEAN - 3 * D_SD, 1), round(D_MEAN + 3 * D_SD, 1)
for r in rows.values():
    r["L"] = round(min(max(r["L"], L_LO), L_HI), 1)
    r["D"] = round(min(max(r["D"], D_LO), D_HI), 1)
rows[STD["ref"]]["L"] = UA_MEAN
used = set()
order = sorted(rows.values(), key=lambda r: (r["index"] != STD["ref"], r["source"] != "photo", r["index"]))
for r in order:
    L0, D0 = r["L"], r["D"]
    cands = [(L0, D0)]
    for k in range(1, 6):
        cands += [(L0, round(D0 + 0.1 * k, 1)), (L0, round(D0 - 0.1 * k, 1))]
    for k in range(1, 6):
        cands += [(round(L0 + 0.1 * k, 1), D0), (round(L0 - 0.1 * k, 1), D0)]
    for L_, D_ in cands:
        if L_LO <= L_ <= L_HI and D_LO <= D_ <= D_HI and (L_, D_) not in used:
            r["L"], r["D"] = L_, D_
            break
    else:
        raise SystemExit(f"не знайшлося вільного розміру для карти {r['index']}")
    used.add((r["L"], r["D"]))
    r["zL"] = (r["L"] - UA_MEAN) / SD_L
assert len(used) == 78, "розміри (довжина + товщина) мають бути унікальні"
assert all(abs(r["L"] * 10 - round(r["L"] * 10)) < 1e-9 and abs(r["D"] * 10 - round(r["D"] * 10)) < 1e-9 for r in rows.values()), "крок 0,1 см"


def hands_len(L):
    if L < 11.0: return "поміщається в одній долоні"
    if L < 15.0: return "якраз на дві долоні"
    if L < 17.5: return "дві долоні — і ще лишається"
    return "рук не вистачить — доведеться позичати"


def hands_thick(D):
    if D < 3.3: return "пальці зімкнуться з запасом"
    if D < 4.0: return "пальці якраз зімкнуться"
    if D < 4.5: return "пальці ледь зійдуться"
    return "пальці не зійдуться"


# ── 2. Шанси першої карти ─────────────────────────────────────────────────────
def probs(tau):
    w = {i: math.exp(-r["zL"] ** 2 / (2 * tau ** 2)) * SHAPE_W[r["archetype"]] for i, r in rows.items()}
    s = sum(w.values())
    return {i: v / s for i, v in w.items()}


def by_arch(p):
    out = defaultdict(float)
    for i, v in p.items():
        out[rows[i]["archetype"]] += v
    return out


def phi(x):
    return 0.5 * (1 + math.erf(x / math.sqrt(2)))


HALF = 0.05  # «напівобрізаний» — жартівлива категорія, сталі 5%
CONTINENTS = (("Europe", "Європа"), ("Asia", "Азія"), ("Africa", "Африка"),
              ("North America", "Північна Америка"), ("South America", "Південна Америка"))


def card2_table():
    """частка обрізаних (реальна) і наші шанси трьох станів для кожного варіанту відповіді"""
    cc = list(csv.DictReader(open(os.path.join(root, "data", "circumcision.csv"))))
    pop, cut, n = defaultdict(float), defaultdict(float), defaultdict(int)
    for r in cc:
        p_, m_ = float(r["population_2023"]), float(r["mc_percent"]) / 100
        pop[r["continent"]] += p_; cut[r["continent"]] += p_ * m_; n[r["continent"]] += 1
    out = {"Україна (за замовчуванням)": dict(mc=0.023, countries=1, pop=37.7e6)}
    for k, uk in CONTINENTS:
        out[uk] = dict(mc=cut[k] / pop[k], countries=n[k], pop=pop[k])
    for v in out.values():
        v.update(uncut=(1 - v["mc"]) * (1 - HALF), cut=v["mc"] * (1 - HALF), half=HALF)
    return out


if __name__ == "__main__":
    if len(sys.argv) > 3 and sys.argv[3] == "scan":
        for tau in (1.0, 1.2, 1.4, 1.5, 1.6, 1.8, 2.0, 99):
            a = by_arch(probs(tau))
            print(f"tau={tau:4}: " + " ".join(f"{k}={100 * a[k]:.1f}%" for k in ORDER[1:]))
        sys.exit()
    P = probs(TAU)
    for i, r in rows.items():
        r["p"] = P[i]
        r["hands_len"], r["hands_thick"] = hands_len(r["L"]), hands_thick(r["D"])
    card2 = card2_table()
    json.dump(dict(tau=TAU, shape_w=SHAPE_W, cards=[rows[i] for i in range(78)], card2=card2,
                   standard=dict(L=UA_MEAN, D=round(D_MEAN, 2))),
              open(os.path.join(root, "out", "oracle-base.json"), "w"), ensure_ascii=False, indent=1)
    a = by_arch(P)
    print("TAU", TAU, "| archetypes:", " ".join(f"{k}={100 * a[k]:.1f}%" for k in ORDER[1:]))
    big = [r for r in rows.values() if r["archetype"] == "giant"]
    mini = [r for r in rows.values() if r["archetype"] == "mini"]
    print("real giant share (L>=%.1f): %.2f%%" % (min(r['L'] for r in big), 100 * (1 - phi((min(r['L'] for r in big) - UA_MEAN) / SD_L))))
    print("real mini share (L<=%.1f): %.2f%%" % (max(r['L'] for r in mini), 100 * phi((max(r['L'] for r in mini) - UA_MEAN) / SD_L)))
    print("card2:", {k: {kk: round(100 * vv, 1) for kk, vv in v.items() if kk in ("mc", "uncut", "cut", "half")} for k, v in card2.items()})
