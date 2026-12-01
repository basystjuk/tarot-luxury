# Adobe Firefly: промти й налаштування для реальних бананів
`згенеровано _scripts/firefly_doc.py — правити скрипт, а не цей файл`

Те саме, що в `PROMPT.md`, але під Firefly: коротші промти (поле Firefly приймає 1000–1500 символів залежно від моделі; у моделі власника — 1500; тут кожен до 1450), без заборон на кшталт «no hands» (Firefly їх погано розуміє — описуємо лише потрібне) і з орієнтиром форми для **Composition reference**.

## 1. Орієнтири форми (Composition reference)

У `firefly/guides/` лежать 43 силуети — по одному на вид (`0.1.png` … `9.4.png`), і `0-duo.png` — обидва стани архетипу 0 в одному кадрі. Це наш власний малюнок за замірами, а не фото тренду, тож права на нього чисті (Firefly просить підтвердити права на завантажене зображення). Силует уже має **реалістичні пропорції**: вигин і профіль — з наших фото, співвідношення довжини до товщини — за статистичною шкалою. Ніжка ліворуч, банан займає ≈75% кадру.

## 2. Налаштування Firefly (Text to Image)

| Параметр | Значення |
|---|---|
| Model | Firefly Image 4 або Image 4 Ultra (більше деталей). Якщо силует ігнорується — перемкнути на **Firefly Image 3**: за відгуками в спільноті Adobe, з ним Composition reference працює стабільніше |
| Content type | **Photo** |
| Aspect ratio | як у списку нижче: **16:9** (Widescreen) для витягнутих, **4:3** (Landscape) для закручених |
| Composition → Reference | завантажити `firefly/guides/<код>.png`; Strength **80–90%** (для 0.2 — **50–60%**, щоб домалювались пелюстки шкірки) |
| Style → Reference | спочатку порожньо. Коли перший банан вийде вдалим — завантажити його як Style reference для всіх наступних (Strength ≈ 40–50%): однакові світло, фон і колір у всій серії |
| Visual intensity | низька, ≈ 20–30% (природний вигляд без «глянцю») |
| Effects / стилі | не вибирати |
| Prompt enhancement | **вимкнути** — інакше Firefly перепише розміри й форму |

**Порядок:** вид → силует у Composition → промт → налаштування → Generate (4 варіанти) → вибрати найближчий до силуету й нашого фото → завантажити в найбільшій роздільності.

## 3. Шаблон промту для Firefly

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: {SHAPE} Size: about {LENGTH} cm long and {THICKNESS} cm thick, {L_T} times longer than it is thick ({X}× the length of an average 14.2 cm banana). Curvature: {CURVE}, body bent about {BEND}°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

## 4. Готові промти: 44 (43 види + №44 вʼязка зелених бебі-бананів для попапу)

Кожен промт копіюється цілком. Він каже Firefly, що це справжній банан (Кавендиш, ребра шкірки, ніжка зі зрізом, кінчик; форма природна), і детально описує форму виду — лише «банановою» геометрією, без порівнянь з іншими предметами (їх модель домальовує буквально). Опис звірено з еталонним фото виду; орієнтація — як у силуеті (ніжка ліворуч).

**Почати з пробних** (малий зразок до всієї серії): №14 3.2 «Класичний» — стандарт; №22 5.4 «Кільце» — найскладніша форма; №43 9.4 «Рекордсмен» — найдовший; №44 вʼязка. Якщо банани справжні й форма та — решта.

### 0. Обрізаний чи ні (Cut or Uncut)

**№1 · 0.1 Необрізаний** — 14,2 × 2,9 см · Aspect ratio **16:9** · Composition: `firefly/guides/0.1.png`, Strength 80–90% · 1290 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: the standard medium banana of the series with its peel completely intact: one smooth, even curve whose concave side faces up, both ends slightly raised, a short green-tinged neck at the stem on the left; at the right the peel closes the blossom end completely and finishes in the natural small dark nub. Size: about 14.2 cm long and 2.9 cm thick, 4.8 times longer than it is thick (exactly average size). Curvature: clearly curved, a moderate arc, body bent about 80°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№2 · 0.2 Обрізаний** — 14,2 × 2,9 см · Aspect ratio **16:9** · Composition: `firefly/guides/0.2.png`, Strength 50–60% · 1391 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: the standard medium banana of the series with the peel removed only from the blossom end: the last quarter on the right shows the bare fruit, smooth pale creamy-yellow banana flesh with a neatly rounded end; the peel ends in a clean, slightly jagged edge, and three short peel strips are folded back toward the stem, lying flat on the paper; the rest of the banana keeps its whole yellow peel. Size: about 14.2 cm long and 2.9 cm thick, 4.8 times longer than it is thick (exactly average size). Curvature: clearly curved, a moderate arc, body bent about 80°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. The exposed flesh is smooth and pale creamy yellow. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

### 1. Міні (Mini)

**№3 · 1.1 Мізинчик** — 9,2 × 2,3 см · Aspect ratio **16:9** · Composition: `firefly/guides/1.1.png`, Strength 80–90% · 1306 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: the smallest whole banana of the series, a slim baby (finger) banana: almost straight, lying horizontally, with only a faint upward lift toward the blossom end. A thin green-tinged neck for the first third, then an even slim body, fullest at about two thirds of the length; a small, blunt, rounded blossom end. Size: about 9.2 cm long and 2.3 cm thick, 4.0 times longer than it is thick (0.65× the length of an average 14.2 cm banana). Curvature: almost straight, body bent about 20°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№4 · 1.2 Ріжок** — 9,7 × 2,1 см · Aspect ratio **4:3** · Composition: `firefly/guides/1.2.png`, Strength 80–90% · 1277 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a tiny, slim banana with one strong curve: the stem sits at the lower left, the short plump base lies almost flat, then the body sweeps upward so that the slender blossom end points steeply up at the upper right. Fullest near the base, tapering steadily to a thin end. Size: about 9.7 cm long and 2.1 cm thick, 4.6 times longer than it is thick (0.68× the length of an average 14.2 cm banana). Curvature: strongly curved, a deep arc, body bent about 125°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№5 · 1.3 Бочечка** — 9,8 × 2,9 см · Aspect ratio **16:9** · Composition: `firefly/guides/1.3.png`, Strength 80–90% · 1264 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a small, short and very plump banana, lying straight and horizontal and almost symmetrical: fullest exactly in the middle, both ends tapering quickly and evenly, the stem end into a short stubby stalk, the blossom end into a small dark nub. Almost no neck and no bend. Size: about 9.8 cm long and 2.9 cm thick, 3.4 times longer than it is thick (0.69× the length of an average 14.2 cm banana). Curvature: almost straight, body bent about 20°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№6 · 1.4 Напівдужка** — 10,2 × 2,5 см · Aspect ratio **4:3** · Composition: `firefly/guides/1.4.png`, Strength 80–90% · 1310 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a small, slim banana with a moderate, even curve, lying on a diagonal: the stem is at the upper left, the body runs down to the lower right and curves gently so its concave side faces up and to the right. Slim neck for the first third, body fullest near the blossom end, which is blunt and rounded. Size: about 10.2 cm long and 2.5 cm thick, 4.2 times longer than it is thick (0.72× the length of an average 14.2 cm banana). Curvature: clearly curved, a moderate arc, body bent about 60°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№7 · 1.5 Дужка** — 10,4 × 2,4 см · Aspect ratio **4:3** · Composition: `firefly/guides/1.5.png`, Strength 80–90% · 1300 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a small banana with a deeper curve, lying on a diagonal: a long, thin green-tinged neck at the upper left runs down and bends round into a plump, rounded lower body that ends at the lower right. Clearly more curved than a gentle arc; fullest in the last third, near the blunt blossom end. Size: about 10.4 cm long and 2.4 cm thick, 4.3 times longer than it is thick (0.73× the length of an average 14.2 cm banana). Curvature: clearly curved, a moderate arc, body bent about 85°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№8 · 1.6 Пухляш** — 10,9 × 3,0 см · Aspect ratio **16:9** · Composition: `firefly/guides/1.6.png`, Strength 80–90% · 1283 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: the largest of the small bananas: short, chubby and nearly straight, lying horizontally, with a slightly flattened underside and a softly domed top. A short neck with a wide, flat brown stalk end on the left; the body gets fuller toward the right and ends in a rounded, blunt blossom end. Size: about 10.9 cm long and 3.0 cm thick, 3.6 times longer than it is thick (0.77× the length of an average 14.2 cm banana). Curvature: gently curved, body bent about 25°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

### 2. Міцняк (The Stocky One)

**№9 · 2.1 Короткий товстун** — 13,5 × 3,4 см · Aspect ratio **4:3** · Composition: `firefly/guides/2.1.png`, Strength 80–90% · 1298 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a short, thick, chunky banana sloping gently down from the stem at the upper left to the blossom end at the lower right: the top edge is almost straight, the bottom edge is a full, rounded belly. Very short neck, heavy body fullest in the middle, blossom end tapering fairly quickly to a small dark nub. Size: about 13.5 cm long and 3.4 cm thick, 4.0 times longer than it is thick (0.95× the length of an average 14.2 cm banana). Curvature: gently curved, body bent about 50°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№10 · 2.2 Грушка** — 14,1 × 3,3 см · Aspect ratio **4:3** · Composition: `firefly/guides/2.2.png`, Strength 80–90% · 1286 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a short, heavy banana with a narrow neck and a fat lower body: the green-tinged neck drops steeply from the stem at the upper left, then the banana swells into a bulging, rounded body that rises slightly toward the blossom end on the right. A clear dip on the top edge between the neck and the body. Size: about 14.1 cm long and 3.3 cm thick, 4.3 times longer than it is thick (exactly average size). Curvature: clearly curved, a moderate arc, body bent about 75°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№11 · 2.3 Грушка-хвилька** — 14,3 × 3,3 см · Aspect ratio **16:9** · Composition: `firefly/guides/2.3.png`, Strength 80–90% · 1316 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a short, heavy banana with a narrow neck and a soft double curve: the neck at the upper left dips down, then the plump body rises again toward the right, so the top edge shows a shallow dip followed by a gentle rise. Thickest in the last third, ending in a full, blunt, rounded blossom end. Size: about 14.3 cm long and 3.3 cm thick, 4.4 times longer than it is thick (1.01× the length of an average 14.2 cm banana). Curvature: gently curved, with an S-shaped double curve, body bent about 40°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№12 · 2.4 Бочка** — 14,5 × 3,8 см · Aspect ratio **16:9** · Composition: `firefly/guides/2.4.png`, Strength 80–90% · 1263 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: the thickest banana of the series: short, very plump and straight, lying perfectly horizontal. Fullest in the middle, both ends tapering evenly and symmetrically; practically no neck and no bend; the lengthwise ridges of the peel are clearly visible. Solid and heavy. Size: about 14.5 cm long and 3.8 cm thick, 3.8 times longer than it is thick (1.02× the length of an average 14.2 cm banana). Curvature: almost straight, body bent about 5°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

### 3. Золота середина (The Golden Mean)

**№13 · 3.1 Малий класичний** — 13,2 × 2,7 см · Aspect ratio **16:9** · Composition: `firefly/guides/3.1.png`, Strength 80–90% · 1302 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a classic banana shape, a little smaller and slimmer than the standard: one even, gentle curve whose concave side faces up, both ends slightly raised, a short green-tinged neck at the stem on the left, fullest in the middle, tapering naturally to a slightly raised blossom end on the right. Size: about 13.2 cm long and 2.7 cm thick, 5.0 times longer than it is thick (0.93× the length of an average 14.2 cm banana). Curvature: clearly curved, a moderate arc, body bent about 75°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№14 · 3.2 Класичний** — 14,2 × 2,9 см · Aspect ratio **16:9** · Composition: `firefly/guides/3.2.png`, Strength 80–90% · 1292 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: THE STANDARD banana of the series, the typical supermarket banana: one even, gentle curve whose concave side faces up, medium thickness, both ends slightly raised, a short green-tinged neck at the stem on the left, fullest just past the middle, natural taper to a slightly raised blossom end on the right. Size: about 14.2 cm long and 2.9 cm thick, 4.8 times longer than it is thick (exactly average size). Curvature: clearly curved, a moderate arc, body bent about 80°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№15 · 3.3 Стрункий** — 14,5 × 2,9 см · Aspect ratio **16:9** · Composition: `firefly/guides/3.3.png`, Strength 80–90% · 1253 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a classic banana, noticeably slimmer than the standard: a smooth, even curve whose concave side faces up, both ends lifted, a short slim neck, fullest a little before the middle, then a long, gradual taper to a neat blossom end on the right. Size: about 14.5 cm long and 2.9 cm thick, 5.0 times longer than it is thick (1.02× the length of an average 14.2 cm banana). Curvature: clearly curved, a moderate arc, body bent about 70°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№16 · 3.4 Пологий** — 14,6 × 3,1 см · Aspect ratio **16:9** · Composition: `firefly/guides/3.4.png`, Strength 80–90% · 1268 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a classic banana, fuller than the standard, with a shallower curve: it lies almost level and the concave side faces up only slightly. Thick, even body that is fullest in the last third toward the blossom end; short neck on the left, softly rounded blossom end on the right. Size: about 14.6 cm long and 3.1 cm thick, 4.7 times longer than it is thick (1.03× the length of an average 14.2 cm banana). Curvature: gently curved, body bent about 35°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№17 · 3.5 Повний** — 15,1 × 3,4 см · Aspect ratio **16:9** · Composition: `firefly/guides/3.5.png`, Strength 80–90% · 1289 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: the largest classic banana: thick and full-bodied, with a confident, deep curve whose concave side faces up, both ends clearly raised. Plump, rounded belly in the middle, short green-tinged neck at the stem on the left, broad blossom end tapering to a small dark nub on the right. Size: about 15.1 cm long and 3.4 cm thick, 4.5 times longer than it is thick (1.07× the length of an average 14.2 cm banana). Curvature: strongly curved, a deep arc, body bent about 80°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

### 4. Зажурений (The Droop)

**№18 · 4.1 Похилений** — 14,2 × 3,0 см · Aspect ratio **4:3** · Composition: `firefly/guides/4.1.png`, Strength 80–90% · 1277 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a drooping banana: from the stem on the left the neck runs almost horizontally to the right, then the body curves over the top (here the concave side faces DOWN) and bends down, so that the second half hangs and the slender blossom end points straight down at the lower right. Even medium thickness. Size: about 14.2 cm long and 3.0 cm thick, 4.7 times longer than it is thick (exactly average size). Curvature: very strongly curved, body bent about 160°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

### 5. Закрут (The Twist)

**№19 · 5.1 Гачок** — 15,1 × 3,4 см · Aspect ratio **4:3** · Composition: `firefly/guides/5.1.png`, Strength 80–90% · 1302 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a banana whose stem end is curled back: the thick main body lies straight and horizontal along the bottom, with the blossom end at the right; at the left end the banana bends sharply up and back over itself, so the neck rises and the stem ends above the body, pointing to the right. Thick and solid. Size: about 15.1 cm long and 3.4 cm thick, 4.4 times longer than it is thick (1.07× the length of an average 14.2 cm banana). Curvature: very strongly curved, body bent about 130°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№20 · 5.2 Равлик** — 15,2 × 3,4 см · Aspect ratio **4:3** · Composition: `firefly/guides/5.2.png`, Strength 80–90% · 1285 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a banana curled tightly round on itself: from the stem at the lower left the thick body runs to the right, curves up and round, and comes back over the top, so the blossom end points back toward the stem and only a small gap is left in the middle. It turns through about 240 degrees. Size: about 15.2 cm long and 3.4 cm thick, 4.5 times longer than it is thick (1.07× the length of an average 14.2 cm banana). Curvature: curled up on itself, body bent about 240°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№21 · 5.3 Знак питання** — 15,2 × 3,3 см · Aspect ratio **4:3** · Composition: `firefly/guides/5.3.png`, Strength 80–90% · 1271 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a banana with a high, rounded arch: from the stem on the left the body rises up and to the right, curves over the top and comes down the right side, ending with the blossom end pointing straight down and slightly back toward the centre. Fullest at the top of the arch. Size: about 15.2 cm long and 3.3 cm thick, 4.6 times longer than it is thick (1.07× the length of an average 14.2 cm banana). Curvature: very strongly curved, body bent about 140°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№22 · 5.4 Кільце** — 16,5 × 3,2 см · Aspect ratio **4:3** · Composition: `firefly/guides/5.4.png`, Strength 80–90% · 1265 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a banana bent round into an almost complete circle: the stem at the top left and the blossom end at the top right nearly touch, leaving a tiny gap at the top and a round open space in the middle. Even thickness all the way round. Size: about 16.5 cm long and 3.2 cm thick, 5.2 times longer than it is thick (1.16× the length of an average 14.2 cm banana). Curvature: curled up on itself, body bent about 270°, the tip almost touching the stem. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№23 · 5.5 Кочерга** — 16,7 × 3,2 см · Aspect ratio **16:9** · Composition: `firefly/guides/5.5.png`, Strength 80–90% · 1322 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a banana with a tightly curled stem end and a long straight body: at the left a thick, tight curl bends down from the stem, which sits at the top pointing upward; from the bottom of the curl a long, thin, almost straight body stretches far to the right. Thickest in the curl, tapering steadily to a slender blossom end. Size: about 16.7 cm long and 3.2 cm thick, 5.2 times longer than it is thick (1.18× the length of an average 14.2 cm banana). Curvature: very strongly curved, body bent about 110°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

### 6. Хвиля (The Wave)

**№24 · 6.1 Зиґзаґ** — 15,2 × 3,0 см · Aspect ratio **4:3** · Composition: `firefly/guides/6.1.png`, Strength 80–90% · 1332 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a banana with a distinct short S-curve: from the stem at the lower left the body runs right and slightly down, then rises steeply through the middle, then levels off again at the upper right. One clear dip and one clear rise; even, fairly slim body, slightly fuller toward the blossom end. Size: about 15.2 cm long and 3.0 cm thick, 5.1 times longer than it is thick (1.07× the length of an average 14.2 cm banana). Curvature: clearly curved, a moderate arc, with an S-shaped double curve, body bent about 15°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№25 · 6.2 Полога хвиля** — 16,1 × 3,1 см · Aspect ratio **16:9** · Composition: `firefly/guides/6.2.png`, Strength 80–90% · 1261 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a long banana with a faint wave: lying almost straight and horizontal, with a very gentle S-curve along its length (a slight dip in the first half, a slight rise toward the blossom end). Slim, even thickness, fullest in the first third; short neck, neat blossom end. Size: about 16.1 cm long and 3.1 cm thick, 5.1 times longer than it is thick (1.13× the length of an average 14.2 cm banana). Curvature: gently curved, body bent about 40°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№26 · 6.3 Довга хвиля** — 17,2 × 3,3 см · Aspect ratio **16:9** · Composition: `firefly/guides/6.3.png`, Strength 80–90% · 1315 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a long banana with a clear, relaxed S-curve: from the stem on the left it dips down, rises again to its highest point at about two thirds of the length, then the blossom end turns slightly down on the right. Medium thickness, fullest in the first third, long gradual taper. Size: about 17.2 cm long and 3.3 cm thick, 5.2 times longer than it is thick (1.21× the length of an average 14.2 cm banana). Curvature: clearly curved, a moderate arc, with an S-shaped double curve, body bent about 5°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

### 7. Усмішка (The Smile)

**№27 · 7.1 Мала усмішка** — 15,7 × 3,3 см · Aspect ratio **16:9** · Composition: `firefly/guides/7.1.png`, Strength 80–90% · 1284 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a banana with a regular, even curve whose concave side faces up, both ends rising evenly; medium thickness, fullest at the lowest point of the curve. Slightly shorter than the other bananas of this group; short green-tinged neck on the left, raised blossom end on the right. Size: about 15.7 cm long and 3.3 cm thick, 4.8 times longer than it is thick (1.10× the length of an average 14.2 cm banana). Curvature: strongly curved, a deep arc, body bent about 100°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№28 · 7.2 Глибока тонка** — 15,8 × 3,1 см · Aspect ratio **4:3** · Composition: `firefly/guides/7.2.png`, Strength 80–90% · 1255 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a banana with a deep curve, slimmer than the others of this group: both ends rise high and point almost straight upward, nearly parallel. Slender, even body, fullest in the first third; neat stalk at the upper left, slim blossom end at the upper right. Size: about 15.8 cm long and 3.1 cm thick, 5.1 times longer than it is thick (1.11× the length of an average 14.2 cm banana). Curvature: very strongly curved, body bent about 130°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№29 · 7.3 Класична усмішка** — 16,0 × 3,3 см · Aspect ratio **4:3** · Composition: `firefly/guides/7.3.png`, Strength 80–90% · 1233 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a banana with a perfectly symmetrical deep curve whose concave side faces up: both ends rise evenly to the same height. Medium thickness, fullest at the lowest point; short neck on the left, raised blossom end on the right. Size: about 16.0 cm long and 3.3 cm thick, 4.9 times longer than it is thick (1.13× the length of an average 14.2 cm banana). Curvature: strongly curved, a deep arc, body bent about 115°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№30 · 7.4 Кривенька** — 16,5 × 3,4 см · Aspect ratio **4:3** · Composition: `firefly/guides/7.4.png`, Strength 80–90% · 1240 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a banana with an asymmetric curve: the stem end on the left climbs steeply on a long green-tinged neck, while the blossom end on the right rises only gently. The lowest, fullest point of the curve sits right of centre. Thick body. Size: about 16.5 cm long and 3.4 cm thick, 4.9 times longer than it is thick (1.16× the length of an average 14.2 cm banana). Curvature: strongly curved, a deep arc, body bent about 115°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№31 · 7.5 Широка усмішка** — 16,6 × 3,3 см · Aspect ratio **16:9** · Composition: `firefly/guides/7.5.png`, Strength 80–90% · 1245 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a long banana with a wide, regular curve whose concave side faces up, both ends rising evenly; the curve is wider than it is deep. Medium thickness, fullest in the first third; short neck on the left, tapering blossom end on the right. Size: about 16.6 cm long and 3.3 cm thick, 5.1 times longer than it is thick (1.17× the length of an average 14.2 cm banana). Curvature: strongly curved, a deep arc, body bent about 110°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№32 · 7.6 Велика глибока** — 16,9 × 3,5 см · Aspect ratio **4:3** · Composition: `firefly/guides/7.6.png`, Strength 80–90% · 1289 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a large banana with a very deep curve: at the left a long neck stands almost upright with the stem at the top; the body sweeps down into a deep, full lowest part and rises again on the right at a gentler angle, the blossom end ending at about half the height of the neck. Thick and big. Size: about 16.9 cm long and 3.5 cm thick, 4.9 times longer than it is thick (1.19× the length of an average 14.2 cm banana). Curvature: very strongly curved, body bent about 140°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

### 8. Довгий (The Long One)

**№33 · 8.1 Плавний довгий** — 16,2 × 3,0 см · Aspect ratio **16:9** · Composition: `firefly/guides/8.1.png`, Strength 80–90% · 1226 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a long, slim banana with a smooth, gentle curve whose concave side faces up, both ends slightly raised; slightly fuller in the middle and tapering gradually to the blossom end. Short neck on the left, neat blossom end on the right. Size: about 16.2 cm long and 3.0 cm thick, 5.4 times longer than it is thick (1.14× the length of an average 14.2 cm banana). Curvature: gently curved, body bent about 40°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№34 · 8.2 Стрункий довгий** — 16,3 × 3,0 см · Aspect ratio **16:9** · Composition: `firefly/guides/8.2.png`, Strength 80–90% · 1202 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a long, slim banana of very even thickness along its whole length: the middle is almost straight and level, while the neck on the left and the blossom end on the right each bend upward a little more sharply. Size: about 16.3 cm long and 3.0 cm thick, 5.5 times longer than it is thick (1.15× the length of an average 14.2 cm banana). Curvature: gently curved, body bent about 45°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№35 · 8.3 Вигнутий довгий** — 16,5 × 3,3 см · Aspect ratio **16:9** · Composition: `firefly/guides/8.3.png`, Strength 80–90% · 1227 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a long, fairly thick banana with a noticeable, even curve whose concave side faces up, both ends well raised. Full body, fullest a little before the middle; short neck on the left, tapering blossom end on the right. Size: about 16.5 cm long and 3.3 cm thick, 4.9 times longer than it is thick (1.16× the length of an average 14.2 cm banana). Curvature: clearly curved, a moderate arc, body bent about 90°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№36 · 8.4 Товстий довгий** — 16,6 × 3,4 см · Aspect ratio **16:9** · Composition: `firefly/guides/8.4.png`, Strength 80–90% · 1211 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a long, thick, heavy banana with only a gentle curve: the concave side faces up slightly, the body is full and even almost to the ends, with a short thick neck on the left and a broad, blunt blossom end on the right. Size: about 16.6 cm long and 3.4 cm thick, 4.8 times longer than it is thick (1.17× the length of an average 14.2 cm banana). Curvature: gently curved, body bent about 50°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№37 · 8.5 Рівний довгий** — 17,7 × 3,4 см · Aspect ratio **16:9** · Composition: `firefly/guides/8.5.png`, Strength 80–90% · 1255 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a long banana lying on a slight diagonal, rising from the stem at the lower left to the blossom end at the upper right: a distinct small bend at the neck, then an almost straight, uniform, fairly thick body with only a gentle curve; fullest in the first third. Size: about 17.7 cm long and 3.4 cm thick, 5.3 times longer than it is thick (1.24× the length of an average 14.2 cm banana). Curvature: gently curved, body bent about 40°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№38 · 8.6 Тонкий довгий** — 17,7 × 2,9 см · Aspect ratio **16:9** · Composition: `firefly/guides/8.6.png`, Strength 80–90% · 1188 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a long, slim banana, almost straight and lying horizontal, with only a faint upward curve at both ends. Very slender and even; short thin neck on the left, fine narrow blossom end on the right. Size: about 17.7 cm long and 2.9 cm thick, 6.0 times longer than it is thick (1.25× the length of an average 14.2 cm banana). Curvature: gently curved, body bent about 40°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№39 · 8.7 Великий вигнутий** — 17,8 × 3,5 см · Aspect ratio **16:9** · Composition: `firefly/guides/8.7.png`, Strength 80–90% · 1273 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: the longest of the long bananas: thick and heavy, with a pronounced curve whose concave side faces up; a sturdy neck rises at the stem on the left, the full body dips into a broad curve and the blossom end lifts on the right. Fullest a little before the middle. Size: about 17.8 cm long and 3.5 cm thick, 5.0 times longer than it is thick (1.25× the length of an average 14.2 cm banana). Curvature: clearly curved, a moderate arc, body bent about 70°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

### 9. Гігант (The Giant)

**№40 · 9.1 Гігант класичний** — 18,8 × 3,5 см · Aspect ratio **16:9** · Composition: `firefly/guides/9.1.png`, Strength 80–90% · 1242 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a giant banana, one of the longest and largest of the series: thick, almost straight, with a gentle, shallow curve along its length and both ends lifted a little. Full body that is fullest in the first third and tapers slowly to the blossom end. Size: about 18.8 cm long and 3.5 cm thick, 5.4 times longer than it is thick (1.33× the length of an average 14.2 cm banana). Curvature: almost straight, body bent about 40°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№41 · 9.2 Гігант рівний** — 19,0 × 3,4 см · Aspect ratio **16:9** · Composition: `firefly/guides/9.2.png`, Strength 80–90% · 1233 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a giant banana, one of the longest and largest of the series: thick and almost straight, a long level body of uniform thickness; only the neck on the left and the blossom end on the right turn upward slightly. Fullest near the stem third. Size: about 19.0 cm long and 3.4 cm thick, 5.6 times longer than it is thick (1.34× the length of an average 14.2 cm banana). Curvature: gently curved, body bent about 50°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№42 · 9.3 Гігант тонкий** — 19,0 × 3,1 см · Aspect ratio **16:9** · Composition: `firefly/guides/9.3.png`, Strength 80–90% · 1202 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: a giant banana, one of the longest of the series but slimmer than the other giants: long, straight and level, uniform slim thickness from end to end, very short neck, fine blossom end lifted only slightly. Size: about 19.0 cm long and 3.1 cm thick, 6.1 times longer than it is thick (1.34× the length of an average 14.2 cm banana). Curvature: almost straight, body bent about 30°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

**№43 · 9.4 Рекордсмен** — 19,2 × 3,1 см · Aspect ratio **16:9** · Composition: `firefly/guides/9.4.png`, Strength 80–90% · 1217 символів

```text
Photo of a real, naturally grown banana lying flat on seamless off-white paper with a faint lilac tint, shot from directly above, stem on the left. It is a single ripe yellow Cavendish banana, one finger from a supermarket bunch, and its shape grew this way on the plant, not bent, carved or sculpted. Shape: the longest banana of the whole series: very long and slim, lying almost straight and horizontal with a barely visible wave along its length; uniform slim body, fullest in the first third, tapering to a fine blossom end. Size: about 19.2 cm long and 3.1 cm thick, 6.2 times longer than it is thick (1.35× the length of an average 14.2 cm banana). Curvature: almost straight, body bent about 15°. Real banana details: faint lengthwise ridges along the peel, a slightly green neck narrowing into a short stalk with a dry brown fibrous cut end, a small dry dark nub at the blossom end, ripe bright yellow peel with tiny brown sugar spots and small natural irregularities. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone in the middle of an empty background and fills most of the frame.
```

### Попап «ще рано» (вік обранця < 18)

**№44 · Вʼязка молодих зелених бебі-бананів** — одне зображення замість смайлика 🤫 у попапі «Ще рано знати його секрети / Хай дозріває 🌱»: зелені, ще не дозрілі бебі-банани = «хай дозріває», мʼяко й невинно. Aspect ratio **1:1** (Square) · Content type **Photo** · Composition reference — **без нього** · Visual intensity ≈ 30% · Prompt enhancement вимкнено · 1172 символів

```text
Photo of one small, young bunch of real baby bananas (finger bananas), completely fresh green and unripe. It is a real hand of bananas exactly as it grows on the banana plant: six or seven small slim fingers, each about 6–8 cm long, growing side by side in one slightly fanned row from a common thick green crown, each joined to it by its own short stalk, with a short, freshly cut green stalk on top of the crown. Each finger is a real banana in miniature: faint lengthwise ridges, fullest in the middle, tapering to a blunt blossom end with a tiny dried dark-brown flower remnant. Every finger is the same fresh leaf-green colour with a soft matte waxy bloom, clean unblemished skin and a few fine water droplets, as if just picked. The bunch rests on its side, fingers curving gently upward. Three-quarter view from slightly above, centred, filling about two thirds of a square frame with even margins. Seamless warm ivory paper background, soft diffused daylight from the upper left, gentle natural shadow under the bunch. Clean commercial food photography, sharp focus, true-to-life color, fresh and innocent mood; the bunch is the only object on an empty background.
```

Вибрати варіант, де вʼязка по центру з рівним запасом (впишеться в коло), усі бананчики зелені й однакові, без жовтизни й плям. Результат — `firefly/results/underage-bunch.png`: я виріжу тло й поставлю в попап. Розширена версія з negative prompt — `PROMPT.md`, №44.

## 5. Прості промти для двох видів архетипу 0 (0.1–0.2)

Коротка версія без чисел про вигин — для швидкої генерації архетипу 0. Розмір і форма — як у стандарту (3.2 «Класичний»). «Напівобрізаний» прибрано (рішення власника 2026-12-01).

**Варіант А — два банани в одному кадрі** (рекомендую: однакові розмір, світло й колір; потім я розріжу на окремі).
Aspect ratio **4:3**; Composition reference — `firefly/guides/0-duo.png`, Strength 40–50%; Prompt enhancement вимкнено · 1000 символів

```text
Photo of two identical real, fresh, ripe yellow Cavendish bananas, shot from directly above, lying flat on seamless off-white paper with a faint lilac tint, one above the other with clear space between them; both have the same size, the same gentle curve and the stem on the left. Each is a classic medium banana about 14 cm long and 3 cm thick, with faint lengthwise ridges along the peel and a short stalk with a dry brown cut end.
Top banana: whole, the peel completely intact and closing the tip.
Bottom banana: the peel removed from the tip end only; the last quarter shows smooth, pale creamy flesh with a rounded tip, and three short peel strips are folded back toward the stem, lying flat.
Bright yellow peel with tiny brown sugar spots, slightly green necks, dry brown stems. Soft diffused daylight from the upper left, gentle natural shadows to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the two bananas are the only objects on an empty background.
```

**Варіант Б — по одному банану** (якщо в одному кадрі стани плутаються). Aspect ratio **16:9**; Composition reference — `firefly/guides/0.1.png` / `0.2.png`, Strength 50–60%.

**0.1 Необрізаний** · 769 символів

```text
Photo of a single real, fresh, ripe yellow Cavendish banana, one finger from a supermarket bunch, shot from directly above, lying flat on seamless off-white paper with a faint lilac tint, stem on the left. A classic medium banana with an even gentle curve, about 14 cm long and 3 cm thick, with faint lengthwise ridges along the peel and a short stalk with a dry brown cut end. The peel is completely intact and closes the tip, with a small dark natural tip. Bright yellow peel with tiny brown sugar spots, slightly green neck, dry brown stem. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone on an empty background and fills most of the frame.
```

**0.2 Обрізаний** · 887 символів

```text
Photo of a single real, fresh, ripe yellow Cavendish banana, one finger from a supermarket bunch, shot from directly above, lying flat on seamless off-white paper with a faint lilac tint, stem on the left. A classic medium banana with an even gentle curve, about 14 cm long and 3 cm thick, with faint lengthwise ridges along the peel and a short stalk with a dry brown cut end. The peel is removed from the tip end only: the last quarter of the banana shows smooth, pale creamy flesh with a rounded tip, and three short peel strips are folded back toward the stem, lying flat. Bright yellow peel with tiny brown sugar spots, slightly green neck, dry brown stem. Soft diffused daylight from the upper left, gentle natural shadow to the lower right. Clean commercial food photography, sharp focus, true-to-life color; the banana is alone on an empty background and fills most of the frame.
```

## 6. Якщо не виходить

- **Форма не та** (силует ігнорується): підняти Strength до 100%, перемкнути модель на Firefly Image 3, перегенерувати.
- **Банан затовстий або затонкий**: перегенерувати; орієнтир — співвідношення довжини до товщини з промту (±10%).
- **Вийшов муляж, «скульптура» або інший предмет**: перегенерувати, не скорочуючи блок про справжній банан (Cavendish, ребра, ніжка, кінчик); Visual intensity знизити до 20%.
- **Зайві предмети, руки, кілька бананів**: перегенерувати; не дописувати «no …» — Firefly може, навпаки, їх додати.
- **Попередження про вміст** (малоймовірно для фото бананів): прибрати слово «peeled», лишивши опис «peel removed from the tip».
- **Різне світло в серії**: використати вдалий результат як Style reference (розділ 2).

## 7. Куди класти результат

`banana/firefly/results/<код>.png` (наприклад, `3.2.png`; кілька варіантів — `3.2-a.png`, `3.2-b.png`); вʼязка для попапу — `underage-bunch.png`. Далі я виріжу банан, заміряю й масштабую до реалістичної довжини з таблиці.

## Джерела

- Налаштування Text to Image (Content type, Aspect ratio, Visual intensity, Prompt enhancement): [Adobe Help](https://helpx.adobe.com/firefly/web/work-with-images/generate-images/generate-images-from-text-descriptions.html)
- Composition reference і Strength: [Adobe Help](https://helpx.adobe.com/vn_en/firefly/web/work-with-images/generate-images/match-image-composition-to-reference-image.html)
- Ліміт довжини промту (≈1000 символів, за відповіддю в спільноті Adobe; офіційно не задокументовано): [Adobe Community](https://community.adobe.com/feature-requests-405/p-character-limit-restricts-image-descriptions-merged-thread-1479163/index4.html)
- Composition reference і моделі Image 4 / Image 3 (відгуки користувачів): [Adobe Community](https://community.adobe.com/bug-reports-403/problems-with-composition-references-not-being-followed-since-the-release-of-model-4-merged-thread-1482968)

