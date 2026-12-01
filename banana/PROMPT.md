# Промт для генерації реальних бананів (альтернатива фото тренду)
`згенеровано _scripts/prompt_doc.py — правити скрипт, а не цей файл`

Мета: отримати власні фото бананів, максимально схожі на наші (форма, товщина, вигин), щоб замінити фото тренду і догенерувати відсутні види (архетип 0: необрізаний / обрізаний). Промти англійською: так їх найкраще розуміють усі моделі (Midjourney, GPT Image / DALL·E, Flux, Stable Diffusion, Imagen, Ideogram).

## 1. Шкала розмірів: статистика → стандарт → відхилення (реалістична)

| Що | Значення | Джерело |
|---|---|---|
| Середня довжина в ерекції, Україна | **14,2 см** — беремо за стандарт | українські сайти з посиланням на міжнародні компіляції; окремого наукового дослідження для України немає ([nfront](https://nfront.org.ua/?p=44429), [fair.org.ua](https://www.fair.org.ua/serednij-rozmir-chlena-v-ukrayini-naukovi-dani-ta-realnist-2026/)) |
| Наукова світова оцінка | 13,12 см (SD 1,66), обхват 11,66 см (SD 1,10) | Veale et al., BJU International, 2015 — систематичний огляд, до 15 521 чоловіка ([PubMed](https://pubmed.ncbi.nlm.nih.gov/25487360/)) |

- **Стандартний банан = вид 3.2 «Класичний»** (архетип «Золота середина») = середній розмір: **14,2 см** завдовжки, 2,9 см завтовшки. Товщина стандарту — як у нашого стандартного банана, щоб він лишався впізнаваним бананом.
- **Реалістична шкала (рішення власника 2026-11-30)** — відхилення від стандарту як у статистиці:
  - довжина: найменший цілий банан («Мізинчик») = −3 SD = **9,2 см**, найбільший («Рекордсмен») = +3 SD = **19,2 см** (SD = 1,66 см); між ними — пропорційно довжині з наших фото, порядок видів той самий;
  - товщина: від −3 до +3 SD мінливості обхвату (±28% від стандарту): 2,1–3,8 см;
  - у межах ±3 SD — 99,7% чоловіків, тож крайні види рідкісні, але реальні.
- **Форма** кожного виду (вигин, профіль, шийка, особливості) — як на нашому фото. Співвідношення довжини до товщини стало помірнішим (3,4–6,2 замість 2,4–11,4 на фото тренду): найтонші й найпухкіші види тепер ближчі до звичайного банана.
- Якщо замість української цифри взяти наукову 13,12 см, усі довжини зменшаться на 1,1 см; відносні розміри й промти лишаться ті самі.

**Як тримати пропорції між видами.** Модель не міряє сантиметри точно. Тому кожен банан генеруємо великим у кадрі (≈75% ширини — більше деталей для вирізання), а точний розмір відносно стандарту задає наш скрипт: вирізає банан і масштабує до цільової довжини з таблиці. Від промту потрібні правильна форма, вигин і співвідношення довжини до товщини (Д:Т).

| Код | Вид | Довжина, см | Товщина, см | ×довжина | ×товщина | Д:Т | Відхилення довжини, SD |
|---|---|---|---|---|---|---|---|
| 0.1 | Необрізаний *(як стандарт)* | 14,2 | 2,9 | ×1,00 | ×1,00 | 4,8 | 0 |
| 0.2 | Обрізаний *(як стандарт)* | 14,2 | 2,9 | ×1,00 | ×1,00 | 4,8 | 0 |
| 1.1 | Мізинчик | 9,2 | 2,3 | ×0,65 | ×0,79 | 4,0 | −3,0 |
| 1.2 | Ріжок | 9,7 | 2,1 | ×0,68 | ×0,72 | 4,6 | −2,7 |
| 1.3 | Бочечка | 9,8 | 2,9 | ×0,69 | ×0,98 | 3,4 | −2,6 |
| 1.4 | Напівдужка | 10,2 | 2,5 | ×0,72 | ×0,84 | 4,2 | −2,4 |
| 1.5 | Дужка | 10,4 | 2,4 | ×0,73 | ×0,81 | 4,3 | −2,3 |
| 1.6 | Пухляш | 10,9 | 3,0 | ×0,77 | ×1,02 | 3,6 | −2,0 |
| 2.1 | Короткий товстун | 13,5 | 3,4 | ×0,95 | ×1,15 | 4,0 | −0,4 |
| 2.2 | Грушка | 14,1 | 3,3 | ×1,00 | ×1,11 | 4,3 | 0 |
| 2.3 | Грушка-хвилька | 14,3 | 3,3 | ×1,01 | ×1,11 | 4,4 | 0 |
| 2.4 | Бочка | 14,5 | 3,8 | ×1,02 | ×1,28 | 3,8 | +0,2 |
| 3.1 | Малий класичний | 13,2 | 2,7 | ×0,93 | ×0,90 | 5,0 | −0,6 |
| 3.2 | Класичний **(стандарт)** | 14,2 | 2,9 | ×1,00 | ×1,00 | 4,8 | 0 |
| 3.3 | Стрункий | 14,5 | 2,9 | ×1,02 | ×0,98 | 5,0 | +0,2 |
| 3.4 | Пологий | 14,6 | 3,1 | ×1,03 | ×1,05 | 4,7 | +0,3 |
| 3.5 | Повний | 15,1 | 3,4 | ×1,07 | ×1,14 | 4,5 | +0,6 |
| 4.1 | Похилений | 14,2 | 3,0 | ×1,00 | ×1,03 | 4,7 | 0 |
| 5.1 | Гачок | 15,1 | 3,4 | ×1,07 | ×1,17 | 4,4 | +0,6 |
| 5.2 | Равлик | 15,2 | 3,4 | ×1,07 | ×1,16 | 4,5 | +0,6 |
| 5.3 | Знак питання | 15,2 | 3,3 | ×1,07 | ×1,12 | 4,6 | +0,6 |
| 5.4 | Кільце | 16,5 | 3,2 | ×1,16 | ×1,08 | 5,2 | +1,4 |
| 5.5 | Кочерга | 16,7 | 3,2 | ×1,18 | ×1,08 | 5,2 | +1,5 |
| 6.1 | Зиґзаґ | 15,2 | 3,0 | ×1,07 | ×1,02 | 5,1 | +0,6 |
| 6.2 | Полога хвиля | 16,1 | 3,1 | ×1,13 | ×1,07 | 5,1 | +1,2 |
| 6.3 | Довга хвиля | 17,2 | 3,3 | ×1,21 | ×1,11 | 5,2 | +1,8 |
| 7.1 | Мала усмішка | 15,7 | 3,3 | ×1,10 | ×1,12 | 4,8 | +0,9 |
| 7.2 | Глибока тонка | 15,8 | 3,1 | ×1,11 | ×1,05 | 5,1 | +1,0 |
| 7.3 | Класична усмішка | 16,0 | 3,3 | ×1,13 | ×1,12 | 4,9 | +1,1 |
| 7.4 | Кривенька | 16,5 | 3,4 | ×1,16 | ×1,16 | 4,9 | +1,4 |
| 7.5 | Широка усмішка | 16,6 | 3,3 | ×1,17 | ×1,11 | 5,1 | +1,5 |
| 7.6 | Велика глибока | 16,9 | 3,5 | ×1,19 | ×1,18 | 4,9 | +1,6 |
| 8.1 | Плавний довгий | 16,2 | 3,0 | ×1,14 | ×1,02 | 5,4 | +1,2 |
| 8.2 | Стрункий довгий | 16,3 | 3,0 | ×1,15 | ×1,01 | 5,5 | +1,3 |
| 8.3 | Вигнутий довгий | 16,5 | 3,3 | ×1,16 | ×1,13 | 4,9 | +1,4 |
| 8.4 | Товстий довгий | 16,6 | 3,4 | ×1,17 | ×1,17 | 4,8 | +1,4 |
| 8.5 | Рівний довгий | 17,7 | 3,4 | ×1,24 | ×1,14 | 5,3 | +2,1 |
| 8.6 | Тонкий довгий | 17,7 | 2,9 | ×1,25 | ×1,00 | 6,0 | +2,1 |
| 8.7 | Великий вигнутий | 17,8 | 3,5 | ×1,25 | ×1,20 | 5,0 | +2,2 |
| 9.1 | Гігант класичний | 18,8 | 3,5 | ×1,33 | ×1,18 | 5,4 | +2,8 |
| 9.2 | Гігант рівний | 19,0 | 3,4 | ×1,34 | ×1,16 | 5,6 | +2,9 |
| 9.3 | Гігант тонкий | 19,0 | 3,1 | ×1,34 | ×1,05 | 6,1 | +2,9 |
| 9.4 | Рекордсмен | 19,2 | 3,1 | ×1,35 | ×1,04 | 6,2 | +3,0 |

## 2. Універсальний промт (шаблон)

Підставте значення з таблиці й опис форми з розділу 3. Блоки розміру й форми — найважливіші, не скорочуйте їх.

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ {LENGTH_CM} cm, maximum thickness ≈ {THICKNESS_CM} cm.
- Length-to-thickness ratio ≈ {L_T} : 1 (the length is {L_T} times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): {X_LENGTH}× as long and {X_THICKNESS}× as thick.
- Thickest point at about {THICK_POS}% of the length from the stem; the narrow neck by the stem takes the first {NECK}% of the length.

SHAPE: {SHAPE_DESCRIPTION}
Curvature: {CURVE_WORDS}; total bend of the body ≈ {BEND}°; the straight distance from stem to tip ≈ {CHORD}% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**Negative prompt** (для моделей, що його підтримують; для 0.2 приберіть «peeled banana»):

```text
two bananas, bunch, peeled banana, sliced banana, plastic, toy, fake fruit, wax fruit, clay, sculpture, cartoon, illustration, 3D render, painting, face, eyes, text, watermark, logo, hands, ruler, measuring tape, plate, cropped banana, banana cut off by the frame edge, distorted proportions, unnatural colours, green unripe banana, black overripe banana
```

**Налаштування:** співвідношення сторін 3:2; 4 варіанти на вид; у Midjourney — `--style raw --ar 3:2`; у моделях з «seed» — один seed для всієї серії, щоб світло й фон були однакові.

## 3. Готові промти: 44 (43 види + №44 вʼязка зелених бебі-бананів для попапу)

Кожен промт самодостатній: копіюється цілком, від першого до останнього рядка. Блок **WHAT IT IS** пояснює моделі, що це справжній банан (сорт, анатомія плоду, природна форма), блок **SHAPE** — детальну форму саме цього виду: лише «бананова» геометрія, без порівнянь з іншими предметами (груша, підкова, «усмішка» тощо модель домальовує буквально). Орієнтація — як у силуетах `firefly/guides/` (ніжка ліворуч).

**Почати з пробних** (малий зразок до всієї серії): №14 3.2 «Класичний» — стандарт; №22 5.4 «Кільце» — найскладніша форма; №43 9.4 «Рекордсмен» — найдовший; №44 вʼязка. Якщо банани справжні й форма та — решта.

### 0. Обрізаний чи ні (Cut or Uncut)

**№1 · 0.1 Необрізаний** — шкірка повністю закриває кінчик · фото немає, генеруємо вперше

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 14.2 cm, maximum thickness ≈ 2.9 cm.
- Length-to-thickness ratio ≈ 4.8 : 1 (the length is 4.8 times the thickness).
- This is exactly the standard medium banana of the series (×1.00 length, ×1.00 thickness).
- Thickest point at about 55% of the length from the stem; the narrow neck by the stem takes the first 15% of the length.

SHAPE: the standard medium banana of the series with its peel completely intact: one smooth, even curve whose concave side faces up, both ends slightly raised, a short green-tinged neck at the stem on the left; at the right the peel closes the blossom end completely and finishes in the natural small dark nub.
Curvature: clearly curved, a moderate arc; total bend of the body ≈ 80°; the straight distance from stem to tip ≈ 85% of the length along the curve.
The exposed flesh (if any) is smooth, pale creamy yellow, moist but not glossy; the inside of the peel strips is pale cream.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№2 · 0.2 Обрізаний** — кінчик без шкірки · фото немає, генеруємо вперше

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end (on this banana that end is peeled, see SHAPE). The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 14.2 cm, maximum thickness ≈ 2.9 cm.
- Length-to-thickness ratio ≈ 4.8 : 1 (the length is 4.8 times the thickness).
- This is exactly the standard medium banana of the series (×1.00 length, ×1.00 thickness).
- Thickest point at about 55% of the length from the stem; the narrow neck by the stem takes the first 15% of the length.

SHAPE: the standard medium banana of the series with the peel removed only from the blossom end: the last quarter on the right shows the bare fruit, smooth pale creamy-yellow banana flesh with a neatly rounded end; the peel ends in a clean, slightly jagged edge, and three short peel strips are folded back toward the stem, lying flat on the paper; the rest of the banana keeps its whole yellow peel.
Curvature: clearly curved, a moderate arc; total bend of the body ≈ 80°; the straight distance from stem to tip ≈ 85% of the length along the curve.
The exposed flesh (if any) is smooth, pale creamy yellow, moist but not glossy; the inside of the peel strips is pale cream.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

Negative prompt для цього виду:

```text
two bananas, bunch, sliced banana, plastic, toy, fake fruit, wax fruit, clay, sculpture, cartoon, illustration, 3D render, painting, face, eyes, text, watermark, logo, hands, ruler, measuring tape, plate, cropped banana, banana cut off by the frame edge, distorted proportions, unnatural colours, green unripe banana, black overripe banana
```

### 1. Міні (Mini)

**№3 · 1.1 Мізинчик** — найменший цілий, тонкий, майже прямий · за фото: 9

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 9.2 cm, maximum thickness ≈ 2.3 cm.
- Length-to-thickness ratio ≈ 4.0 : 1 (the length is 4.0 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 0.65× as long and 0.79× as thick.
- Thickest point at about 65% of the length from the stem; the narrow neck by the stem takes the first 35% of the length.

SHAPE: the smallest whole banana of the series, a slim baby (finger) banana: almost straight, lying horizontally, with only a faint upward lift toward the blossom end. A thin green-tinged neck for the first third, then an even slim body, fullest at about two thirds of the length; a small, blunt, rounded blossom end.
Curvature: almost straight; total bend of the body ≈ 20°; the straight distance from stem to tip ≈ 95% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№4 · 1.2 Ріжок** — крихітний, сильно вигнутий · за фото: 51

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 9.7 cm, maximum thickness ≈ 2.1 cm.
- Length-to-thickness ratio ≈ 4.6 : 1 (the length is 4.6 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 0.68× as long and 0.72× as thick.
- Thickest point at about 30% of the length from the stem; the narrow neck by the stem takes the first 15% of the length.

SHAPE: a tiny, slim banana with one strong curve: the stem sits at the lower left, the short plump base lies almost flat, then the body sweeps upward so that the slender blossom end points steeply up at the upper right. Fullest near the base, tapering steadily to a thin end.
Curvature: strongly curved, a deep arc; total bend of the body ≈ 125°; the straight distance from stem to tip ≈ 75% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№5 · 1.3 Бочечка** — короткий, пухкий, прямий · за фото: 7, 67

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 9.8 cm, maximum thickness ≈ 2.9 cm.
- Length-to-thickness ratio ≈ 3.4 : 1 (the length is 3.4 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 0.69× as long and 0.98× as thick.
- Thickest point at about 50% of the length from the stem; the narrow neck by the stem takes the first 25% of the length.

SHAPE: a small, short and very plump banana, lying straight and horizontal and almost symmetrical: fullest exactly in the middle, both ends tapering quickly and evenly, the stem end into a short stubby stalk, the blossom end into a small dark nub. Almost no neck and no bend.
Curvature: almost straight; total bend of the body ≈ 20°; the straight distance from stem to tip ≈ 100% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№6 · 1.4 Напівдужка** — малий, помірний вигин · за фото: 68

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 10.2 cm, maximum thickness ≈ 2.5 cm.
- Length-to-thickness ratio ≈ 4.2 : 1 (the length is 4.2 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 0.72× as long and 0.84× as thick.
- Thickest point at about 75% of the length from the stem; the narrow neck by the stem takes the first 35% of the length.

SHAPE: a small, slim banana with a moderate, even curve, lying on a diagonal: the stem is at the upper left, the body runs down to the lower right and curves gently so its concave side faces up and to the right. Slim neck for the first third, body fullest near the blossom end, which is blunt and rounded.
Curvature: clearly curved, a moderate arc; total bend of the body ≈ 60°; the straight distance from stem to tip ≈ 85% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№7 · 1.5 Дужка** — малий, вигнутий сильніше · за фото: 55

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 10.4 cm, maximum thickness ≈ 2.4 cm.
- Length-to-thickness ratio ≈ 4.3 : 1 (the length is 4.3 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 0.73× as long and 0.81× as thick.
- Thickest point at about 65% of the length from the stem; the narrow neck by the stem takes the first 30% of the length.

SHAPE: a small banana with a deeper curve, lying on a diagonal: a long, thin green-tinged neck at the upper left runs down and bends round into a plump, rounded lower body that ends at the lower right. Clearly more curved than a gentle arc; fullest in the last third, near the blunt blossom end.
Curvature: clearly curved, a moderate arc; total bend of the body ≈ 85°; the straight distance from stem to tip ≈ 85% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№8 · 1.6 Пухляш** — найбільший з міні, товстенький · за фото: 58

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 10.9 cm, maximum thickness ≈ 3.0 cm.
- Length-to-thickness ratio ≈ 3.6 : 1 (the length is 3.6 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 0.77× as long and 1.02× as thick.
- Thickest point at about 55% of the length from the stem; the narrow neck by the stem takes the first 25% of the length.

SHAPE: the largest of the small bananas: short, chubby and nearly straight, lying horizontally, with a slightly flattened underside and a softly domed top. A short neck with a wide, flat brown stalk end on the left; the body gets fuller toward the right and ends in a rounded, blunt blossom end.
Curvature: gently curved; total bend of the body ≈ 25°; the straight distance from stem to tip ≈ 95% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

### 2. Міцняк (The Stocky One)

**№9 · 2.1 Короткий товстун** — короткий, товстий, легкий вигин · за фото: 38

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 13.5 cm, maximum thickness ≈ 3.4 cm.
- Length-to-thickness ratio ≈ 4.0 : 1 (the length is 4.0 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 0.95× as long and 1.15× as thick.
- Thickest point at about 50% of the length from the stem; the narrow neck by the stem takes the first 20% of the length.

SHAPE: a short, thick, chunky banana sloping gently down from the stem at the upper left to the blossom end at the lower right: the top edge is almost straight, the bottom edge is a full, rounded belly. Very short neck, heavy body fullest in the middle, blossom end tapering fairly quickly to a small dark nub.
Curvature: gently curved; total bend of the body ≈ 50°; the straight distance from stem to tip ≈ 90% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№10 · 2.2 Грушка** — шийка й пузце · за фото: 76

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 14.1 cm, maximum thickness ≈ 3.3 cm.
- Length-to-thickness ratio ≈ 4.3 : 1 (the length is 4.3 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.00× as long and 1.11× as thick.
- Thickest point at about 50% of the length from the stem; the narrow neck by the stem takes the first 25% of the length.

SHAPE: a short, heavy banana with a narrow neck and a fat lower body: the green-tinged neck drops steeply from the stem at the upper left, then the banana swells into a bulging, rounded body that rises slightly toward the blossom end on the right. A clear dip on the top edge between the neck and the body.
Curvature: clearly curved, a moderate arc; total bend of the body ≈ 75°; the straight distance from stem to tip ≈ 85% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№11 · 2.3 Грушка-хвилька** — пузце з легкою S-хвилею · за фото: 60

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 14.3 cm, maximum thickness ≈ 3.3 cm.
- Length-to-thickness ratio ≈ 4.4 : 1 (the length is 4.4 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.01× as long and 1.11× as thick.
- Thickest point at about 75% of the length from the stem; the narrow neck by the stem takes the first 25% of the length.

SHAPE: a short, heavy banana with a narrow neck and a soft double curve: the neck at the upper left dips down, then the plump body rises again toward the right, so the top edge shows a shallow dip followed by a gentle rise. Thickest in the last third, ending in a full, blunt, rounded blossom end.
Curvature: gently curved, with an S-shaped double curve; total bend of the body ≈ 40°; the straight distance from stem to tip ≈ 95% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№12 · 2.4 Бочка** — найтовстіший, прямий · за фото: 3

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 14.5 cm, maximum thickness ≈ 3.8 cm.
- Length-to-thickness ratio ≈ 3.8 : 1 (the length is 3.8 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.02× as long and 1.28× as thick.
- Thickest point at about 45% of the length from the stem; the narrow neck by the stem takes the first 15% of the length.

SHAPE: the thickest banana of the series: short, very plump and straight, lying perfectly horizontal. Fullest in the middle, both ends tapering evenly and symmetrically; practically no neck and no bend; the lengthwise ridges of the peel are clearly visible. Solid and heavy.
Curvature: almost straight; total bend of the body ≈ 5°; the straight distance from stem to tip ≈ 100% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

### 3. Золота середина (The Golden Mean)

**№13 · 3.1 Малий класичний** — класичний вигин, менший · за фото: 11

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 13.2 cm, maximum thickness ≈ 2.7 cm.
- Length-to-thickness ratio ≈ 5.0 : 1 (the length is 5.0 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 0.93× as long and 0.90× as thick.
- Thickest point at about 50% of the length from the stem; the narrow neck by the stem takes the first 20% of the length.

SHAPE: a classic banana shape, a little smaller and slimmer than the standard: one even, gentle curve whose concave side faces up, both ends slightly raised, a short green-tinged neck at the stem on the left, fullest in the middle, tapering naturally to a slightly raised blossom end on the right.
Curvature: clearly curved, a moderate arc; total bend of the body ≈ 75°; the straight distance from stem to tip ≈ 90% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№14 · 3.2 Класичний** — класичний вигин · за фото: 14

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 14.2 cm, maximum thickness ≈ 2.9 cm.
- Length-to-thickness ratio ≈ 4.8 : 1 (the length is 4.8 times the thickness).
- This is exactly the standard medium banana of the series (×1.00 length, ×1.00 thickness).
- Thickest point at about 55% of the length from the stem; the narrow neck by the stem takes the first 15% of the length.

SHAPE: THE STANDARD banana of the series, the typical supermarket banana: one even, gentle curve whose concave side faces up, medium thickness, both ends slightly raised, a short green-tinged neck at the stem on the left, fullest just past the middle, natural taper to a slightly raised blossom end on the right.
Curvature: clearly curved, a moderate arc; total bend of the body ≈ 80°; the straight distance from stem to tip ≈ 85% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№15 · 3.3 Стрункий** — класичний, тонший · за фото: 2

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 14.5 cm, maximum thickness ≈ 2.9 cm.
- Length-to-thickness ratio ≈ 5.0 : 1 (the length is 5.0 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.02× as long and 0.98× as thick.
- Thickest point at about 45% of the length from the stem; the narrow neck by the stem takes the first 15% of the length.

SHAPE: a classic banana, noticeably slimmer than the standard: a smooth, even curve whose concave side faces up, both ends lifted, a short slim neck, fullest a little before the middle, then a long, gradual taper to a neat blossom end on the right.
Curvature: clearly curved, a moderate arc; total bend of the body ≈ 70°; the straight distance from stem to tip ≈ 80% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№16 · 3.4 Пологий** — повніший, вигин слабший · за фото: 20

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 14.6 cm, maximum thickness ≈ 3.1 cm.
- Length-to-thickness ratio ≈ 4.7 : 1 (the length is 4.7 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.03× as long and 1.05× as thick.
- Thickest point at about 75% of the length from the stem; the narrow neck by the stem takes the first 20% of the length.

SHAPE: a classic banana, fuller than the standard, with a shallower curve: it lies almost level and the concave side faces up only slightly. Thick, even body that is fullest in the last third toward the blossom end; short neck on the left, softly rounded blossom end on the right.
Curvature: gently curved; total bend of the body ≈ 35°; the straight distance from stem to tip ≈ 90% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№17 · 3.5 Повний** — найбільший класичний, товстий, вигнутий · за фото: 34

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 15.1 cm, maximum thickness ≈ 3.4 cm.
- Length-to-thickness ratio ≈ 4.5 : 1 (the length is 4.5 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.07× as long and 1.14× as thick.
- Thickest point at about 45% of the length from the stem; the narrow neck by the stem takes the first 15% of the length.

SHAPE: the largest classic banana: thick and full-bodied, with a confident, deep curve whose concave side faces up, both ends clearly raised. Plump, rounded belly in the middle, short green-tinged neck at the stem on the left, broad blossom end tapering to a small dark nub on the right.
Curvature: strongly curved, a deep arc; total bend of the body ≈ 80°; the straight distance from stem to tip ≈ 80% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

### 4. Зажурений (The Droop)

**№18 · 4.1 Похилений** — дуга донизу, кінчик звисає · за фото: 12

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 14.2 cm, maximum thickness ≈ 3.0 cm.
- Length-to-thickness ratio ≈ 4.7 : 1 (the length is 4.7 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.00× as long and 1.03× as thick.
- Thickest point at about 55% of the length from the stem; the narrow neck by the stem takes the first 25% of the length.

SHAPE: a drooping banana: from the stem on the left the neck runs almost horizontally to the right, then the body curves over the top (here the concave side faces DOWN) and bends down, so that the second half hangs and the slender blossom end points straight down at the lower right. Even medium thickness.
Curvature: very strongly curved; total bend of the body ≈ 160°; the straight distance from stem to tip ≈ 65% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

### 5. Закрут (The Twist)

**№19 · 5.1 Гачок** — загнутий кінець · за фото: 10

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 15.1 cm, maximum thickness ≈ 3.4 cm.
- Length-to-thickness ratio ≈ 4.4 : 1 (the length is 4.4 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.07× as long and 1.17× as thick.
- Thickest point at about 55% of the length from the stem; the narrow neck by the stem takes the first 20% of the length.

SHAPE: a banana whose stem end is curled back: the thick main body lies straight and horizontal along the bottom, with the blossom end at the right; at the left end the banana bends sharply up and back over itself, so the neck rises and the stem ends above the body, pointing to the right. Thick and solid.
Curvature: very strongly curved; total bend of the body ≈ 130°; the straight distance from stem to tip ≈ 45% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№20 · 5.2 Равлик** — тугий завиток · за фото: 42

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 15.2 cm, maximum thickness ≈ 3.4 cm.
- Length-to-thickness ratio ≈ 4.5 : 1 (the length is 4.5 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.07× as long and 1.16× as thick.
- Thickest point at about 45% of the length from the stem; the narrow neck by the stem takes the first 20% of the length.

SHAPE: a banana curled tightly round on itself: from the stem at the lower left the thick body runs to the right, curves up and round, and comes back over the top, so the blossom end points back toward the stem and only a small gap is left in the middle. It turns through about 240 degrees.
Curvature: curled up on itself; total bend of the body ≈ 240°; the straight distance from stem to tip ≈ 30% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№21 · 5.3 Знак питання** — дуга, кінчик донизу · за фото: 17

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 15.2 cm, maximum thickness ≈ 3.3 cm.
- Length-to-thickness ratio ≈ 4.6 : 1 (the length is 4.6 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.07× as long and 1.12× as thick.
- Thickest point at about 50% of the length from the stem; the narrow neck by the stem takes the first 25% of the length.

SHAPE: a banana with a high, rounded arch: from the stem on the left the body rises up and to the right, curves over the top and comes down the right side, ending with the blossom end pointing straight down and slightly back toward the centre. Fullest at the top of the arch.
Curvature: very strongly curved; total bend of the body ≈ 140°; the straight distance from stem to tip ≈ 45% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№22 · 5.4 Кільце** — замкнене коло · за фото: 29

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 16.5 cm, maximum thickness ≈ 3.2 cm.
- Length-to-thickness ratio ≈ 5.2 : 1 (the length is 5.2 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.16× as long and 1.08× as thick.
- Thickest point at about 60% of the length from the stem; the narrow neck by the stem takes the first 20% of the length.

SHAPE: a banana bent round into an almost complete circle: the stem at the top left and the blossom end at the top right nearly touch, leaving a tiny gap at the top and a round open space in the middle. Even thickness all the way round.
Curvature: curled up on itself; total bend of the body ≈ 270°; the tip almost touches the stem.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№23 · 5.5 Кочерга** — гачок + довгий хвіст (J) · за фото: 30

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 16.7 cm, maximum thickness ≈ 3.2 cm.
- Length-to-thickness ratio ≈ 5.2 : 1 (the length is 5.2 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.18× as long and 1.08× as thick.
- Thickest point at about 25% of the length from the stem; the narrow neck by the stem takes the first 15% of the length.

SHAPE: a banana with a tightly curled stem end and a long straight body: at the left a thick, tight curl bends down from the stem, which sits at the top pointing upward; from the bottom of the curl a long, thin, almost straight body stretches far to the right. Thickest in the curl, tapering steadily to a slender blossom end.
Curvature: very strongly curved; total bend of the body ≈ 110°; the straight distance from stem to tip ≈ 65% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

### 6. Хвиля (The Wave)

**№24 · 6.1 Зиґзаґ** — чітка коротка S · за фото: 13

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 15.2 cm, maximum thickness ≈ 3.0 cm.
- Length-to-thickness ratio ≈ 5.1 : 1 (the length is 5.1 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.07× as long and 1.02× as thick.
- Thickest point at about 75% of the length from the stem; the narrow neck by the stem takes the first 15% of the length.

SHAPE: a banana with a distinct short S-curve: from the stem at the lower left the body runs right and slightly down, then rises steeply through the middle, then levels off again at the upper right. One clear dip and one clear rise; even, fairly slim body, slightly fuller toward the blossom end.
Curvature: clearly curved, a moderate arc, with an S-shaped double curve; total bend of the body ≈ 15°; the straight distance from stem to tip ≈ 85% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№25 · 6.2 Полога хвиля** — ледь хвилястий · за фото: 5

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 16.1 cm, maximum thickness ≈ 3.1 cm.
- Length-to-thickness ratio ≈ 5.1 : 1 (the length is 5.1 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.13× as long and 1.07× as thick.
- Thickest point at about 25% of the length from the stem; the narrow neck by the stem takes the first 15% of the length.

SHAPE: a long banana with a faint wave: lying almost straight and horizontal, with a very gentle S-curve along its length (a slight dip in the first half, a slight rise toward the blossom end). Slim, even thickness, fullest in the first third; short neck, neat blossom end.
Curvature: gently curved; total bend of the body ≈ 40°; the straight distance from stem to tip ≈ 95% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№26 · 6.3 Довга хвиля** — довгий, чітка S · за фото: 27

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 17.2 cm, maximum thickness ≈ 3.3 cm.
- Length-to-thickness ratio ≈ 5.2 : 1 (the length is 5.2 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.21× as long and 1.11× as thick.
- Thickest point at about 25% of the length from the stem; the narrow neck by the stem takes the first 15% of the length.

SHAPE: a long banana with a clear, relaxed S-curve: from the stem on the left it dips down, rises again to its highest point at about two thirds of the length, then the blossom end turns slightly down on the right. Medium thickness, fullest in the first third, long gradual taper.
Curvature: clearly curved, a moderate arc, with an S-shaped double curve; total bend of the body ≈ 5°; the straight distance from stem to tip ≈ 90% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

### 7. Усмішка (The Smile)

**№27 · 7.1 Мала усмішка** — дуга, менша · за фото: 21

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 15.7 cm, maximum thickness ≈ 3.3 cm.
- Length-to-thickness ratio ≈ 4.8 : 1 (the length is 4.8 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.10× as long and 1.12× as thick.
- Thickest point at about 50% of the length from the stem; the narrow neck by the stem takes the first 15% of the length.

SHAPE: a banana with a regular, even curve whose concave side faces up, both ends rising evenly; medium thickness, fullest at the lowest point of the curve. Slightly shorter than the other bananas of this group; short green-tinged neck on the left, raised blossom end on the right.
Curvature: strongly curved, a deep arc; total bend of the body ≈ 100°; the straight distance from stem to tip ≈ 80% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№28 · 7.2 Глибока тонка** — глибока U, тонший · за фото: 48

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 15.8 cm, maximum thickness ≈ 3.1 cm.
- Length-to-thickness ratio ≈ 5.1 : 1 (the length is 5.1 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.11× as long and 1.05× as thick.
- Thickest point at about 35% of the length from the stem; the narrow neck by the stem takes the first 15% of the length.

SHAPE: a banana with a deep curve, slimmer than the others of this group: both ends rise high and point almost straight upward, nearly parallel. Slender, even body, fullest in the first third; neat stalk at the upper left, slim blossom end at the upper right.
Curvature: very strongly curved; total bend of the body ≈ 130°; the straight distance from stem to tip ≈ 60% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№29 · 7.3 Класична усмішка** — рівна симетрична дуга · за фото: 37, 8

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 16.0 cm, maximum thickness ≈ 3.3 cm.
- Length-to-thickness ratio ≈ 4.9 : 1 (the length is 4.9 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.13× as long and 1.12× as thick.
- Thickest point at about 50% of the length from the stem; the narrow neck by the stem takes the first 15% of the length.

SHAPE: a banana with a perfectly symmetrical deep curve whose concave side faces up: both ends rise evenly to the same height. Medium thickness, fullest at the lowest point; short neck on the left, raised blossom end on the right.
Curvature: strongly curved, a deep arc; total bend of the body ≈ 115°; the straight distance from stem to tip ≈ 75% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№30 · 7.4 Кривенька** — асиметрична, ніжка догори · за фото: 45

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 16.5 cm, maximum thickness ≈ 3.4 cm.
- Length-to-thickness ratio ≈ 4.9 : 1 (the length is 4.9 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.16× as long and 1.16× as thick.
- Thickest point at about 55% of the length from the stem; the narrow neck by the stem takes the first 20% of the length.

SHAPE: a banana with an asymmetric curve: the stem end on the left climbs steeply on a long green-tinged neck, while the blossom end on the right rises only gently. The lowest, fullest point of the curve sits right of centre. Thick body.
Curvature: strongly curved, a deep arc; total bend of the body ≈ 115°; the straight distance from stem to tip ≈ 75% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№31 · 7.5 Широка усмішка** — довга дуга · за фото: 25

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 16.6 cm, maximum thickness ≈ 3.3 cm.
- Length-to-thickness ratio ≈ 5.1 : 1 (the length is 5.1 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.17× as long and 1.11× as thick.
- Thickest point at about 35% of the length from the stem; the narrow neck by the stem takes the first 10% of the length.

SHAPE: a long banana with a wide, regular curve whose concave side faces up, both ends rising evenly; the curve is wider than it is deep. Medium thickness, fullest in the first third; short neck on the left, tapering blossom end on the right.
Curvature: strongly curved, a deep arc; total bend of the body ≈ 110°; the straight distance from stem to tip ≈ 75% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№32 · 7.6 Велика глибока** — глибока J-дуга з довгою шийкою · за фото: 77

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 16.9 cm, maximum thickness ≈ 3.5 cm.
- Length-to-thickness ratio ≈ 4.9 : 1 (the length is 4.9 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.19× as long and 1.18× as thick.
- Thickest point at about 45% of the length from the stem; the narrow neck by the stem takes the first 25% of the length.

SHAPE: a large banana with a very deep curve: at the left a long neck stands almost upright with the stem at the top; the body sweeps down into a deep, full lowest part and rises again on the right at a gentler angle, the blossom end ending at about half the height of the neck. Thick and big.
Curvature: very strongly curved; total bend of the body ≈ 140°; the straight distance from stem to tip ≈ 60% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

### 8. Довгий (The Long One)

**№33 · 8.1 Плавний довгий** — тонкий, плавна дуга, трохи повніший посередині · за фото: 1

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 16.2 cm, maximum thickness ≈ 3.0 cm.
- Length-to-thickness ratio ≈ 5.4 : 1 (the length is 5.4 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.14× as long and 1.02× as thick.
- Thickest point at about 45% of the length from the stem; the narrow neck by the stem takes the first 15% of the length.

SHAPE: a long, slim banana with a smooth, gentle curve whose concave side faces up, both ends slightly raised; slightly fuller in the middle and tapering gradually to the blossom end. Short neck on the left, neat blossom end on the right.
Curvature: gently curved; total bend of the body ≈ 40°; the straight distance from stem to tip ≈ 95% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№34 · 8.2 Стрункий довгий** — тонкий, рівний по товщині, ніжка й кінчик загнуті · за фото: 24

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 16.3 cm, maximum thickness ≈ 3.0 cm.
- Length-to-thickness ratio ≈ 5.5 : 1 (the length is 5.5 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.15× as long and 1.01× as thick.
- Thickest point at about 40% of the length from the stem; the narrow neck by the stem takes the first 15% of the length.

SHAPE: a long, slim banana of very even thickness along its whole length: the middle is almost straight and level, while the neck on the left and the blossom end on the right each bend upward a little more sharply.
Curvature: gently curved; total bend of the body ≈ 45°; the straight distance from stem to tip ≈ 95% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№35 · 8.3 Вигнутий довгий** — помітний вигин · за фото: 49

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 16.5 cm, maximum thickness ≈ 3.3 cm.
- Length-to-thickness ratio ≈ 4.9 : 1 (the length is 4.9 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.16× as long and 1.13× as thick.
- Thickest point at about 45% of the length from the stem; the narrow neck by the stem takes the first 15% of the length.

SHAPE: a long, fairly thick banana with a noticeable, even curve whose concave side faces up, both ends well raised. Full body, fullest a little before the middle; short neck on the left, tapering blossom end on the right.
Curvature: clearly curved, a moderate arc; total bend of the body ≈ 90°; the straight distance from stem to tip ≈ 85% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№36 · 8.4 Товстий довгий** — товстий, пологий · за фото: 15

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 16.6 cm, maximum thickness ≈ 3.4 cm.
- Length-to-thickness ratio ≈ 4.8 : 1 (the length is 4.8 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.17× as long and 1.17× as thick.
- Thickest point at about 45% of the length from the stem; the narrow neck by the stem takes the first 15% of the length.

SHAPE: a long, thick, heavy banana with only a gentle curve: the concave side faces up slightly, the body is full and even almost to the ends, with a short thick neck on the left and a broad, blunt blossom end on the right.
Curvature: gently curved; total bend of the body ≈ 50°; the straight distance from stem to tip ≈ 90% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№37 · 8.5 Рівний довгий** — довгий, пологий · за фото: 61

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 17.7 cm, maximum thickness ≈ 3.4 cm.
- Length-to-thickness ratio ≈ 5.3 : 1 (the length is 5.3 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.24× as long and 1.14× as thick.
- Thickest point at about 30% of the length from the stem; the narrow neck by the stem takes the first 15% of the length.

SHAPE: a long banana lying on a slight diagonal, rising from the stem at the lower left to the blossom end at the upper right: a distinct small bend at the neck, then an almost straight, uniform, fairly thick body with only a gentle curve; fullest in the first third.
Curvature: gently curved; total bend of the body ≈ 40°; the straight distance from stem to tip ≈ 90% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№38 · 8.6 Тонкий довгий** — дуже тонкий, рівний · за фото: 19

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 17.7 cm, maximum thickness ≈ 2.9 cm.
- Length-to-thickness ratio ≈ 6.0 : 1 (the length is 6.0 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.25× as long and 1.00× as thick.
- Thickest point at about 35% of the length from the stem; the narrow neck by the stem takes the first 10% of the length.

SHAPE: a long, slim banana, almost straight and lying horizontal, with only a faint upward curve at both ends. Very slender and even; short thin neck on the left, fine narrow blossom end on the right.
Curvature: gently curved; total bend of the body ≈ 40°; the straight distance from stem to tip ≈ 95% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№39 · 8.7 Великий вигнутий** — найдовший з довгих, товстий, вигнутий · за фото: 16

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 17.8 cm, maximum thickness ≈ 3.5 cm.
- Length-to-thickness ratio ≈ 5.0 : 1 (the length is 5.0 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.25× as long and 1.20× as thick.
- Thickest point at about 45% of the length from the stem; the narrow neck by the stem takes the first 15% of the length.

SHAPE: the longest of the long bananas: thick and heavy, with a pronounced curve whose concave side faces up; a sturdy neck rises at the stem on the left, the full body dips into a broad curve and the blossom end lifts on the right. Fullest a little before the middle.
Curvature: clearly curved, a moderate arc; total bend of the body ≈ 70°; the straight distance from stem to tip ≈ 85% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

### 9. Гігант (The Giant)

**№40 · 9.1 Гігант класичний** — товстий, пологий · за фото: 18, 22

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 18.8 cm, maximum thickness ≈ 3.5 cm.
- Length-to-thickness ratio ≈ 5.4 : 1 (the length is 5.4 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.33× as long and 1.18× as thick.
- Thickest point at about 30% of the length from the stem; the narrow neck by the stem takes the first 15% of the length.

SHAPE: a giant banana, one of the longest and largest of the series: thick, almost straight, with a gentle, shallow curve along its length and both ends lifted a little. Full body that is fullest in the first third and tapers slowly to the blossom end.
Curvature: almost straight; total bend of the body ≈ 40°; the straight distance from stem to tip ≈ 95% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№41 · 9.2 Гігант рівний** — товстий, майже рівний · за фото: 72

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 19.0 cm, maximum thickness ≈ 3.4 cm.
- Length-to-thickness ratio ≈ 5.6 : 1 (the length is 5.6 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.34× as long and 1.16× as thick.
- Thickest point at about 25% of the length from the stem; the narrow neck by the stem takes the first 15% of the length.

SHAPE: a giant banana, one of the longest and largest of the series: thick and almost straight, a long level body of uniform thickness; only the neck on the left and the blossom end on the right turn upward slightly. Fullest near the stem third.
Curvature: gently curved; total bend of the body ≈ 50°; the straight distance from stem to tip ≈ 95% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№42 · 9.3 Гігант тонкий** — тонкий, рівний · за фото: 4

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 19.0 cm, maximum thickness ≈ 3.1 cm.
- Length-to-thickness ratio ≈ 6.1 : 1 (the length is 6.1 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.34× as long and 1.05× as thick.
- Thickest point at about 40% of the length from the stem; the narrow neck by the stem takes the first 10% of the length.

SHAPE: a giant banana, one of the longest of the series but slimmer than the other giants: long, straight and level, uniform slim thickness from end to end, very short neck, fine blossom end lifted only slightly.
Curvature: almost straight; total bend of the body ≈ 30°; the straight distance from stem to tip ≈ 100% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

**№43 · 9.4 Рекордсмен** — найдовший, тонкий, ледь хвилястий · за фото: 35

```text
Photorealistic studio flat-lay photograph of a single fresh banana, shot straight from above (90° top-down).
Background: seamless matte paper, very light warm white with a faint lilac tint (about #F3F0F5), evenly lit.
Lighting: large soft daylight source from the upper left; a soft natural contact shadow to the lower right; no harsh reflections.
Composition: 3:2 landscape frame; the banana lies flat with the stem end on the LEFT (where the tip goes is described in SHAPE); the whole banana is in frame with about 10% margins and fills about 75% of the frame width (for curled shapes, about 75% of the frame height).

WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, not sculpted, not a toy or a model.
Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.

SIZE AND PROPORTIONS (most important, follow exactly):
- Real-world size: length along the curve ≈ 19.2 cm, maximum thickness ≈ 3.1 cm.
- Length-to-thickness ratio ≈ 6.2 : 1 (the length is 6.2 times the thickness).
- Compared with the standard medium banana of this series (14.2 cm long, 2.9 cm thick): 1.35× as long and 1.04× as thick.
- Thickest point at about 30% of the length from the stem; the narrow neck by the stem takes the first 10% of the length.

SHAPE: the longest banana of the whole series: very long and slim, lying almost straight and horizontal with a barely visible wave along its length; uniform slim body, fullest in the first third, tapering to a fine blossom end.
Curvature: almost straight; total bend of the body ≈ 15°; the straight distance from stem to tip ≈ 100% of the length along the curve.

Surface: ripe bright-yellow peel, a slight green tint on the neck by the stem, small scattered brown sugar spots, a dry brown cut stem, a small dark tip, faint longitudinal ridges, natural matte skin.
Style: high-end commercial food photography, ultra sharp, high detail, true-to-life colours and proportions.
Exactly one banana. No hands, no text, no labels, no other fruit, no props, no ruler.
```

### Попап «ще рано» (вік обранця < 18)

**№44 · Вʼязка молодих зелених бебі-бананів** — одне зображення замість смайлика 🤫 у попапі «Ще рано знати його секрети / Хай дозріває 🌱». Зелені, ще не дозрілі бебі-банани = «хай дозріває»: мʼяко, невинно, без жодних натяків. Кадр **1:1**, вʼязка по центру з рівним запасом — щоб вписати в коло попапу; тло — теплий айворі, як картка попапу (я виріжу його в прозоре). Результат — `firefly/results/underage-bunch.png`.

```text
Photorealistic studio product photograph of one small, young bunch of real baby bananas (finger bananas), completely green and unripe, still weeks away from turning yellow. A gentle, wholesome image that says "too early, still ripening".
WHAT IT IS (it must be a real banana bunch): a real hand of baby bananas exactly as it grows on the banana plant and is sold at a market: six or seven small fruits (fingers), each about 6–8 cm long and slim, growing side by side in one slightly fanned row from a common thick green crown, each joined to the crown by its own short stalk; at the top of the crown a short, freshly cut green stalk with a pale fibrous cut end. Each finger is a real banana in miniature: a softly angular cross-section with faint lengthwise ridges, fullest in the middle, tapering to a blunt blossom end with a tiny dried dark-brown flower remnant.
Colour and surface: every finger is the same fresh leaf-green colour with a soft matte waxy bloom; healthy, clean, unblemished skin; a few fine water droplets, as if just picked.
Arrangement: the bunch rests on its side; the fingers curve gently upward.
Composition: square 1:1 frame, three-quarter view from slightly above (about 30°); the bunch is centred and fills about 65% of the frame, with even margins on all sides so the image can be cropped into a circle.
Background: seamless matte paper in warm ivory (about #FBF7F0), evenly lit, with a soft natural contact shadow under the bunch.
Lighting: large soft daylight source from the upper left, gentle highlights on the waxy skin, no harsh reflections.
Style: high-end commercial food photography, ultra sharp, the whole bunch in focus, true-to-life colours; fresh, tender and innocent mood.
Only the bunch: no other fruit, no hands, no people, no text.
```

Negative prompt для вʼязки:

```text
yellow ripe bananas, brown spots, sugar spots, peeled banana, single banana, large bunch, banana tree, leaves covering the fruit, plastic, toy, fake fruit, wax fruit, cartoon, illustration, 3D render, face, eyes, text, watermark, logo, hands, people, plate, basket, bowl, cropped bunch, bunch cut off by the frame edge, dark background, harsh shadows
```

Налаштування для вʼязки: 1:1; 4 варіанти; у Midjourney — `--style raw --ar 1:1`.

## 4. Як перевірити результат

1. Вибрати з 4 варіантів той, де форма найближча до нашого фото (`out/v1-photo/NN.png`, NN — карта з колонки «за фото»).
2. Співвідношення довжини до товщини (Д:Т) — у межах ±10% від таблиці; вигин — на око як у нашого фото.
3. Справжній банан, а не муляж чи «скульптура»: ребра вздовж шкірки, ніжка зі зрізом, темний кінчик, природні нерівності.
4. Один банан, без рук, тексту й зайвих предметів; фон світлий рівний (вирізається автоматично).
5. Готові фото покласти в папку — я виріжу банани, заміряю і масштабую до цільової довжини (скрипт вирізання треба буде адаптувати під кадр без карти).

