"""Спільне для промтів: детальні англійські описи форми видів і геометрія з замірів (out/measure.json).

Орієнтація описів = як у силуетах firefly/guides: ніжка ліворуч (фото тренду віддзеркалено, якщо ніжка була праворуч).
Описи звірено з еталонними фото видів (out/final/NN.png, NN — перша карта з фото виду), 2026-12-01.
"""
import math

# ВАЖЛИВО (2026-12-01, після відгуку власника): лише «бананова» геометрія, БЕЗ порівнянь з іншими предметами
# (груша, лимон, підкова, равлик, кочерга, ріжок, місяць, «усмішка», «рот» …) і без емоцій (сумний, милий):
# генератор домальовує ці предмети або обличчя. Перевірка — assert у кінці файлу.
SHAPES = {
    # ── 0. Обрізаний чи ні: розмір і форма стандарту 3.2 ──
    "Необрізаний": (
        "the standard medium banana of the series with its peel completely intact: one smooth, even curve whose concave side "
        "faces up, both ends slightly raised, a short green-tinged neck at the stem on the left; at the right the peel closes "
        "the blossom end completely and finishes in the natural small dark nub."),
    "Обрізаний": (
        "the standard medium banana of the series with the peel removed only from the blossom end: the last quarter on the "
        "right shows the bare fruit, smooth pale creamy-yellow banana flesh with a neatly rounded end; the peel ends in a "
        "clean, slightly jagged edge, and three short peel strips are folded back toward the stem, lying flat on the paper; "
        "the rest of the banana keeps its whole yellow peel."),
    # ── 1. Міні ──
    "Мізинчик": (
        "the smallest whole banana of the series, a slim baby (finger) banana: almost straight, lying horizontally, with only "
        "a faint upward lift toward the blossom end. A thin green-tinged neck for the first third, then an even slim body, "
        "fullest at about two thirds of the length; a small, blunt, rounded blossom end."),
    "Ріжок": (
        "a tiny, slim banana with one strong curve: the stem sits at the lower left, the short plump base lies almost flat, "
        "then the body sweeps upward so that the slender blossom end points steeply up at the upper right. Fullest near the "
        "base, tapering steadily to a thin end."),
    "Бочечка": (
        "a small, short and very plump banana, lying straight and horizontal and almost symmetrical: fullest exactly in the "
        "middle, both ends tapering quickly and evenly, the stem end into a short stubby stalk, the blossom end into a small "
        "dark nub. Almost no neck and no bend."),
    "Напівдужка": (
        "a small, slim banana with a moderate, even curve, lying on a diagonal: the stem is at the upper left, the body runs "
        "down to the lower right and curves gently so its concave side faces up and to the right. Slim neck for the first "
        "third, body fullest near the blossom end, which is blunt and rounded."),
    "Дужка": (
        "a small banana with a deeper curve, lying on a diagonal: a long, thin green-tinged neck at the upper left runs down "
        "and bends round into a plump, rounded lower body that ends at the lower right. Clearly more curved than a gentle "
        "arc; fullest in the last third, near the blunt blossom end."),
    "Пухляш": (
        "the largest of the small bananas: short, chubby and nearly straight, lying horizontally, with a slightly flattened "
        "underside and a softly domed top. A short neck with a wide, flat brown stalk end on the left; the body gets fuller "
        "toward the right and ends in a rounded, blunt blossom end."),
    # ── 2. Міцняк ──
    "Короткий товстун": (
        "a short, thick, chunky banana sloping gently down from the stem at the upper left to the blossom end at the lower "
        "right: the top edge is almost straight, the bottom edge is a full, rounded belly. Very short neck, heavy body fullest "
        "in the middle, blossom end tapering fairly quickly to a small dark nub."),
    "Грушка": (
        "a short, heavy banana with a narrow neck and a fat lower body: the green-tinged neck drops steeply from the stem at "
        "the upper left, then the banana swells into a bulging, rounded body that rises slightly toward the blossom end on "
        "the right. A clear dip on the top edge between the neck and the body."),
    "Грушка-хвилька": (
        "a short, heavy banana with a narrow neck and a soft double curve: the neck at the upper left dips down, then the "
        "plump body rises again toward the right, so the top edge shows a shallow dip followed by a gentle rise. Thickest in "
        "the last third, ending in a full, blunt, rounded blossom end."),
    "Бочка": (
        "the thickest banana of the series: short, very plump and straight, lying perfectly horizontal. Fullest in the "
        "middle, both ends tapering evenly and symmetrically; practically no neck and no bend; the lengthwise ridges of the "
        "peel are clearly visible. Solid and heavy."),
    # ── 3. Золота середина ──
    "Малий класичний": (
        "a classic banana shape, a little smaller and slimmer than the standard: one even, gentle curve whose concave side "
        "faces up, both ends slightly raised, a short green-tinged neck at the stem on the left, fullest in the middle, "
        "tapering naturally to a slightly raised blossom end on the right."),
    "Класичний": (
        "THE STANDARD banana of the series, the typical supermarket banana: one even, gentle curve whose concave side faces "
        "up, medium thickness, both ends slightly raised, a short green-tinged neck at the stem on the left, fullest just past "
        "the middle, natural taper to a slightly raised blossom end on the right."),
    "Стрункий": (
        "a classic banana, noticeably slimmer than the standard: a smooth, even curve whose concave side faces up, both ends "
        "lifted, a short slim neck, fullest a little before the middle, then a long, gradual taper to a neat blossom end on "
        "the right."),
    "Пологий": (
        "a classic banana, fuller than the standard, with a shallower curve: it lies almost level and the concave side faces "
        "up only slightly. Thick, even body that is fullest in the last third toward the blossom end; short neck on the left, "
        "softly rounded blossom end on the right."),
    "Повний": (
        "the largest classic banana: thick and full-bodied, with a confident, deep curve whose concave side faces up, both "
        "ends clearly raised. Plump, rounded belly in the middle, short green-tinged neck at the stem on the left, broad "
        "blossom end tapering to a small dark nub on the right."),
    # ── 4. Зажурений ──
    "Похилений": (
        "a drooping banana: from the stem on the left the neck runs almost horizontally to the right, then the body curves "
        "over the top (here the concave side faces DOWN) and bends down, so that the second half hangs and the slender "
        "blossom end points straight down at the lower right. Even medium thickness."),
    # ── 5. Закрут ──
    "Гачок": (
        "a banana whose stem end is curled back: the thick main body lies straight and horizontal along the bottom, with the "
        "blossom end at the right; at the left end the banana bends sharply up and back over itself, so the neck rises and "
        "the stem ends above the body, pointing to the right. Thick and solid."),
    "Равлик": (
        "a banana curled tightly round on itself: from the stem at the lower left the thick body runs to the right, curves "
        "up and round, and comes back over the top, so the blossom end points back toward the stem and only a small gap is "
        "left in the middle. It turns through about 240 degrees."),
    "Знак питання": (
        "a banana with a high, rounded arch: from the stem on the left the body rises up and to the right, curves over the "
        "top and comes down the right side, ending with the blossom end pointing straight down and slightly back toward the "
        "centre. Fullest at the top of the arch."),
    "Кільце": (
        "a banana bent round into an almost complete circle: the stem at the top left and the blossom end at the top right "
        "nearly touch, leaving a tiny gap at the top and a round open space in the middle. Even thickness all the way round."),
    "Кочерга": (
        "a banana with a tightly curled stem end and a long straight body: at the left a thick, tight curl bends down from "
        "the stem, which sits at the top pointing upward; from the bottom of the curl a long, thin, almost straight body "
        "stretches far to the right. Thickest in the curl, tapering steadily to a slender blossom end."),
    # ── 6. Хвиля ──
    "Зиґзаґ": (
        "a banana with a distinct short S-curve: from the stem at the lower left the body runs right and slightly down, then "
        "rises steeply through the middle, then levels off again at the upper right. One clear dip and one clear rise; even, "
        "fairly slim body, slightly fuller toward the blossom end."),
    "Полога хвиля": (
        "a long banana with a faint wave: lying almost straight and horizontal, with a very gentle S-curve along its length "
        "(a slight dip in the first half, a slight rise toward the blossom end). Slim, even thickness, fullest in the first "
        "third; short neck, neat blossom end."),
    "Довга хвиля": (
        "a long banana with a clear, relaxed S-curve: from the stem on the left it dips down, rises again to its highest point "
        "at about two thirds of the length, then the blossom end turns slightly down on the right. Medium thickness, fullest "
        "in the first third, long gradual taper."),
    # ── 7. Усмішка ──
    "Мала усмішка": (
        "a banana with a regular, even curve whose concave side faces up, both ends rising evenly; medium thickness, fullest "
        "at the lowest point of the curve. Slightly shorter than the other bananas of this group; short green-tinged neck on "
        "the left, raised blossom end on the right."),
    "Глибока тонка": (
        "a banana with a deep curve, slimmer than the others of this group: both ends rise high and point almost straight "
        "upward, nearly parallel. Slender, even body, fullest in the first third; neat stalk at the upper left, slim blossom "
        "end at the upper right."),
    "Класична усмішка": (
        "a banana with a perfectly symmetrical deep curve whose concave side faces up: both ends rise evenly to the same "
        "height. Medium thickness, fullest at the lowest point; short neck on the left, raised blossom end on the right."),
    "Кривенька": (
        "a banana with an asymmetric curve: the stem end on the left climbs steeply on a long green-tinged neck, while the "
        "blossom end on the right rises only gently. The lowest, fullest point of the curve sits right of centre. Thick body."),
    "Широка усмішка": (
        "a long banana with a wide, regular curve whose concave side faces up, both ends rising evenly; the curve is wider "
        "than it is deep. Medium thickness, fullest in the first third; short neck on the left, tapering blossom end on the "
        "right."),
    "Велика глибока": (
        "a large banana with a very deep curve: at the left a long neck stands almost upright with the stem at the top; the "
        "body sweeps down into a deep, full lowest part and rises again on the right at a gentler angle, the blossom end "
        "ending at about half the height of the neck. Thick and big."),
    # ── 8. Довгий ──
    "Плавний довгий": (
        "a long, slim banana with a smooth, gentle curve whose concave side faces up, both ends slightly raised; slightly "
        "fuller in the middle and tapering gradually to the blossom end. Short neck on the left, neat blossom end on the "
        "right."),
    "Стрункий довгий": (
        "a long, slim banana of very even thickness along its whole length: the middle is almost straight and level, while "
        "the neck on the left and the blossom end on the right each bend upward a little more sharply."),
    "Вигнутий довгий": (
        "a long, fairly thick banana with a noticeable, even curve whose concave side faces up, both ends well raised. Full "
        "body, fullest a little before the middle; short neck on the left, tapering blossom end on the right."),
    "Товстий довгий": (
        "a long, thick, heavy banana with only a gentle curve: the concave side faces up slightly, the body is full and even "
        "almost to the ends, with a short thick neck on the left and a broad, blunt blossom end on the right."),
    "Рівний довгий": (
        "a long banana lying on a slight diagonal, rising from the stem at the lower left to the blossom end at the upper "
        "right: a distinct small bend at the neck, then an almost straight, uniform, fairly thick body with only a gentle "
        "curve; fullest in the first third."),
    "Тонкий довгий": (
        "a long, slim banana, almost straight and lying horizontal, with only a faint upward curve at both ends. Very slender "
        "and even; short thin neck on the left, fine narrow blossom end on the right."),
    "Великий вигнутий": (
        "the longest of the long bananas: thick and heavy, with a pronounced curve whose concave side faces up; a sturdy neck "
        "rises at the stem on the left, the full body dips into a broad curve and the blossom end lifts on the right. Fullest "
        "a little before the middle."),
    # ── 9. Гігант ──
    "Гігант класичний": (
        "a giant banana, one of the longest and largest of the series: thick, almost straight, with a gentle, shallow curve "
        "along its length and both ends lifted a little. Full body that is fullest in the first third and tapers slowly to "
        "the blossom end."),
    "Гігант рівний": (
        "a giant banana, one of the longest and largest of the series: thick and almost straight, a long level body of "
        "uniform thickness; only the neck on the left and the blossom end on the right turn upward slightly. Fullest near "
        "the stem third."),
    "Гігант тонкий": (
        "a giant banana, one of the longest of the series but slimmer than the other giants: long, straight and level, "
        "uniform slim thickness from end to end, very short neck, fine blossom end lifted only slightly."),
    "Рекордсмен": (
        "the longest banana of the whole series: very long and slim, lying almost straight and horizontal with a barely "
        "visible wave along its length; uniform slim body, fullest in the first third, tapering to a fine blossom end."),
}

# Що таке справжній банан — у КОЖЕН промт: модель має знати анатомію плоду й те, що незвична форма природна.
BANANA_REAL = (
    "WHAT IT IS (it must be a real banana): a real, naturally grown single fruit of the common yellow Cavendish banana, one "
    "finger broken off a supermarket bunch. Its unusual shape grew this way on the plant: it is not bent by hand, not carved, "
    "not sculpted, not a toy or a model.\n"
    "Real banana anatomy: a long fruit with a softly angular cross-section, four or five faint lengthwise ridges along the "
    "peel; at the stem end a short neck narrows into a short stalk with a flat, dry, brown fibrous cut end; the body swells "
    "and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub. The peel is one "
    "continuous natural skin with small irregularities, never perfectly smooth or perfectly symmetrical.")
BANANA_REAL_PEELED = BANANA_REAL.replace(
    "the body swells and narrows again toward the opposite blossom end, which finishes in a small, dry, dark brown-black nub.",
    "the body swells and narrows again toward the opposite blossom end (on this banana that end is peeled, see SHAPE).")
assert BANANA_REAL_PEELED != BANANA_REAL

METAPHORS = ("horn", "moon", "crescent", "lemon", "barrel", "torpedo", "pear", "gourd", "umbrella", "snail", "shepherd",
             "horseshoe", "poker", "bathtub", "smile", "smiling", "mouth", "sad", "tired", "cute", "well-fed", "family",
             "hump", "question", "hook", "ring", "letter")
for _n, _s in SHAPES.items():
    _w = set(_s.lower().replace(",", " ").replace(".", " ").replace(":", " ").replace(";", " ").split())
    assert not (_w & set(METAPHORS)), (_n, _w & set(METAPHORS))


# ── Попап «ще рано» (вік обранця < 18): молода зелена вʼязка бебі-бананів ──────────────
# Одне зображення замість смайлика 🤫 у попапі. Невинне й мʼяке: «хай дозріває».
# Тло — теплий айворі, як картка попапу (.card-luxury ≈ #FDFBF7); кадр 1:1 з запасом під круглу маску.
BABY_BUNCH = (
    "Photorealistic studio product photograph of one small, young bunch of real baby bananas (finger bananas), completely "
    "green and unripe, still weeks away from turning yellow. A gentle, wholesome image that says \"too early, still "
    "ripening\".\n"
    "WHAT IT IS (it must be a real banana bunch): a real hand of baby bananas exactly as it grows on the banana plant and is "
    "sold at a market: six or seven small fruits (fingers), each about 6–8 cm long and slim, growing side by side in one "
    "slightly fanned row from a common thick green crown, each joined to the crown by its own short stalk; at the top of the "
    "crown a short, freshly cut green stalk with a pale fibrous cut end. Each finger is a real banana in miniature: a softly "
    "angular cross-section with faint lengthwise ridges, fullest in the middle, tapering to a blunt blossom end with a tiny "
    "dried dark-brown flower remnant.\n"
    "Colour and surface: every finger is the same fresh leaf-green colour with a soft matte waxy bloom; healthy, clean, "
    "unblemished skin; a few fine water droplets, as if just picked.\n"
    "Arrangement: the bunch rests on its side; the fingers curve gently upward.\n"
    "Composition: square 1:1 frame, three-quarter view from slightly above (about 30°); the bunch is centred and fills about "
    "65% of the frame, with even margins on all sides so the image can be cropped into a circle.\n"
    "Background: seamless matte paper in warm ivory (about #FBF7F0), evenly lit, with a soft natural contact shadow under "
    "the bunch.\n"
    "Lighting: large soft daylight source from the upper left, gentle highlights on the waxy skin, no harsh reflections.\n"
    "Style: high-end commercial food photography, ultra sharp, the whole bunch in focus, true-to-life colours; fresh, "
    "tender and innocent mood.\n"
    "Only the bunch: no other fruit, no hands, no people, no text.")
BABY_BUNCH_NEG = (
    "yellow ripe bananas, brown spots, sugar spots, peeled banana, single banana, large bunch, banana tree, leaves covering "
    "the fruit, plastic, toy, fake fruit, wax fruit, cartoon, illustration, 3D render, face, eyes, text, watermark, logo, "
    "hands, people, plate, basket, bowl, cropped bunch, bunch cut off by the frame edge, dark background, harsh shadows")
# Firefly: коротше, без заборон (Firefly погано розуміє «no …»)
BABY_BUNCH_FF = (
    "Photo of one small, young bunch of real baby bananas (finger bananas), completely fresh green and unripe. It is a real "
    "hand of bananas exactly as it grows on the banana plant: six or seven small slim fingers, each about 6–8 cm long, growing "
    "side by side in one slightly fanned row from a common thick green crown, each joined to it by its own short stalk, with "
    "a short, freshly cut green stalk on top of the crown. Each finger is a real banana in miniature: faint lengthwise ridges, "
    "fullest in the middle, tapering to a blunt blossom end with a tiny dried dark-brown flower remnant. Every finger is the "
    "same fresh leaf-green colour with a soft matte waxy bloom, clean unblemished skin and a few fine water droplets, as if "
    "just picked. The bunch rests on its side, fingers curving gently upward. Three-quarter view from slightly above, "
    "centred, filling about two thirds of a square frame with even margins. Seamless warm ivory paper background, soft "
    "diffused daylight from the upper left, gentle natural shadow under the bunch. Clean commercial food photography, sharp "
    "focus, true-to-life color, fresh and innocent mood; the bunch is the only object on an empty background.")

def geometry(M, idx):
    r = M[idx]
    ax, w = r["axis"], r["widths"]
    n = len(ax)
    i0, i1 = int(0.18 * n), int(0.95 * n)
    angs = [math.atan2(ax[i + 1][1] - ax[i][1], ax[i + 1][0] - ax[i][0]) for i in range(i0, i1 - 1)]
    tot = 0.0
    for a, b in zip(angs, angs[1:]):
        dlt = (b - a + math.pi) % (2 * math.pi) - math.pi
        tot += dlt
    mx = max(w)
    thick_pos = w.index(mx) / (len(w) - 1)
    neck = next(i for i, v in enumerate(w) if v >= 0.6 * mx) / (len(w) - 1)
    return dict(bend=abs(math.degrees(tot)), chord=r["chord_ratio"], s_wave=r["s_wave_deg"],
                thick_pos=thick_pos, neck=neck)


# Види, де S-хвиля — справжня риса форми. Для решти заміряна S-хвиля — шум (пухкі й закручені банани)
# і суперечила б детальному опису (наприклад, «Бочечка» — пряма).
S_WAVE_TYPES = {"Грушка-хвилька", "Зиґзаґ", "Довга хвиля"}


def curve_words(chord, s_wave, name=None):
    if chord >= 0.96: w = "almost straight"
    elif chord >= 0.90: w = "gently curved"
    elif chord >= 0.80: w = "clearly curved, a moderate arc"
    elif chord >= 0.65: w = "strongly curved, a deep arc"
    elif chord >= 0.40: w = "very strongly curved"   # без «U-shaped»: тут і гачки, і «знак питання», і похилений
    else: w = "curled up on itself"
    if s_wave >= 20 and (name is None or name in S_WAVE_TYPES):
        w += ", with an S-shaped double curve"
    return w


def r5(x):
    return int(5 * round(x / 5))


