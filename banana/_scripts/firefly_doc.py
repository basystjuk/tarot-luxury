"""Генерує banana/FIREFLY.md — промти й налаштування для Adobe Firefly (Text to Image).

Відмінності від універсального PROMPT.md:
- коротші промти (поле Firefly — 1000–1500 символів залежно від моделі, у моделі власника 1500; ціль — до 1450);
- у кожному промті — що це справжній банан (Кавендиш, ребра шкірки, ніжка зі зрізом, кінчик; форма природна);
- без «негативних» слів (Firefly погано їх розуміє) — описуємо лише те, що має бути в кадрі;
- форму тримає Composition reference: наш власний силует firefly/guides/<код>.png (_scripts/silhouette.py).
Розміри — реалістична шкала (_scripts/scale.py).
Запуск: python3 _scripts/firefly_doc.py <banana_dir>
"""
import json, os, sys

sys.path.insert(0, os.path.dirname(__file__))
from promptlib import SHAPES, geometry, curve_words, r5, BABY_BUNCH_FF
from scale import realistic, UA_MEAN, STANDARD

root = sys.argv[1]
d = json.load(open(os.path.join(root, "out", "banana-cards.json")))
M = {r["index"]: r for r in json.load(open(os.path.join(root, "out", "measure.json")))}
A, ORDER, TYPES = d["archetypes"], d["order"], d["types"]
REAL, T_STD = realistic(TYPES)
STD = next(t for t in TYPES if t["name"] == STANDARD)
ASPECT = json.load(open(os.path.join(root, "firefly", "guides", "_aspect.json")))
LIMIT = 1450  # поле Firefly у моделі власника приймає 1500; блок «справжній банан» додав ≈250 символів
PEELED = {"Обрізаний"}

# Описи форми — ті самі детальні, що й у PROMPT.md (promptlib.SHAPES): з лімітом 1200 вони вміщаються.


def num(x, nd=1):
    return f"{x:.{nd}f}"


def ua(x, nd=1):
    return f"{x:.{nd}f}".replace(".", ",")


def ff_prompt(t):
    base = t if t["ref"] is not None else STD
    g = geometry(M, base["ref"])
    R = REAL[t["code"]]
    shape = SHAPES[t["name"]]
    rel = (" (exactly average size)" if abs(R["LX"] - 1) < 0.005
           else f" ({R['LX']:.2f}× the length of an average {num(UA_MEAN)} cm banana)")
    ends = ", the tip almost touching the stem" if g["chord"] < 0.05 else ""
    nub = "" if t["name"] in PEELED else ", a small dry dark nub at the blossom end"
    flesh = " The exposed flesh is smooth and pale creamy yellow." if t["name"] in PEELED else ""
    p = (f"Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from "
         f"directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, "
         f"and its shape grew this way on the plant, not bent, carved or sculpted. Shape: {shape} Size: about {num(R['L'])} cm "
         f"long and {num(R['T'])} cm thick, {R['LT']:.1f} times longer than it is thick{rel}. Curvature: "
         f"{curve_words(g['chord'], g['s_wave'], t['name'])}, body bent about {r5(g['bend'])}°{ends}. Real banana details: faint "
         f"lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut "
         f"end{nub}, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities.{flesh} Soft diffused "
         f"daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp "
         f"focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.")
    return p


def strength(t):
    return "50–60%" if t["name"] in PEELED else "80–90%"


NUM = {t["code"]: n for n, t in enumerate(TYPES, 1)}  # наскрізний номер: №1 … №43, №44 — вʼязка
prompts = {t["code"]: ff_prompt(t) for t in TYPES}
too_long = {c: len(p) for c, p in prompts.items() if len(p) > LIMIT}
assert not too_long, f"задовгі промти для Firefly: {too_long}"

L = ["# Adobe Firefly: промти й налаштування для реальних бананів",
     "`згенеровано _scripts/firefly_doc.py — правити скрипт, а не цей файл`", "",
     "Те саме, що в `PROMPT.md`, але під Firefly: коротші промти (поле Firefly приймає 1000–1500 символів залежно від моделі; у моделі власника — 1500; "
     f"тут кожен до {LIMIT}), без заборон на кшталт «no hands» (Firefly їх погано розуміє — описуємо лише потрібне) "
     "і з орієнтиром форми для **Composition reference**.", "",
     "## 1. Орієнтири форми (Composition reference)", "",
     f"У `firefly/guides/` лежать {len(TYPES)} силуети — по одному на вид (`0.1.png` … `9.4.png`), і `0-duo.png` — обидва стани архетипу 0 в одному кадрі. Це наш власний малюнок за замірами, "
     "а не фото тренду, тож права на нього чисті (Firefly просить підтвердити права на завантажене зображення). "
     "Силует уже має **реалістичні пропорції**: вигин і профіль — з наших фото, співвідношення довжини до товщини — "
     "за статистичною шкалою. Ніжка ліворуч, банан займає ≈75% кадру.", "",
     "## 2. Налаштування Firefly (Text to Image)", "",
     "| Параметр | Значення |", "|---|---|",
     "| Model | Firefly Image 4 або Image 4 Ultra (більше деталей). Якщо силует ігнорується — перемкнути на **Firefly Image 3**: за відгуками в спільноті Adobe, з ним Composition reference працює стабільніше |",
     "| Content type | **Photo** |",
     "| Aspect ratio | як у списку нижче: **16:9** (Widescreen) для витягнутих, **4:3** (Landscape) для закручених |",
     "| Composition → Reference | завантажити `firefly/guides/<код>.png`; Strength **80–90%** (для 0.2 — **50–60%**, щоб домалювались пелюстки шкірки) |",
     "| Style → Reference | спочатку порожньо. Коли перший банан вийде вдалим — завантажити його як Style reference для всіх наступних (Strength ≈ 40–50%): однакові світло, фон і колір у всій серії |",
     "| Visual intensity | низька, ≈ 20–30% (природний вигляд без «глянцю») |",
     "| Effects / стилі | не вибирати |",
     "| Prompt enhancement | **вимкнути** — інакше Firefly перепише розміри й форму |", "",
     "**Порядок:** вид → силует у Composition → промт → налаштування → Generate (4 варіанти) → вибрати найближчий до силуету "
     "й нашого фото → завантажити в найбільшій роздільності.", "",
     "## 3. Шаблон промту для Firefly", "",
     "```text",
     "Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly "
     "above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape "
     "grew this way on the plant, not bent, carved or sculpted. Shape: {SHAPE} Size: about {LENGTH} cm long and {THICKNESS} cm "
     "thick, {L_T} times longer than it is thick ({X}× the length of an average 14.2 cm banana). Curvature: {CURVE}, body bent "
     "about {BEND}°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short "
     "stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown "
     "sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the "
     "lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an "
     "empty background and fills most of the frame.",
     "```", "",
     f"## 4. Готові промти: {len(TYPES) + 1} ({len(TYPES)} види + №{len(TYPES) + 1} вʼязка зелених бебі-бананів для попапу)", "",
     "Кожен промт копіюється цілком. Він каже Firefly, що це справжній банан (Кавендиш, ребра шкірки, ніжка зі зрізом, кінчик; "
     "форма природна), і детально описує форму виду — лише «банановою» геометрією, без порівнянь з іншими предметами "
     "(їх модель домальовує буквально). Опис звірено з еталонним фото виду; орієнтація — як у силуеті (ніжка ліворуч).", "",
     f"**Почати з пробних** (малий зразок до всієї серії): №{NUM['3.2']} 3.2 «Класичний» — стандарт; №{NUM['5.4']} 5.4 «Кільце» — "
     f"найскладніша форма; №{NUM['9.4']} 9.4 «Рекордсмен» — найдовший; №{len(TYPES) + 1} вʼязка. Якщо банани справжні й форма та — решта.", ""]
for k in ORDER:
    L += [f"### {ORDER.index(k)}. {A[k]['uk']} ({A[k]['en']})", ""]
    for t in [t for t in TYPES if t["archetype"] == k]:
        R = REAL[t["code"]]
        L += [f"**№{NUM[t['code']]} · {t['code']} {t['name']}** — {ua(R['L'])} × {ua(R['T'])} см · Aspect ratio **{ASPECT[t['code']]}** · "
              f"Composition: `firefly/guides/{t['code']}.png`, Strength {strength(t)} · {len(prompts[t['code']])} символів", "",
              "```text", prompts[t["code"]], "```", ""]
L += ["### Попап «ще рано» (вік обранця < 18)", "",
      f"**№{len(TYPES) + 1} · Вʼязка молодих зелених бебі-бананів** — одне зображення замість смайлика 🤫 у попапі «Ще рано знати його "
      "секрети / Хай дозріває 🌱»: зелені, ще не дозрілі бебі-банани = «хай дозріває», мʼяко й невинно. "
      "Aspect ratio **1:1** (Square) · Content type **Photo** · Composition reference — **без нього** · Visual intensity ≈ 30% · "
      f"Prompt enhancement вимкнено · {len(BABY_BUNCH_FF)} символів", "",
      "```text", BABY_BUNCH_FF, "```", "",
      "Вибрати варіант, де вʼязка по центру з рівним запасом (впишеться в коло), усі бананчики зелені й однакові, без жовтизни "
      "й плям. Результат — `firefly/results/underage-bunch.png`: я виріжу тло й поставлю в попап. Розширена версія з negative "
      "prompt — `PROMPT.md`, №44.", ""]

# ── Прості промти для двох видів архетипу 0 ──────────────────────────────────────
BASE_A = ("Photo of a single real, fresh, ripe yellow Cavendish banana, one finger from a supermarket bunch, shot from directly "
          "above, lying flat on seamless off-white paper with a faint lilac tint, stem on the left. A classic medium banana with "
          "an even gentle curve, about 14 cm long and 3 cm thick, with faint lengthwise ridges along the peel and a short stalk "
          "with a dry brown cut end.")
BASE_B = ("Bright yellow peel with tiny brown sugar spots, slightly green neck, dry brown stem. Soft diffused daylight from the "
          "upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life "
          "color; the banana is alone on an empty background and fills most of the frame.")
STATES = {
    "0.1": ("Необрізаний", "The peel is completely intact and closes the tip, with a small dark natural tip."),
    "0.2": ("Обрізаний", "The peel is removed from the tip end only: the last quarter of the banana shows smooth, pale creamy "
                         "flesh with a rounded tip, and three short peel strips are folded back toward the stem, lying flat."),
}
SIMPLE = {c: f"{BASE_A} {txt} {BASE_B}" for c, (_, txt) in STATES.items()}
DUO = ("Photo of two identical real, fresh, ripe yellow Cavendish bananas, shot from directly above, lying flat on seamless off-white paper with a "
       "faint lilac tint, one above the other with clear space between them; both have the same size, the same gentle curve "
       "and the stem on the left. Each is a classic medium banana about 14 cm long and 3 cm thick, with faint lengthwise ridges "
       "along the peel and a short stalk with a dry brown cut end.\n"
       "Top banana: whole, the peel completely intact and closing the tip.\n"
       "Bottom banana: the peel removed from the tip end only; the last quarter shows smooth, pale creamy flesh with a rounded "
       "tip, and three short peel strips are folded back toward the stem, lying flat.\n"
       "Bright yellow peel with tiny brown sugar spots, slightly green necks, dry brown stems. Soft diffused daylight from the "
       "upper left, gentle natural shadows to the lower right. Clean commercial food photography, sharp focus, true-to-life "
       "color; the two bananas are the only objects on an empty background.")
for c, ptxt in list(SIMPLE.items()) + [("duo", DUO), ("bunch", BABY_BUNCH_FF)]:
    assert len(ptxt) <= 1500, (c, len(ptxt))
L += ["## 5. Прості промти для двох видів архетипу 0 (0.1–0.2)", "",
      "Коротка версія без чисел про вигин — для швидкої генерації архетипу 0. Розмір і форма — як у стандарту (3.2 «Класичний»). "
      "«Напівобрізаний» прибрано (рішення власника 2026-12-01).", "",
      "**Варіант А — два банани в одному кадрі** (рекомендую: однакові розмір, світло й колір; потім я розріжу на окремі).",
      "Aspect ratio **4:3**; Composition reference — `firefly/guides/0-duo.png`, Strength 40–50%; "
      f"Prompt enhancement вимкнено · {len(DUO)} символів", "",
      "```text", DUO, "```", "",
      "**Варіант Б — по одному банану** (якщо в одному кадрі стани плутаються). Aspect ratio **16:9**; Composition reference — "
      "`firefly/guides/0.1.png` / `0.2.png`, Strength 50–60%.", ""]
for c, (name, _) in STATES.items():
    L += [f"**{c} {name}** · {len(SIMPLE[c])} символів", "", "```text", SIMPLE[c], "```", ""]
L += ["## 6. Якщо не виходить", "",
      "- **Форма не та** (силует ігнорується): підняти Strength до 100%, перемкнути модель на Firefly Image 3, перегенерувати.",
      "- **Банан затовстий або затонкий**: перегенерувати; орієнтир — співвідношення довжини до товщини з промту (±10%).",
      "- **Вийшов муляж, «скульптура» або інший предмет**: перегенерувати, не скорочуючи блок про справжній банан (Cavendish, ребра, ніжка, кінчик); Visual intensity знизити до 20%.",
      "- **Зайві предмети, руки, кілька бананів**: перегенерувати; не дописувати «no …» — Firefly може, навпаки, їх додати.",
      "- **Попередження про вміст** (малоймовірно для фото бананів): прибрати слово «peeled», лишивши опис «peel removed from the tip».",
      "- **Різне світло в серії**: використати вдалий результат як Style reference (розділ 2).", "",
      "## 7. Куди класти результат", "",
      "`banana/firefly/results/<код>.png` (наприклад, `3.2.png`; кілька варіантів — `3.2-a.png`, `3.2-b.png`); вʼязка для попапу — `underage-bunch.png`. "
      "Далі я виріжу банан, заміряю й масштабую до реалістичної довжини з таблиці.", "",
      "## Джерела", "",
      "- Налаштування Text to Image (Content type, Aspect ratio, Visual intensity, Prompt enhancement): "
      "[Adobe Help](https://helpx.adobe.com/firefly/web/work-with-images/generate-images/generate-images-from-text-descriptions.html)",
      "- Composition reference і Strength: "
      "[Adobe Help](https://helpx.adobe.com/vn_en/firefly/web/work-with-images/generate-images/match-image-composition-to-reference-image.html)",
      "- Ліміт довжини промту (≈1000 символів, за відповіддю в спільноті Adobe; офіційно не задокументовано): "
      "[Adobe Community](https://community.adobe.com/feature-requests-405/p-character-limit-restricts-image-descriptions-merged-thread-1479163/index4.html)",
      "- Composition reference і моделі Image 4 / Image 3 (відгуки користувачів): "
      "[Adobe Community](https://community.adobe.com/bug-reports-403/problems-with-composition-references-not-being-followed-since-the-release-of-model-4-merged-thread-1482968)", ""]
os.makedirs(os.path.join(root, "firefly", "results"), exist_ok=True)
open(os.path.join(root, "FIREFLY.md"), "w").write("\n".join(L) + "\n")
lens = sorted(len(p) for p in prompts.values())
print("FIREFLY.md ok:", len(prompts), "prompts; chars min/max:", lens[0], lens[-1])
