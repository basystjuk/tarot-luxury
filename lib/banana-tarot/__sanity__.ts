/**
 * Sanity checks Banana Tarot — not a real test runner; run with `npm test`.
 *
 * Перевіряє цілісність бази (`./base.json`), що шанси сходяться до 100%, що витягування
 * без повторів працює, і що частоти на 200 000 симуляцій збігаються з розрахованими шансами.
 * Друкує таблицю шансів архетипів — зручно дивитися після ручних правок бази.
 */

import {
  BANANA_BASE,
  ageTier,
  archetypeProbabilities,
  card2Probabilities,
  drawCard2,
  drawRetryCard,
  drawSizeCard,
  fateKind,
  handsKeys,
  needsHeartChoice,
  personalTilt,
  sizeProbabilities,
  validateBase,
} from "./index";
import type { Card2Status, RegionKey, Rng, SizeArchetypeKey, Tilt } from "./types";
import { card2Copy, cardCopy, fill, formatCm, getBananaTexts, splitEmoji } from "./texts";
import { BANANA_PHOTOS, frameWidthCm, photoMeta, photoSizeCm } from "./photos";
import { detectRegion, regionFromCountry, regionFromTimeZone } from "./geo";
import { TEST_DEVICES, excludedDevices, parsePeriod, shapeStats, statsQueries } from "../analytics/banana-stats";
import {
  BACKUP_CHARSET,
  BACKUP_MAX_CHARS,
  COLLECTION_AT,
  GODDESS_AT,
  MAX_ATTEMPTS,
  collection,
  currentCard,
  decodeBackup,
  encodeBackup,
  getGuy,
  girlKey,
  guyKey,
  mergeStores,
  normalizeName,
  parseStore,
  recordCard2,
  recordChoice,
  recordDraw,
  serializeStore,
} from "./session";
import { existsSync } from "fs";
import { join } from "path";

function ok(label: string, cond: boolean, detail = "") {
  if (!cond) {
    console.error(`FAIL ${label}${detail ? `\n  ${detail}` : ""}`);
    process.exitCode = 1;
  } else {
    console.log(`OK   ${label}`);
  }
}

/** Детермінований генератор для відтворюваних перевірок (mulberry32). */
function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const base = BANANA_BASE;

// 1. Цілісність бази
const errors = validateBase(base);
ok("база цілісна", errors.length === 0, errors.join("\n  "));

// 2. Шанси першої карти
const p = sizeProbabilities();
const sum = [...p.values()].reduce((s, x) => s + x, 0);
ok("шанси першої карти дають 100%", Math.abs(sum - 1) < 1e-9, `сума ${sum}`);
ok("кожна карта може випасти", [...p.values()].every((x) => x > 0));
const arch = archetypeProbabilities();
ok("середній розмір випадає частіше за гіганта й міні", arch.classic > arch.giant && arch.classic > arch.mini);
const std = base.cards.find((c) => c.lengthCm === base.standard.lengthCm);
ok("є карта рівно стандартного розміру", Boolean(std));

console.log("\nШанси архетипів (τ = " + base.draw.tau + "):");
for (const [k, v] of Object.entries(arch)) console.log(`  ${k.padEnd(8)} ${(100 * v).toFixed(1).padStart(5)}%`);
console.log("");

// 3. Без повторів: 78 витягувань поспіль дають 78 різних карт, 79-те — нічого
{
  const rng = seeded(42);
  const seen = new Set<number>();
  for (let i = 0; i < 78; i++) {
    const c = drawSizeCard(seen, rng);
    if (c) seen.add(c.index);
  }
  ok("78 витягувань без повторів → 78 різних карт", seen.size === 78);
  ok("коли все випало — карта не витягується", drawSizeCard(seen, rng) === null);
}

// 4. Частоти симуляції ≈ розрахованим шансам
{
  const rng = seeded(7);
  const N = 200_000;
  const hits = Object.fromEntries(Object.keys(arch).map((k) => [k, 0])) as Record<SizeArchetypeKey, number>;
  for (let i = 0; i < N; i++) {
    const c = drawSizeCard(new Set(), rng);
    if (c) hits[c.archetype]++;
  }
  const worst = Math.max(...Object.keys(arch).map((k) => Math.abs(hits[k as SizeArchetypeKey] / N - arch[k as SizeArchetypeKey])));
  ok("симуляція 200 000 перших карт збігається з шансами (±0,5 п.п.)", worst < 0.005, `найбільше відхилення ${(100 * worst).toFixed(2)} п.п.`);
}

// 5. Друга карта
{
  const statuses: Card2Status[] = ["uncut", "cut"];
  for (const region of Object.keys(base.card2.regions) as RegionKey[]) {
    const q = card2Probabilities(region);
    const s = statuses.reduce((acc, k) => acc + q[k], 0);
    ok(`друга карта: шанси ${region} дають 100%`, Math.abs(s - 1) < 1e-9);
  }
  const rng = seeded(11);
  let clash = 0;
  const N = 100_000;
  const hits: Record<Card2Status, number> = { uncut: 0, cut: 0 };
  for (let i = 0; i < N; i++) {
    const r = drawCard2("AF", 14, rng);
    if (!r) continue;
    if (r.card.index === 14) clash++;
    if (r.card.card2 !== r.status) clash++;
    hits[r.status]++;
  }
  const q = card2Probabilities("AF");
  const worst = Math.max(...statuses.map((k) => Math.abs(hits[k] / N - q[k])));
  ok("друга карта не повторює першу й відповідає стану", clash === 0);
  ok("симуляція другої карти (Африка) збігається з шансами (±0,5 п.п.)", worst < 0.005, `найбільше відхилення ${(100 * worst).toFixed(2)} п.п.`);
  ok("невідомий регіон → Україна", card2Probabilities(undefined).cut === card2Probabilities("UA").cut);
  const ua = card2Probabilities("UA");
  const mc = base.card2.regions.UA.circumcisedShare;
  ok("друга карта: частку «напівобрізаного» віддано обрізаним", Math.abs(ua.cut - (mc * (1 - base.card2.cutBonus) + base.card2.cutBonus)) < 1e-12 && !("half" in ua));
  ok("друга карта: обох станів вистачає карт", statuses.every((k) => base.cards.filter((c) => c.card2 === k).length >= 2));
  console.log(`     Україна: обрізаний ${(100 * ua.cut).toFixed(1)}%, необрізаний ${(100 * ua.uncut).toFixed(1)}%`);
}

// 6. Межі жартів «руки»
{
  const k = (l: number, t: number) => handsKeys(l, t);
  ok("руки: 10,9 → одна долоня", k(10.9, 3).length === "one_palm");
  ok("руки: 11,0 → дві долоні", k(11.0, 3).length === "two_palms");
  ok("руки: 17,4 → дві долоні з запасом", k(17.4, 3).length === "two_palms_plus");
  ok("руки: 17,5 → рук не вистачить", k(17.5, 3).length === "not_enough_hands");
  ok("пальці: 3,2 → з запасом", k(14, 3.2).thickness === "fingers_close_easily");
  ok("пальці: 3,3 → якраз", k(14, 3.3).thickness === "fingers_just_close");
  ok("пальці: 4,4 → ледь", k(14, 4.4).thickness === "fingers_barely_meet");
  ok("пальці: 4,5 → не зійдуться", k(14, 4.5).thickness === "fingers_dont_meet");
}

// 7. Тексти: опис для кожної карти, рядки «руки» для кожного рівня, закріплені варіанти в межах
{
  const t = getBananaTexts("uk");
  const missing = BANANA_BASE.cards.filter((c) => !(t.cards[String(c.index)] ?? "").trim()).map((c) => c.index);
  ok("тексти: опис є для всіх 78 карт", missing.length === 0, `без опису: ${missing.join(", ")}`);
  const levels: Array<["length" | "thickness", string]> = [
    ...BANANA_BASE.hands.length.map((h): ["length", string] => ["length", h.key]),
    ...BANANA_BASE.hands.thickness.map((h): ["thickness", string] => ["thickness", h.key]),
  ];
  const noPool = levels.filter(([kind, key]) => {
    const pool: string[] | undefined = t[kind][key];
    return !(pool && pool.length > 0 && pool.every((x) => x.trim()));
  });
  ok("тексти: романтичні рядки є для кожного рівня довжини й товщини", noPool.length === 0, JSON.stringify(noPool));
  const badVariant = BANANA_BASE.cards.filter((c) => {
    const v = t.variants[String(c.index)];
    const k = handsKeys(c.lengthCm, c.thicknessCm);
    return !v || !(v[0] >= 0 && v[0] < t.length[k.length].length) || !(v[1] >= 0 && v[1] < t.thickness[k.thickness].length);
  }).map((c) => c.index);
  ok("тексти: закріплений варіант рядків є для кожної карти й існує", badVariant.length === 0, `карти: ${badVariant.join(", ")}`);
  const copy = BANANA_BASE.cards.map((c) => cardCopy(c, t));
  ok("тексти: cardCopy дає опис і обидва рядки", copy.every((x) => x.description && x.lengthLine && x.thicknessLine));
  ok("тексти: друга карта — 2 стани", (["uncut", "cut"] as const).every((k) => (t.card2[k] ?? "").trim()));
  const c2 = Array.from({ length: 78 }, (_, i) => t.card2Cards[String(i)] ?? "");
  ok("тексти: друга карта — свій текст для кожної з 78 карт", c2.every((x) => x.trim().length > 0));
  ok("тексти: тексти другої карти всі різні", new Set(c2).size === 78);
  const c2Long = c2.map((x, i) => [i, [...x].length] as const).filter(([, n]) => n > 120);
  ok("тексти: друга карта — до 120 символів", c2Long.length === 0, c2Long.map(([i, n]) => `${i}:${n}`).join(", "));
  ok("тексти: друга карта — без повтору загального тексту стану", c2.every((x) => x !== t.card2.cut && x !== t.card2.uncut));
  ok("тексти: card2Copy бере текст карти", card2Copy(42, "uncut", t) === t.card2Cards["42"]);
  const noAge = BANANA_BASE.cards.filter((c) => !t.cardsMature[String(c.index)]?.trim() || !t.cardsLegend[String(c.index)]?.trim()).map((c) => c.index);
  ok("тексти: описи для 65–89 і 90+ є для всіх 78 карт", noAge.length === 0, `карти: ${noAge.join(", ")}`);
  const c0 = BANANA_BASE.cards[0];
  ok("тексти: опис залежить від віку", cardCopy(c0, t, undefined, "mature").description === t.cardsMature["0"] && cardCopy(c0, t, undefined, "legend").description === t.cardsLegend["0"] && cardCopy(c0, t).description === t.cards["0"]);
  const emptyUi = Object.entries(t.ui).filter(([, v]) => {
    if (typeof v === "string") return !v.trim();
    if (Array.isArray(v)) return v.length === 0 || v.some((x) => !String(x).trim());
    return Object.values(v as Record<string, string>).some((x) => !x.trim());
  }).map(([k]) => k);
  ok("тексти: усі рядки інтерфейсу заповнені", emptyUi.length === 0, emptyUi.join(", "));
  // ru/en — повні переклади тієї ж структури (переклад після релізу, рішення власника 2026-12-01).
  const placeholders = (x: string) => (x.match(/\{\w+\}/g) ?? []).sort().join(",");
  const flat = (v: unknown): string[] =>
    typeof v === "string" ? [v] : Array.isArray(v) ? v.map(String) : Object.values(v as Record<string, string>);
  for (const lang of ["ru", "en"] as const) {
    const tr = getBananaTexts(lang);
    ok(`переклад ${lang}: свій файл (не uk)`, tr !== t && tr.lang === lang);
    const uiKeys = Object.keys(t.ui).sort().join();
    ok(`переклад ${lang}: ті самі ключі інтерфейсу`, Object.keys(tr.ui).sort().join() === uiKeys);
    const badPh = Object.keys(t.ui).filter((k) => {
      const a = flat(t.ui[k as keyof typeof t.ui]).map(placeholders).join("|");
      const b = flat(tr.ui[k as keyof typeof tr.ui]).map(placeholders).join("|");
      return a !== b;
    });
    ok(`переклад ${lang}: плейсхолдери {…} збережені`, badPh.length === 0, badPh.join(", "));
    const sets = ["cards", "cardsMature", "cardsLegend", "card2Cards"] as const;
    const holes = sets.filter((k) => Array.from({ length: 78 }, (_, i) => tr[k][String(i)] ?? "").some((x) => !x.trim()));
    ok(`переклад ${lang}: усі 78 × 4 описи на місці`, holes.length === 0, holes.join(", "));
    const pools = levels.filter(([kind, key]) => (tr[kind][key]?.length ?? 0) !== (t[kind][key]?.length ?? -1));
    ok(`переклад ${lang}: рядки довжини й товщини — стільки ж варіантів`, pools.length === 0, JSON.stringify(pools));
    const archOk = BANANA_BASE.archetypes.every((a) => tr.archetypes[a.key]?.trim()) && BANANA_BASE.types.every((x) => tr.types[x.code]?.trim());
    ok(`переклад ${lang}: назви всіх архетипів і видів`, archOk);
    ok(`переклад ${lang}: тексти стану другої карти`, Boolean(tr.card2.cut?.trim() && tr.card2.uncut?.trim()));
    const all = [
      ...Object.values(tr.ui).flatMap(flat),
      ...sets.flatMap((k) => Object.values(tr[k])),
      ...Object.values(tr.length).flat(),
      ...Object.values(tr.thickness).flat(),
      ...Object.values(tr.archetypes),
      ...Object.values(tr.types),
      tr.card2.cut,
      tr.card2.uncut,
    ];
    const leaked = all.filter((x) => (lang === "en" ? /[А-Яа-яЁёІіЇїЄєҐґ]/ : /[ІіЇїЄєҐґʼ]/).test(x));
    ok(`переклад ${lang}: без українських слів`, leaked.length === 0, leaked.slice(0, 3).join(" | "));
    ok(`переклад ${lang}: тексти другої карти всі різні`, new Set(Object.values(tr.card2Cards)).size === 78);
  }
  ok("формат: 14,2 для uk, 14.2 для en", formatCm(14.2, "uk") === "14,2" && formatCm(14.2, "en") === "14.2" && formatCm(9, "uk") === "9,0");
  ok("шаблон: «Залишилось спроб: {n}»", fill(t.ui.attemptsLeft, { n: 2 }).includes("2") && fill("{a}{b}", { a: 1 }) === "1{b}");
}

// 8. Фото: є для кожної карти, файл лежить у public/, масштаб однаковий для всіх
{
  const noMeta = BANANA_BASE.cards.filter((c) => !photoMeta(c.photo)).map((c) => c.index);
  ok("фото: метадані є для кожної карти", noMeta.length === 0, `карти: ${noMeta.join(", ")}`);
  const photos = Object.keys(BANANA_PHOTOS.photos);
  const noFile = photos.filter((p) => !existsSync(join(process.cwd(), "public", "banana-tarot", "photos", `${p}.webp`)));
  ok(`фото: усі ${photos.length} файлів на місці`, noFile.length === 0, `нема: ${noFile.join(", ")}`);
  const frame = frameWidthCm(BANANA_BASE.cards);
  const maxLen = Math.max(...BANANA_BASE.cards.map((c) => c.lengthCm));
  ok("фото: кадр ширший за найдовший банан", Number.isFinite(frame) && frame > maxLen, `кадр ${frame.toFixed(2)} см`);
  const overflow = BANANA_BASE.cards.filter((c) => (photoSizeCm(c)?.wCm ?? Infinity) > frame).map((c) => c.index);
  ok("фото: кожне влазить у кадр", overflow.length === 0, `карти: ${overflow.join(", ")}`);
  console.log(`     кадр ${frame.toFixed(1)} см; найменше фото ${Math.min(...BANANA_BASE.cards.map((c) => photoSizeCm(c)!.wCm)).toFixed(1)} см`);
}

// 9. Сесія: дівчина → обранці → до 3 спроб; богиня на 3-му, «Ненаситна» з колекцією на 7-му
{
  ok("сесія: імʼя нормалізується («  Олена » = «олена»)", girlKey("  Олена ") === girlKey("олена"));
  ok("сесія: апострофи однакові («Мар'яна» = «Марʼяна»)", girlKey("Мар'яна") === girlKey("Марʼяна"));
  ok("сесія: обранець = імʼя + вік", guyKey("Андрій", 27) === guyKey(" андрій ", 27) && guyKey("Андрій", 27) !== guyKey("Андрій", 28));
  ok("сесія: сміття чи стара версія → порожній стан", Object.keys(parseStore("{oops").girls).length === 0 && Object.keys(parseStore(JSON.stringify({ v: 1, girls: { a: {} } })).girls).length === 0);
  const girl = girlKey("Олена");
  const andriy = guyKey("Андрій", 27);
  let store = parseStore(null);
  let r = recordDraw(store, girl, andriy, { name: "Андрій", age: 27 }, 5, 1);
  ok("сесія: перший обранець — спроба 1, новий", r.attempt === 1 && r.newGuy && r.guys === 1 && !r.goddessNow);
  for (let i = 2; i <= MAX_ATTEMPTS + 1; i++) r = recordDraw(r.store, girl, andriy, { name: "Андрій", age: 27 }, 5, i);
  ok(`сесія: на одного обранця не більше ${MAX_ATTEMPTS} спроб`, r.attempt === MAX_ATTEMPTS && getGuy(r.store, girl, andriy)?.draws.length === MAX_ATTEMPTS);
  ok("сесія: імʼя як маска «А*****», повного не зберігаємо", getGuy(r.store, girl, andriy)?.masked === "А*****" && !serializeStore(r.store).includes("Андрій"));
  store = r.store;
  let goddessAt = -1;
  let insatiableAt = -1;
  let fires = 0;
  for (let i = 2; i <= 14; i++) {
    const x = recordDraw(store, girl, guyKey(`Хлопець ${i}`, 20 + i), { name: `Хлопець ${i}`, age: 20 + i }, i, 10 + i);
    store = x.store;
    if (x.goddessNow) { goddessAt = x.guys; fires++; }
    if (x.insatiableNow) { insatiableAt = x.guys; fires++; }
  }
  ok(`сесія: богиня рівно на ${GODDESS_AT}-му різному обранці`, goddessAt === GODDESS_AT);
  ok(`сесія: «Ненаситна» з колекцією рівно на ${COLLECTION_AT}-му`, insatiableAt === COLLECTION_AT);
  ok("сесія: кожен оверлей — лише раз (богиня й «Ненаситна»)", fires === 2);
  const again = recordDraw(store, girl, andriy, { name: "Андрій", age: 27 }, 9, 99);
  ok("сесія: повтор того самого обранця не додає нового", !again.newGuy && !again.goddessNow && again.guys === 14);
  store = recordCard2(store, girl, andriy, { status: "cut", card: 3 }, 100);
  const reread = parseStore(serializeStore(store));
  ok("сесія: друга карта памʼятається після перезавантаження", getGuy(reread, girl, andriy)?.card2?.status === "cut");
  ok("сесія: колекція — усі обранці з маскою й віком", collection(reread, girl).length === 14 && collection(reread, girl).every((c) => c.masked.length >= 1 && c.age > 0));
  const chose = recordChoice(reread, girl, andriy, 5, 200);
  ok("сесія: вибір серцем памʼятається і стає поточною картою", getGuy(chose, girl, andriy)?.chosen === 5 && currentCard(getGuy(chose, girl, andriy)!) === 5);
  ok("сесія: обрати можна лише одну з карт обранця", getGuy(recordChoice(reread, girl, andriy, 77, 201), girl, andriy)?.chosen === null);
}

// 9б. Копія памʼяті в cookie (≥ 6 міс навіть на iPhone)
{
  const girl = girlKey("Олена");
  let st = parseStore(null);
  for (let i = 0; i < 12; i++) {
    const name = i % 2 ? `Андрій${i}` : `Марʼян${i}`;
    st = recordDraw(st, girl, guyKey(name, 20 + i), { name, age: 20 + i }, (i * 7) % 78, 1_700_000_000_000 + i * 60_000).store;
  }
  const first = guyKey("Марʼян0", 20);
  st = recordDraw(st, girl, first, { name: "Марʼян0", age: 20 }, 77, 1_700_000_900_000).store;
  st = recordDraw(st, girl, first, { name: "Марʼян0", age: 20 }, 3, 1_700_000_950_000).store;
  st = recordCard2(st, girl, first, { status: "cut", card: 42 }, 1_700_000_960_000);
  st = recordChoice(st, girl, first, 77, getGuy(st, girl, first)!.at);
  const enc = encodeBackup(st);
  ok("копія: лише безпечні для cookie символи", BACKUP_CHARSET.test(enc) && enc.startsWith("B1"));
  ok("копія: без повних імен", !enc.includes("Андрій") && !enc.includes("Марʼян") && !/[а-яіїєґʼ]/i.test(enc));
  const back = decodeBackup(enc);
  const same = (a: ReturnType<typeof getGuy>, b: ReturnType<typeof getGuy>) =>
    !!a && !!b && a.masked === b.masked && a.age === b.age && a.draws.join() === b.draws.join() && a.chosen === b.chosen &&
    JSON.stringify(a.card2) === JSON.stringify(b.card2) && Math.floor(a.at / 1000) === Math.floor(b.at / 1000);
  const allSame = Object.keys(st.girls[girl].guys).every((k) => same(getGuy(st, girl, k), getGuy(back, girl, k)));
  ok("копія: туди й назад — маски, вік, карти, вибір серцем, друга карта, час", allSame && Object.keys(back.girls[girl].guys).length === 12);
  ok("копія: богиня й «Ненаситна» зберігаються", back.girls[girl].goddess === st.girls[girl].goddess && back.girls[girl].insatiable === st.girls[girl].insatiable);
  ok("копія: сміття → порожньо", Object.keys(decodeBackup("B1!x_y~;;").girls).length === 0 && Object.keys(decodeBackup("{json}").girls).length === 0 && Object.keys(decodeBackup(null).girls).length === 0);
  // Ліміт cookie: найдовші реалістичні записи — влазить ≥ 60 обранців, а понад ліміт лишаються найновіші.
  let big = parseStore(null);
  for (let g = 0; g < 8; g++) {
    const gk = girlKey(`Дівчина ${g}`);
    for (let i = 0; i < 25; i++) {
      const name = `Олександр${g}x${i}`;
      const key = guyKey(name, 99);
      const t = 1_800_000_000_000 + (g * 25 + i) * 60_000;
      for (const c of [70, 71, 72]) big = recordDraw(big, gk, key, { name, age: 99 }, c, t).store;
      big = recordCard2(big, gk, key, { status: "uncut", card: 77 }, t);
    }
  }
  const bigEnc = encodeBackup(big);
  const kept = decodeBackup(bigEnc);
  const keptGuys = Object.values(kept.girls).flatMap((g) => Object.values(g.guys));
  const newest = Math.max(...Object.values(big.girls).flatMap((g) => Object.values(g.guys).map((x) => x.at)));
  ok(`копія: не довша за ${BACKUP_MAX_CHARS} символів`, bigEnc.length <= BACKUP_MAX_CHARS, `${bigEnc.length}`);
  ok("копія: у ліміт влазить ≥ 60 обранців (найдовші записи)", keptGuys.length >= 60, `влізло ${keptGuys.length} з 200`);
  ok("копія: лишаються найновіші", keptGuys.some((x) => Math.floor(x.at / 1000) === Math.floor(newest / 1000)));
  console.log(`     у cookie влазить ${keptGuys.length} обранців із найдовшими записами (${bigEnc.length} симв.)`);
  // Обʼєднання: Safari стер localStorage → усе повертається з копії; свіжіше локальне не затирається.
  const restored = mergeStores(parseStore(null), back);
  ok("копія: порожній браузер + копія → усе відновлено", Object.keys(restored.girls[girl].guys).length === 12);
  const fresher = recordDraw(st, girl, guyKey("Новий", 30), { name: "Новий", age: 30 }, 11, 1_700_009_000_000).store;
  const merged = mergeStores(fresher, back);
  ok("копія: свіжі локальні записи не губляться при обʼєднанні", Object.keys(merged.girls[girl].guys).length === 13 && getGuy(merged, girl, first)?.chosen === 77);
}

// 10. Відбиток обранця (імʼя 10% + вік 5% + країна 60% + система 25%) × випадковість
{
  const andriy = { name: normalizeName("Андрій"), age: 27, country: "UA" };
  const s = base.draw.personalTilt;
  const w = base.draw.imprintWeights;
  ok("відбиток: частки — імʼя 10%, вік 5%, країна 60%, система 25%", w.name === 0.1 && w.age === 0.05 && w.country === 0.6 && w.system === 0.25);
  const fixed1 = personalTilt(andriy, null);
  const fixed2 = personalTilt({ ...andriy, name: normalizeName(" андрій ") }, null);
  ok("відбиток: стала частина (імʼя + вік + країна) однакова для того самого обранця", JSON.stringify(fixed1) === JSON.stringify(fixed2));
  const full1 = personalTilt(andriy, seeded(1));
  const full2 = personalTilt(andriy, seeded(2));
  ok("відбиток: системна частина нова на кожну спробу", JSON.stringify(full1) !== JSON.stringify(full2));
  let inBounds = true;
  for (let i = 0; i < 2000; i++) {
    const t = personalTilt({ name: `імʼя ${i}`, age: 18 + (i % 80), country: `C${i % 50}` }, seeded(i));
    if (!Object.values(t).every((m) => m >= 1 / (1 + s) - 1e-9 && m <= 1 + s + 1e-9)) inBounds = false;
  }
  ok(`відбиток: кожен множник у межах ±${Math.round(s * 100)}%`, inBounds);
  // Внесок складових: зміна країни зсуває відбиток найбільше, потім імʼя, потім вік.
  const shift = (a: ReturnType<typeof personalTilt>, b: ReturnType<typeof personalTilt>) =>
    (Object.keys(a) as SizeArchetypeKey[]).reduce((acc, k) => acc + Math.abs(Math.log(a[k]) - Math.log(b[k])), 0);
  let dCountry = 0;
  let dName = 0;
  let dAge = 0;
  const K = 3000;
  for (let i = 0; i < K; i++) {
    const g = { name: `імʼя ${i}`, age: 18 + (i % 60), country: `C${i}` };
    const t = personalTilt(g, null);
    dCountry += shift(t, personalTilt({ ...g, country: `D${i}` }, null)) / K;
    dName += shift(t, personalTilt({ ...g, name: `інше ${i}` }, null)) / K;
    dAge += shift(t, personalTilt({ ...g, age: g.age + 61 }, null)) / K;
  }
  const rN = dName / dCountry;
  const rA = dAge / dCountry;
  ok(
    "відбиток: країна важить у 6 разів більше за імʼя і в 12 — за вік (±15%)",
    Math.abs(rN - 1 / 6) < 0.025 && Math.abs(rA - 1 / 12) < 0.0125,
    `імʼя/країна ${rN.toFixed(3)}, вік/країна ${rA.toFixed(3)}`,
  );
  // Той самий обранець — різні карти: вирішує випадковість.
  const first = new Set<number>();
  const sys = seeded(500);
  for (let i = 0; i < 200; i++) first.add(drawSizeCard(new Set(), seeded(1000 + i), base, personalTilt(andriy, sys))!.index);
  ok("відбиток: той самий «Андрій, 27» отримує різні карти (200 спроб → багато різних)", first.size > 30, `різних карт: ${first.size}`);
  // Для одного обранця частоти відповідають його шансам (усереднено по системній частині).
  const pt: Partial<Record<SizeArchetypeKey, number>> = {};
  const hitsT: Partial<Record<SizeArchetypeKey, number>> = {};
  const rngT = seeded(77);
  const sysT = seeded(78);
  const NT = 60_000;
  for (let i = 0; i < NT; i++) {
    const t = personalTilt(andriy, sysT);
    const q = archetypeProbabilities(base, t);
    for (const k of Object.keys(q) as SizeArchetypeKey[]) pt[k] = (pt[k] ?? 0) + q[k] / NT;
    const c = drawSizeCard(new Set(), rngT, base, t)!;
    hitsT[c.archetype] = (hitsT[c.archetype] ?? 0) + 1;
  }
  const worstT = Math.max(...(Object.keys(pt) as SizeArchetypeKey[]).map((k) => Math.abs((hitsT[k] ?? 0) / NT - pt[k]!)));
  ok("відбиток: симуляція одного обранця збігається з його шансами (±0,6 п.п.)", worstT < 0.006, `відхилення ${(100 * worstT).toFixed(2)} п.п.`);
  // По всіх людях і країнах разом частки лишаються реалістичними.
  const p = archetypeProbabilities();
  const avg: Partial<Record<SizeArchetypeKey, number>> = {};
  const M = 20_000;
  const sysM = seeded(9);
  for (let i = 0; i < M; i++) {
    const q = archetypeProbabilities(base, personalTilt({ name: `імʼя ${i}`, age: 18 + (i % 60), country: `C${i % 400}` }, sysM));
    for (const k of Object.keys(q) as SizeArchetypeKey[]) avg[k] = (avg[k] ?? 0) + q[k] / M;
  }
  const worstAvg = Math.max(...(Object.keys(p) as SizeArchetypeKey[]).map((k) => Math.abs((avg[k] ?? 0) - p[k])));
  ok("відбиток: середні частки по 20 000 обранців з 400 країн як без відбитка (±1 п.п.)", worstAvg < 0.01, `відхилення ${(100 * worstAvg).toFixed(2)} п.п.`);
  const fmt = (q: Record<SizeArchetypeKey, number>) =>
    (Object.keys(p) as SizeArchetypeKey[]).map((k) => `${k} ${(100 * q[k]).toFixed(1)}%`).join(", ");
  console.log(`     без відбитка:            ${fmt(p)}`);
  console.log(`     «Андрій, 27, UA» (сер.): ${fmt(pt as Record<SizeArchetypeKey, number>)}`);
  const onlyCountry = { ...base, draw: { ...base.draw, imprintWeights: { name: 0, age: 0, country: w.country, system: 0 } } };
  const uaTilt = personalTilt({ name: "", age: 0, country: "UA" }, null, onlyCountry);
  console.log(`     лише частка країни UA:   ${fmt(archetypeProbabilities(base, uaTilt))}`);
  const meanLen = (q: Tilt | null) => {
    const probs = sizeProbabilities(new Set(), base, q);
    let m = 0;
    for (const c of base.cards) m += (probs.get(c.index) ?? 0) * c.lengthCm;
    return m;
  };
  console.log(`     середня довжина: без відбитка ${meanLen(null).toFixed(2)} см; з часткою країни UA ${meanLen(uaTilt).toFixed(2)} см`);
}

// 10б. «Спробувати удачу ще раз» — точний шанс «долі»: 25% на 2-й, 45% за три (рішення власника 2026-12-01)
{
  const andriy = { name: normalizeName("Андрій"), age: 27, country: "UA" };
  const simulate = (b: typeof base, n: number, seed: number) => {
    const rng = seeded(seed);
    let fate2 = 0;
    let same2 = 0;
    let fateAny = 0;
    let heart = 0;
    for (let i = 0; i < n; i++) {
      const draws = [drawSizeCard(new Set(), rng, b, personalTilt(andriy, rng, b))!.index];
      for (let a = 2; a <= 3; a++) {
        draws.push(drawRetryCard(draws, rng, b, personalTilt(andriy, rng, b))!.index);
        if (a === 2 && fateKind(draws)) fate2++;
        if (a === 2 && draws[0] === draws[1]) same2++;
      }
      if (fateKind(draws.slice(0, 2)) || fateKind(draws)) fateAny++;
      if (needsHeartChoice(draws)) heart++;
    }
    return { fate2: fate2 / n, same2: same2 / n, fateAny: fateAny / n, heart: heart / n };
  };
  const N = 40_000;
  const now = simulate(base, N, 31);
  const pct = (x: number) => `${(100 * x).toFixed(1)}%`;
  const [f2, f3] = base.draw.retry.fate;
  const wantAny = f2 + (1 - f2) * f3;
  ok(`повтор: «доля» на 2-й спробі ≈ ${pct(f2)} (±1,2 п.п.)`, Math.abs(now.fate2 - f2) < 0.012, pct(now.fate2));
  ok(`повтор: «доля» за три спроби ≈ ${pct(wantAny)} (±1,2 п.п.)`, Math.abs(now.fateAny - wantAny) < 0.012, pct(now.fateAny));
  ok(`повтор: три різні карти (вибір серцем) ≈ ${pct(1 - wantAny)} (±1,2 п.п.)`, Math.abs(now.heart - (1 - wantAny)) < 0.012, pct(now.heart));
  ok("повтор: та сама карта на 2-й спробі ≈ fate × sameCardShare (±1 п.п.)", Math.abs(now.same2 - f2 * base.draw.retry.sameCardShare) < 0.01, pct(now.same2));
  ok("повтор: без попередніх карт — звичайне тасування", drawRetryCard([], seeded(5), base) !== null);
  const was = { fate2: 0.17, fateAny: 0.44, heart: 0.56 };
  console.log(`     «доля» на 2-й спробі: ${pct(now.fate2)} (та сама карта ${pct(now.same2)}); звичайне тасування давало ~${pct(was.fate2)}`);
  console.log(`     «доля» за 3 спроби: було ${pct(was.fateAny)} → тепер ${pct(now.fateAny)}; вибір серцем: було ${pct(was.heart)} → тепер ${pct(now.heart)}`);
}

// 10в. Статистика для адмінки (PostHog) — розбір відповідей і безпечні запити
{
  ok("статистика: період лише 7/30/90, інакше 30", parsePeriod("7") === 7 && parsePeriod("90") === 90 && parsePeriod("1; DROP") === 30 && parsePeriod(null) === 30);
  const q = statsQueries(30, excludedDevices("abc-12345678, bad'id"));
  const all = q.events + q.perDevice + q.daily + q.breakdown;
  ok("статистика: кожен запит — лише живий сайт ellen-soul.com", (all.match(/properties\.\$host IN \('ellen-soul\.com', 'www\.ellen-soul\.com'\)/g) ?? []).length >= 10);
  ok("статистика: тестові пристрої виключено, сміття з env відкинуто", all.includes("'abc-12345678'") && all.includes(`'${TEST_DEVICES[0]}'`) && !all.includes("bad'id"));
  ok("статистика: у запитах немає ідентифікаторів пристроїв назовні", !/SELECT\s+distinct_id/i.test(q.events + q.daily + q.breakdown) && /GROUP BY guys/.test(q.perDevice));
  const st = shapeStats(30, {
    events: [["tool_viewed", 40, 30], ["banana_drawn", 25, 9], ["banana_save", 4, 3]],
    perDevice: [[1, 5, 8], [2, 2, 6], [4, 1, 6], [12, 1, 20]],
    daily: [["2026-12-01", 13, 25, 9, 4]],
    breakdown: [["lang", "uk", 10], ["lang", "ru", 3], ["region", "UA", 12], ["card2", "cut", 1], ["nope", "x", 5]],
  }, new Date("2026-12-01T12:00:00Z"));
  ok("статистика: відкрили / зробили розклад", st.views.devices === 30 && st.devices.total === 9 && st.events.banana_drawn.n === 25);
  ok("статистика: обранці з пристрою — сума, середнє, максимум", st.devices.guys === 5 + 4 + 4 + 12 && st.devices.maxGuys === 12 && st.devices.avgGuys === 2.8 && st.devices.draws === 40);
  ok("статистика: кошики 1 / 2 / 3–4 / 11+", st.devices.buckets.find((b) => b.label === "1")!.devices === 5 && st.devices.buckets.find((b) => b.label === "3–4")!.devices === 1 && st.devices.buckets.find((b) => b.label === "11+")!.devices === 1);
  ok("статистика: розбивки й невідомі види відкинуто", st.breakdown.lang.uk === 10 && st.breakdown.region.UA === 12 && !("nope" in st.breakdown));
}

// 11. Вік обранця
{
  ok("вік: 17 → ще рано", ageTier(17) === "underage");
  ok("вік: 18 і 64 → звичайний", ageTier(18) === "adult" && ageTier(64) === "adult");
  ok("вік: 65 і 89 → витриманий", ageTier(65) === "mature" && ageTier(89) === "mature");
  ok("вік: 90 і 120 → легенда (з картою)", ageTier(90) === "legend" && ageTier(120) === "legend");
  ok("вік: 0, 121, NaN, 25,5 → помилка", ["invalid"].includes(ageTier(0)) && ageTier(121) === "invalid" && ageTier(NaN) === "invalid" && ageTier(25.5) === "invalid");
}

// 12. «Доля» на повторних спробах
{
  const byArch = (k: SizeArchetypeKey) => BANANA_BASE.cards.filter((c) => c.archetype === k).map((c) => c.index);
  const [c1, c2, c3] = byArch("classic");
  const giant = byArch("giant")[0];
  const mini = byArch("mini")[0];
  ok("доля: одна спроба — ні", fateKind([c1]) === null);
  ok("доля: та сама карта втретє, між ними інша → same", fateKind([giant, mini, giant]) === "same");
  ok("доля: 2 спроби, та сама карта → same", fateKind([mini, mini]) === "same");
  ok("доля: той самий архетип → similar", fateKind([c1, c2]) === "similar");
  ok("доля: утретє той самий архетип → triple", fateKind([c1, c2, c3]) === "triple");
  ok("доля: різні архетипи → ні", fateKind([giant, mini]) === null);
  ok("вибір серцем: три різні архетипи → так", needsHeartChoice([giant, mini, c1]));
  ok("вибір серцем: два однакові архетипи → ні (це доля)", !needsHeartChoice([c1, giant, c2]) && !needsHeartChoice([giant, mini]));
}

// 13. Регіон: країна → часовий пояс → Україна
{
  ok("регіон: UA → Україна, PL → Європа, TR → Азія, EG → Африка", regionFromCountry("UA") === "UA" && regionFromCountry("pl") === "EU" && regionFromCountry("TR") === "AS" && regionFromCountry("EG") === "AF");
  ok("регіон: US, MX → Північна Америка; BR → Південна", regionFromCountry("US") === "NA" && regionFromCountry("MX") === "NA" && regionFromCountry("BR") === "SA");
  ok("регіон: Австралія — немає статистики → null", regionFromCountry("AU") === null);
  ok("регіон: Europe/Kyiv → Україна, Europe/Berlin → Європа", regionFromTimeZone("Europe/Kyiv") === "UA" && regionFromTimeZone("Europe/Berlin") === "EU");
  ok("регіон: America/Sao_Paulo → Південна, America/New_York → Північна", regionFromTimeZone("America/Sao_Paulo") === "SA" && regionFromTimeZone("America/New_York") === "NA" && regionFromTimeZone("America/Argentina/Buenos_Aires") === "SA");
  ok("регіон: країна важливіша за пояс", detectRegion("DE", "Europe/Kyiv", "UA").region === "EU");
  ok("регіон: нічого не відомо → Україна", detectRegion(null, "Australia/Sydney", "UA").region === "UA" && detectRegion(null, null, "UA").source === "default");
}

// 14. Смайли не косі: емодзі відокремлюються від тексту
{
  const parts = splitEmoji("Хай дозріває 🌱 Залишилось 👨‍👩‍👧 ще 😏");
  ok("смайли: емодзі окремими шматками (з ZWJ)", parts.filter((p) => p.emoji).map((p) => p.text).join("|") === "🌱|👨‍👩‍👧|😏");
  ok("смайли: текст без емодзі — один шматок", splitEmoji("Розмах почуттів").length === 1 && !splitEmoji("Розмах почуттів")[0].emoji);
}
