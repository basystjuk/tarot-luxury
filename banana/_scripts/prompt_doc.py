"""Генерує banana/PROMPT.md — універсальний промт для генерації реальних фото бананів
(альтернатива фото тренду) + готові детальні промти для кожного з 43 видів з точними пропорціями
+ промт для попапу «ще рано» (вік обранця < 18): молода зелена вʼязка бебі-бананів.

Шкала: стандартний банан (вид «Класичний») = середній розмір в Україні; решта — у пропорціях
наших фото (заміри out/measure.json, одиниця — ширина карти на фото, «к»).
Запуск: python3 _scripts/prompt_doc.py <banana_dir>
"""
import json, math, os, sys

root = sys.argv[1]
d = json.load(open(os.path.join(root, "out", "banana-cards.json")))
M = {r["index"]: r for r in json.load(open(os.path.join(root, "out", "measure.json")))}
A, ORDER, TYPES = d["archetypes"], d["order"], d["types"]

sys.path.insert(0, os.path.dirname(__file__))
from scale import realistic, UA_MEAN, SD_L, CV_T, Z  # реалістична шкала (рішення власника 2026-11-30)
VEALE_MEAN, VEALE_SD, VEALE_GIRTH, VEALE_GIRTH_SD = 13.12, 1.66, 11.66, 1.10   # Veale et al., BJU Int 2015
STANDARD = "Класичний"
STD = next(t for t in TYPES if t["name"] == STANDARD)
REAL, T_STD_CM = realistic(TYPES)

from promptlib import SHAPES, geometry as _geometry, curve_words, r5, BABY_BUNCH, BABY_BUNCH_NEG, BANANA_REAL, BANANA_REAL_PEELED
assert set(SHAPES) == {t["name"] for t in TYPES}, set(SHAPES) ^ {t["name"] for t in TYPES}


def geometry(idx):
    return _geometry(M, idx)


def cm(x):
    return f"{x:.1f}"


def ua(x, nd=2):
    return f"{x:.{nd}f}".replace(".", ",")


STD_G = geometry(STD["ref"])
NUM = {t["code"]: n for n, t in enumerate(TYPES, 1)}  # наскрізний номер промту: №1 … №43, №44 — вʼязка
rows = []
for t in TYPES:
    base = t if t["ref"] is not None else STD          # архетип 0 — розмір і форма стандарту
    g = geometry(base["ref"])
    R = REAL[t["code"]]
    rows.append(dict(t=t, Lcm=R["L"], Tcm=R["T"], LX=R["LX"], TX=R["TX"], LT=R["LT"], zl=R["zl"], zt=R["zt"], g=g))

STYLE = ("Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, "
         "a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.\n"
         "Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.\n"
         "Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.")

HEAD = ("Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).\n"
        "Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.\n"
        "Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.\n"
        "Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame "
        "with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).")

NEG = ("two bananas, bunch, peeled banana, sliced banana, plastic, toy, fake fruit, wax fruit, clay, sculpture, "
       "cartoon, illustration, 3D render, painting, face, eyes, text, watermark, "
       "logo, hands, ruler, measuring tape, plate, cropped banana, banana cut off by the frame edge, distorted proportions, "
       "unnatural colours, green unripe banana, black overripe banana")
NEG_PEELED = NEG.replace("peeled banana, ", "")
STYLE_PEELED = STYLE.replace(", a small dark tip", "")  # у знятої шкірки кінчик — мʼякоть, без темної цятки


def prompt_for(r):
    t, g = r["t"], r["g"]
    peel = t["archetype"] == "cut"
    size = (f"SIZE AND PROPORTIONS (most important, follow exactly):\n"
            f"- Real-world size: length along the curve ≈ {cm(r['Lcm'])} cm, maximum thickness ≈ {cm(r['Tcm'])} cm.\n"
            f"- Length-to-thickness ratio ≈ {r['LT']:.1f} : 1 (the length is {r['LT']:.1f} times the thickness).\n"
            + (f"- This is exactly the standard medium banana of the series (×1.00 length, ×1.00 thickness).\n"
               if abs(r['LX'] - 1) < 0.005 and abs(r['TX'] - 1) < 0.005 else
               f"- Compared with the standard medium banana of this series ({cm(UA_MEAN)} cm long, {cm(T_STD_CM)} cm thick): "
               f"{r['LX']:.2f}× as long and {r['TX']:.2f}× as thick.\n")
            + 
            f"- Thickest point at about {r5(100 * g['thick_pos'])}% of the length from the stem; the narrow neck by the stem takes "
            f"the first {r5(100 * g['neck'])}% of the length.")
    ends = ("the tip almost touches the stem" if g["chord"] < 0.05 else
            f"the straight distance from stem to tip ≈ {r5(100 * g['chord'])}% of the length along the curve")
    shape = (f"SHAPE: {SHAPES[t['name']]}\n"
             f"Curvature: {curve_words(g['chord'], g['s_wave'], t['name'])}; total bend of the body ≈ {r5(g['bend'])}°; {ends}.")
    if peel:
        shape += "\nThe exposed flesh (if any) is smooth, pale creamy yellow, moist but not glossy; the inside of the peel strips is pale cream."
    style = STYLE_PEELED if t["name"] == "Обрізаний" else STYLE
    real = BANANA_REAL_PEELED if t["name"] == "Обрізаний" else BANANA_REAL
    return HEAD + "\n\n" + real + "\n\n" + size + "\n\n" + shape + "\n\n" + style, (NEG_PEELED if peel and t["name"] != "Необрізаний" else NEG)


L = []
L += ["# Промт для генерації реальних бананів (альтернатива фото тренду)",
      "`згенеровано _scripts/prompt_doc.py — правити скрипт, а не цей файл`", "",
      "Мета: отримати власні фото бананів, максимально схожі на наші (форма, товщина, вигин), щоб замінити фото тренду "
      "і догенерувати відсутні види (архетип 0: необрізаний / обрізаний). Промти англійською: так їх найкраще розуміють усі моделі "
      "(Midjourney, GPT Image / DALL·E, Flux, Stable Diffusion, Imagen, Ideogram).", "",
      "## 1. Шкала розмірів: статистика → стандарт → відхилення (реалістична)", "",
      "| Що | Значення | Джерело |", "|---|---|---|",
      f"| Середня довжина в ерекції, Україна | **{ua(UA_MEAN, 1)} см** — беремо за стандарт | українські сайти з посиланням на міжнародні компіляції; окремого наукового дослідження для України немає ([nfront](https://nfront.org.ua/?p=44429), [fair.org.ua](https://www.fair.org.ua/serednij-rozmir-chlena-v-ukrayini-naukovi-dani-ta-realnist-2026/)) |",
      f"| Наукова світова оцінка | {ua(VEALE_MEAN)} см (SD {ua(VEALE_SD)}), обхват {ua(VEALE_GIRTH)} см (SD {ua(VEALE_GIRTH_SD)}) | Veale et al., BJU International, 2015 — систематичний огляд, до 15 521 чоловіка ([PubMed](https://pubmed.ncbi.nlm.nih.gov/25487360/)) |", "",
      f"- **Стандартний банан = вид {STD['code']} «{STANDARD}»** (архетип «Золота середина») = середній розмір: **{ua(UA_MEAN, 1)} см** завдовжки, "
      f"{ua(T_STD_CM, 1)} см завтовшки. Товщина стандарту — як у нашого стандартного банана, щоб він лишався впізнаваним бананом.",
      "- **Реалістична шкала (рішення власника 2026-11-30)** — відхилення від стандарту як у статистиці:",
      f"  - довжина: найменший цілий банан («Мізинчик») = −3 SD = **{ua(min(r['Lcm'] for r in rows), 1)} см**, найбільший («Рекордсмен») = +3 SD = "
      f"**{ua(max(r['Lcm'] for r in rows), 1)} см** (SD = {ua(SD_L)} см); між ними — пропорційно довжині з наших фото, порядок видів той самий;",
      f"  - товщина: від −3 до +3 SD мінливості обхвату (±{ua(100 * Z * CV_T, 0)}% від стандарту): {ua(min(r['Tcm'] for r in rows), 1)}–{ua(max(r['Tcm'] for r in rows), 1)} см;",
      "  - у межах ±3 SD — 99,7% чоловіків, тож крайні види рідкісні, але реальні.",
      f"- **Форма** кожного виду (вигин, профіль, шийка, особливості) — як на нашому фото. Співвідношення довжини до товщини стало помірнішим "
      f"({ua(min(r['LT'] for r in rows), 1)}–{ua(max(r['LT'] for r in rows), 1)} замість 2,4–11,4 на фото тренду): найтонші й найпухкіші види тепер ближчі до звичайного банана.",
      "- Якщо замість української цифри взяти наукову 13,12 см, усі довжини зменшаться на 1,1 см; відносні розміри й промти лишаться ті самі.", "",
      "**Як тримати пропорції між видами.** Модель не міряє сантиметри точно. Тому кожен банан генеруємо великим у кадрі "
      "(≈75% ширини — більше деталей для вирізання), а точний розмір відносно стандарту задає наш скрипт: вирізає банан "
      "і масштабує до цільової довжини з таблиці. Від промту потрібні правильна форма, вигин і співвідношення довжини до товщини (Д:Т).", "",
      "| Код | Вид | Довжина, см | Товщина, см | ×довжина | ×товщина | Д:Т | Відхилення довжини, SD |", "|---|---|---|---|---|---|---|---|"]
for r in rows:
    t = r["t"]
    mark = " **(стандарт)**" if t["name"] == STANDARD else (" *(як стандарт)*" if t["ref"] is None else "")
    zs = f"{r['zl']:+.1f}".replace(".", ",").replace("+0,0", "0").replace("-0,0", "0").replace("-", "−")
    L.append(f"| {t['code']} | {t['name']}{mark} | {ua(r['Lcm'], 1)} | {ua(r['Tcm'], 1)} | ×{ua(r['LX'])} | ×{ua(r['TX'])} | {ua(r['LT'], 1)} | {zs} |")
L += ["", "## 2. Універсальний промт (шаблон)", "",
      "Підставте значення з таблиці й опис форми з розділу 3. Блоки розміру й форми — найважливіші, не скорочуйте їх.", "",
      "```text", HEAD, "", BANANA_REAL, "",
      "SIZE AND PROPORTIONS (most important, follow exactly):",
      "- Real-world size: length along the curve ≈ {LENGTH_CM} cm, maximum thickness ≈ {THICKNESS_CM} cm.",
      "- Length-to-thickness ratio ≈ {L_T} : 1 (the length is {L_T} times the thickness).",
      f"- Compared with the standard medium banana of this series ({cm(UA_MEAN)} cm long, {cm(T_STD_CM)} cm thick): {{X_LENGTH}}× as long and {{X_THICKNESS}}× as thick.",
      "- Thickest point at about {THICK_POS}% of the length from the stem; the narrow neck by the stem takes the first {NECK}% of the length.", "",
      "SHAPE: {SHAPE_DESCRIPTION}",
      "Curvature: {CURVE_WORDS}; total bend of the body ≈ {BEND}°; the straight distance from stem to tip ≈ {CHORD}% of the length along the curve.", "",
      STYLE, "```", "",
      "**Negative prompt** (для моделей, що його підтримують; для 0.2 приберіть «peeled banana»):", "",
      "```text", NEG, "```", "",
      "**Налаштування:** співвідношення сторін 3:2; 4 варіанти на вид; у Midjourney — `--style raw --ar 3:2`; "
      "у моделях з «seed» — один seed для всієї серії, щоб світло й фон були однакові.", "",
      f"## 3. Готові промти: {len(rows) + 1} ({len(rows)} види + №{len(rows) + 1} вʼязка зелених бебі-бананів для попапу)", "",
      "Кожен промт самодостатній: копіюється цілком, від першого до останнього рядка. Блок **WHAT IT IS** пояснює моделі, що це "
      "справжній банан (сорт, анатомія плоду, природна форма), блок **SHAPE** — детальну форму саме цього виду: лише «бананова» "
      "геометрія, без порівнянь з іншими предметами (груша, підкова, «усмішка» тощо модель домальовує буквально). Орієнтація — як у "
      "силуетах `firefly/guides/` (ніжка ліворуч).", "",
      f"**Почати з пробних** (малий зразок до всієї серії): №{NUM['3.2']} 3.2 «Класичний» — стандарт; №{NUM['5.4']} 5.4 «Кільце» — "
      f"найскладніша форма; №{NUM['9.4']} 9.4 «Рекордсмен» — найдовший; №{len(rows) + 1} вʼязка. Якщо банани справжні й форма та — решта.", ""]
for k in ORDER:
    ts = [r for r in rows if r["t"]["archetype"] == k]
    L += [f"### {ORDER.index(k)}. {A[k]['uk']} ({A[k]['en']})", ""]
    for r in ts:
        t = r["t"]
        p, neg = prompt_for(r)
        L += [f"**№{NUM[t['code']]} · {t['code']} {t['name']}** — {t['form']}"
              + (f" · за фото: {', '.join(str(i) for i in t['photo_cards'])}" if t["photo_cards"] else " · фото немає, генеруємо вперше"), "",
              "```text", p, "```", ""]
        if neg != NEG:
            L += ["Negative prompt для цього виду:", "", "```text", neg, "```", ""]
L += ["### Попап «ще рано» (вік обранця < 18)", "",
      f"**№{len(rows) + 1} · Вʼязка молодих зелених бебі-бананів** — одне зображення замість смайлика 🤫 у попапі «Ще рано знати його "
      "секрети / Хай дозріває 🌱». Зелені, ще не дозрілі бебі-банани = «хай дозріває»: мʼяко, невинно, без жодних натяків. Кадр **1:1**, "
      "вʼязка по центру з рівним запасом — щоб вписати в коло попапу; тло — теплий айворі, як картка попапу (я виріжу його в прозоре). "
      "Результат — `firefly/results/underage-bunch.png`.", "",
      "```text", BABY_BUNCH, "```", "",
      "Negative prompt для вʼязки:", "", "```text", BABY_BUNCH_NEG, "```", "",
      "Налаштування для вʼязки: 1:1; 4 варіанти; у Midjourney — `--style raw --ar 1:1`.", "",
      "## 4. Як перевірити результат", "",
      "1. Вибрати з 4 варіантів той, де форма найближча до нашого фото (`out/v1-photo/NN.png`, NN — карта з колонки «за фото»).",
      "2. Співвідношення довжини до товщини (Д:Т) — у межах ±10% від таблиці; вигин — на око як у нашого фото.",
      "3. Справжній банан, а не муляж чи «скульптура»: ребра вздовж шкірки, ніжка зі зрізом, темний кінчик, природні нерівності.",
      "4. Один банан, без рук, тексту й зайвих предметів; фон світлий рівний (вирізається автоматично).",
      "5. Готові фото покласти в папку — я виріжу банани, заміряю і масштабую до цільової довжини (скрипт вирізання "
      "треба буде адаптувати під кадр без карти).", ""]
open(os.path.join(root, "PROMPT.md"), "w").write("\n".join(L) + "\n")
print("PROMPT.md ok:", len(rows), "types; standard", UA_MEAN, "x", round(T_STD_CM, 2), "cm")
for r in rows[:4] + rows[13:16] + rows[-4:]:
    print(r["t"]["code"], r["t"]["name"], f"L={r['Lcm']:.1f}cm T={r['Tcm']:.1f}cm x{r['LX']:.2f} bend={r['g']['bend']:.0f} chord={r['g']['chord']:.2f}")
