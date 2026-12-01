"""Початковий експорт бази Banana Tarot у код сайту: lib/banana-tarot/base.json.

Після експорту base.json — ДЖЕРЕЛО ПРАВДИ, його правлять вручну за результатами практики.
Тому скрипт НЕ перезаписує наявний файл без --force (інакше зітре ручні правки).
Джерела: out/oracle-base.json (_scripts/oracle_logic.py), out/banana-cards.json, data/circumcision.csv.
Запуск: python3 _scripts/export_base.py <banana_dir> <repo_root> [--force]
"""
import json, os, sys

sys.path.insert(0, os.path.dirname(__file__))
root, repo = sys.argv[1], sys.argv[2]
force = "--force" in sys.argv
dest = os.path.join(repo, "lib", "banana-tarot", "base.json")
if os.path.exists(dest) and not force:
    sys.exit(f"{dest} вже існує — його правлять вручну. Перезапис лише з --force.")

sys.argv = [sys.argv[0], root, "1.3"]  # τ = 1,3: затверджені частки (Гігант ≈1,8%, Міні ≈5,8%)
import oracle_logic as OL  # noqa: E402  (рахує розміри при імпорті)

cards_meta = {c["index"]: c for c in json.load(open(os.path.join(root, "out", "banana-cards.json")))["cards"]}
types = json.load(open(os.path.join(root, "out", "banana-cards.json")))["types"]

# Стан для другої карти — за сюжетом карти (перша версія, правиться в base.json):
# uncut — закрите/покрите/приховане; cut — оголене/відкрите/«ріже»; half — напівприкрите/баланс/навпіл.
CARD2 = {}
for i in (0, 2, 3, 4, 7, 9, 12, 18, 23, 24, 28, 30, 31, 35, 39, 40, 41, 43, 47, 48, 49, 53, 55, 58,
          64, 66, 67, 68, 70, 71, 72, 73, 74, 75, 76, 77):
    CARD2[i] = "uncut"
for i in (1, 5, 6, 13, 15, 16, 17, 19, 20, 22, 25, 27, 29, 33, 36, 38, 44, 45, 50, 52, 54, 59, 60, 61, 62, 63):
    CARD2[i] = "cut"
for i in (8, 10, 11, 14, 21, 26, 32, 34, 37, 42, 46, 51, 56, 57, 65, 69):
    CARD2[i] = "half"
assert sorted(CARD2) == list(range(78)), set(range(78)) - set(CARD2)

REGION_KEYS = {"Україна (за замовчуванням)": ("UA", "Україна"), "Європа": ("EU", "Європа"), "Азія": ("AS", "Азія"),
               "Африка": ("AF", "Африка"), "Північна Америка": ("NA", "Північна Америка"),
               "Південна Америка": ("SA", "Південна Америка")}
c2 = OL.card2_table()

base = {
    "version": 1,
    "updated": "2026-12-01",
    "about": ("База Banana Tarot. Правиться вручну за результатами практики; код читає її як є. "
              "Розміри карт (пара довжина + товщина) мають лишатися різними, крок 0,1 см; шанси рахуються з параметрів draw (τ і ваги форми) та weight карти. Перевірка після правок — npm test."),
    "standard": {
        "lengthCm": OL.UA_MEAN, "lengthSdCm": OL.SD_L,
        "thicknessCm": round(OL.D_MEAN, 2), "thicknessSdCm": round(OL.D_SD, 3),
        "source": "довжина — українські джерела (14,2 см); SD довжини й обхват 11,66 см (SD 1,10) — Veale et al., BJU Int 2015",
    },
    "draw": {
        "tau": OL.TAU,
        "tauHelp": "розмʼякшення нормального розподілу: 1 — як у житті, більше — частіше крайні розміри",
        "shapeWeights": OL.SHAPE_W,
    },
    "hands": {
        "length": [{"maxCm": 10.9, "key": "one_palm"}, {"maxCm": 14.9, "key": "two_palms"},
                   {"maxCm": 17.4, "key": "two_palms_plus"}, {"maxCm": None, "key": "not_enough_hands"}],
        "thickness": [{"maxCm": 3.2, "key": "fingers_close_easily"}, {"maxCm": 3.9, "key": "fingers_just_close"},
                      {"maxCm": 4.4, "key": "fingers_barely_meet"}, {"maxCm": None, "key": "fingers_dont_meet"}],
    },
    "card2": {
        "halfShare": OL.HALF,
        "defaultRegion": "UA",
        "source": "Morris et al. 2016 (Erratum, PMC4820865), зважено за населенням World Bank 2023; сирі дані — banana/data/circumcision.csv",
        "regions": {REGION_KEYS[k][0]: {"label": REGION_KEYS[k][1], "circumcisedShare": round(v["mc"], 4),
                                        "countries": v["countries"]} for k, v in c2.items()},
    },
    "archetypes": [{"key": k, "num": OL.ORDER.index(k), "labelUk": OL.A[k]["uk"],
                    **({"separate": True} if k == "cut" else {})} for k in OL.ORDER],
    "types": [{"code": t["code"], "archetype": t["archetype"], "nameUk": t["name"]} for t in types],
    "cards": [
        {
            "index": r["index"],
            "name": r["name"],
            "archetype": r["archetype"],
            "type": r["type"],
            "lengthCm": r["L"],
            "thicknessCm": r["D"],
            "photo": cards_meta[r["index"]]["image_from"],
            "card2": CARD2[r["index"]],
            "weight": 1,
        }
        for r in (OL.rows[i] for i in range(78))
    ],
}
os.makedirs(os.path.dirname(dest), exist_ok=True)
with open(dest, "w") as f:
    json.dump(base, f, ensure_ascii=False, indent=2)
    f.write("\n")
from collections import Counter
print("written", dest, "| cards", len(base["cards"]), "| card2", Counter(CARD2.values()))
