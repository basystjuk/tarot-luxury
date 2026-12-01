/**
 * Banana Tarot — логіка шансів і витягування карт (чиста, без UI/AI/side-effects).
 *
 * Джерело правди — `./base.json` (правиться вручну за результатами практики).
 * Перша карта (розмір): шанс ∝ вага розміру × вага форми × ручний множник карти × відбиток обранця, де
 *   вага розміру = exp(−z² / (2·τ²)), z = (довжина − стандарт) / SD довжини;
 *   відбиток — множник архетипу до ±personalTilt, складений з імені (10%), віку (5%), країни (60%)
 *   і системи (25%, нова випадкова частка на кожну спробу) — частки в `draw.imprintWeights`, див. `personalTilt`.
 * Друга карта (обрізаний чи ні): стан за статистикою країни/регіону (частка обрізаних +
 *   `cutBonus`, колишній «напівобрізаний»), потім рівноймовірно карта з цим станом.
 * Випадковість — `crypto.getRandomValues`, як у «Карті дня»; для тестів rng передається явно.
 * Перевірки — `./__sanity__.ts` (`npm test`).
 */

import raw from "./base.json";
import type {
  AgeTier,
  BananaBase,
  BananaCard,
  Card2Status,
  FateKind,
  HandsStep,
  ImprintInput,
  ImprintPart,
  LengthHandsKey,
  RegionKey,
  Rng,
  SizeArchetypeKey,
  ThicknessHandsKey,
  Tilt,
} from "./types";

export type * from "./types";

export const BANANA_BASE = raw as unknown as BananaBase;

const CARD2_STATUSES: Card2Status[] = ["uncut", "cut"];

/** Криптографічно випадкове число в [0, 1); без `crypto` — `Math.random` із попередженням. */
export function secureRandom(): number {
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint32Array) => Uint32Array } }).crypto;
  if (c?.getRandomValues) {
    const buf = new Uint32Array(1);
    c.getRandomValues(buf);
    return buf[0] / 0x100000000;
  }
  if (typeof console !== "undefined") console.warn("crypto.getRandomValues unavailable — falling back to Math.random");
  return Math.random();
}

/** На скільки SD довжина відходить від стандарту. */
export function zScore(lengthCm: number, base: BananaBase = BANANA_BASE): number {
  return (lengthCm - base.standard.lengthCm) / base.standard.lengthSdCm;
}

/** Ненормована вага карти для першого витягування (з особистим відбитком, якщо він є). */
export function cardWeight(card: BananaCard, base: BananaBase = BANANA_BASE, tilt?: Tilt | null): number {
  const z = zScore(card.lengthCm, base);
  const tau = base.draw.tau;
  const personal = tilt ? tilt[card.archetype] : 1;
  return Math.exp(-(z * z) / (2 * tau * tau)) * base.draw.shapeWeights[card.archetype] * card.weight * personal;
}

/** Шанси першої карти (сума = 1). `exclude` — індекси карт, які вже випадали цій людині. */
export function sizeProbabilities(
  exclude: ReadonlySet<number> = new Set(),
  base: BananaBase = BANANA_BASE,
  tilt?: Tilt | null,
): Map<number, number> {
  const out = new Map<number, number>();
  let total = 0;
  for (const c of base.cards) {
    if (exclude.has(c.index)) continue;
    const w = cardWeight(c, base, tilt);
    out.set(c.index, w);
    total += w;
  }
  if (total <= 0) return new Map();
  for (const [k, w] of out) out.set(k, w / total);
  return out;
}

/** Шанси архетипів першої карти (сума = 1); з `tilt` — для конкретного обранця. */
export function archetypeProbabilities(base: BananaBase = BANANA_BASE, tilt?: Tilt | null): Record<SizeArchetypeKey, number> {
  const out = Object.fromEntries(Object.keys(base.draw.shapeWeights).map((k) => [k, 0])) as Record<SizeArchetypeKey, number>;
  const p = sizeProbabilities(new Set(), base, tilt);
  for (const c of base.cards) out[c.archetype] += p.get(c.index) ?? 0;
  return out;
}

/** Зважений вибір; `null` — якщо нема з чого вибирати. */
export function pickWeighted<T>(items: readonly T[], weights: readonly number[], rng: Rng): T | null {
  const total = weights.reduce((s, w) => s + Math.max(w, 0), 0);
  if (items.length === 0 || total <= 0) return null;
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= Math.max(weights[i], 0);
    if (r < 0) return items[i];
  }
  // захист від похибки округлення: остання карта з ненульовою вагою
  for (let i = items.length - 1; i >= 0; i--) if (weights[i] > 0) return items[i];
  return null;
}

/** Карта-розмір: зважена випадковість (+ особистий відбиток обранця). `null` — якщо нема з чого. */
export function drawSizeCard(
  exclude: ReadonlySet<number> = new Set(),
  rng: Rng = secureRandom,
  base: BananaBase = BANANA_BASE,
  tilt?: Tilt | null,
): BananaCard | null {
  const pool = base.cards.filter((c) => !exclude.has(c.index));
  return pickWeighted(pool, pool.map((c) => cardWeight(c, base, tilt)), rng);
}

/**
 * «Спробувати удачу ще раз» — шанс «долі» задано точно (рішення власника 2026-12-01: 25% на 2-й спробі,
 * 45% за три спроби, решта — три різні карти й вибір серцем). На спробі k «доля» випадає з імовірністю
 * `draw.retry.fate[k-2]`: тоді `sameCardShare` — та сама карта, решта — інша карта архетипу однієї з попередніх.
 * Інакше — карта архетипу, якого ще не було (за звичайними вагами з відбитком), тож «доля» не стається.
 */
export function drawRetryCard(
  previous: readonly number[],
  rng: Rng = secureRandom,
  base: BananaBase = BANANA_BASE,
  tilt?: Tilt | null,
): BananaCard | null {
  const prev = previous
    .map((i) => base.cards.find((c) => c.index === i))
    .filter((c): c is BananaCard => Boolean(c));
  if (prev.length === 0) return drawSizeCard(new Set(), rng, base, tilt);
  const { fate, sameCardShare } = base.draw.retry;
  const p = fate[Math.min(prev.length - 1, fate.length - 1)] ?? 0;
  const pickPrev = () => prev[Math.min(prev.length - 1, Math.floor(rng() * prev.length))];
  const weighted = (pool: BananaCard[]) => pickWeighted(pool, pool.map((c) => cardWeight(c, base, tilt)), rng);
  if (rng() < p) {
    if (rng() < sameCardShare) return pickPrev();
    const arch = pickPrev().archetype;
    return weighted(base.cards.filter((c) => c.archetype === arch && !previous.includes(c.index))) ?? pickPrev();
  }
  const seen = new Set(prev.map((c) => c.archetype));
  return weighted(base.cards.filter((c) => !seen.has(c.archetype))) ?? drawSizeCard(new Set(), rng, base, tilt);
}

/** Шанси станів для другої карти в регіоні (сума = 1); невідомий регіон — регіон за замовчуванням. */
export function card2Probabilities(
  region: RegionKey | undefined = undefined,
  base: BananaBase = BANANA_BASE,
): Record<Card2Status, number> {
  const stats = (region && base.card2.regions[region]) || base.card2.regions[base.card2.defaultRegion];
  const bonus = base.card2.cutBonus;
  return {
    uncut: (1 - stats.circumcisedShare) * (1 - bonus),
    cut: stats.circumcisedShare * (1 - bonus) + bonus,
  };
}

/** Друга карта: стан за шансами регіону, потім випадкова карта з цим станом (не та, що випала першою). */
export function drawCard2(
  region: RegionKey | undefined,
  excludeIndex: number | null,
  rng: Rng = secureRandom,
  base: BananaBase = BANANA_BASE,
): { status: Card2Status; card: BananaCard } | null {
  const p = card2Probabilities(region, base);
  const status = pickWeighted(CARD2_STATUSES, CARD2_STATUSES.map((s) => p[s]), rng);
  if (!status) return null;
  const pool = base.cards.filter((c) => c.card2 === status && c.index !== excludeIndex);
  const card = pickWeighted(pool, pool.map(() => 1), rng);
  return card ? { status, card } : null;
}

function stepKey<K extends string>(steps: HandsStep<K>[], value: number): K {
  const hit = steps.find((s) => s.maxCm === null || value <= s.maxCm);
  return (hit ?? steps[steps.length - 1]).key;
}

/** Детермінований генератор із рядка (FNV-1a → mulberry32) — для особистого відбитка обранця. */
export function seededRandom(seed: string): Rng {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const IMPRINT_PARTS: readonly ImprintPart[] = ["name", "age", "country", "system"];

/**
 * Особистий відбиток обранця: кожен архетип отримує множник у межах [1/(1+s), 1+s] (s = draw.personalTilt),
 * симетрично в логарифмі. Множник складається з чотирьох незалежних частин за вагами `draw.imprintWeights`:
 * імʼя, вік і країна — сталі (своє «насіння» в кожної: усі Андрії мають ту саму частку імені, усі 27-річні —
 * ту саму частку віку, усі з України — ту саму частку країни); система — нова випадкова частка на кожну спробу.
 * `systemRng = null` — лише стала частина (для тестів і пояснень). Саму карту потім тягне випадковість.
 */
export function personalTilt(
  input: ImprintInput,
  systemRng: Rng | null = secureRandom,
  base: BananaBase = BANANA_BASE,
): Tilt {
  const s = Math.max(0, base.draw.personalTilt ?? 0);
  const w = base.draw.imprintWeights;
  const span = Math.log(1 + s);
  const sources: Record<ImprintPart, Rng | null> = {
    name: seededRandom(`imprint|name|${input.name}`),
    age: seededRandom(`imprint|age|${input.age}`),
    country: seededRandom(`imprint|country|${input.country.trim().toUpperCase()}`),
    system: systemRng,
  };
  const keys = Object.keys(base.draw.shapeWeights).sort() as SizeArchetypeKey[];
  const out = {} as Tilt;
  for (const k of keys) {
    let x = 0;
    for (const part of IMPRINT_PARTS) {
      const rng = sources[part];
      if (rng) x += (w[part] ?? 0) * (rng() * 2 - 1);
    }
    out[k] = Math.exp(x * span);
  }
  return out;
}

/** Віковий рівень обранця за порогами з бази. */
export function ageTier(age: number, base: BananaBase = BANANA_BASE): AgeTier {
  const a = base.age;
  if (!Number.isInteger(age) || age < 1 || age > a.max) return "invalid";
  if (age < a.min) return "underage";
  if (age >= a.legend) return "legend";
  if (age >= a.mature) return "mature";
  return "adult";
}

/**
 * «Доля» для останньої спроби: порівнюємо з попередніми картами того самого обранця.
 * Утретє той самий архетип → triple; та сама карта → same; той самий архетип → similar.
 */
export function fateKind(draws: readonly number[], base: BananaBase = BANANA_BASE): FateKind | null {
  if (draws.length < 2) return null;
  const arch = (i: number) => base.cards.find((c) => c.index === i)?.archetype;
  const last = draws[draws.length - 1];
  const prev = draws.slice(0, -1);
  if (draws.length >= 3 && prev.every((p) => arch(p) === arch(last))) return "triple";
  if (prev.includes(last)) return "same";
  if (prev.some((p) => arch(p) === arch(last))) return "similar";
  return null;
}

/** Три спроби — три різні архетипи: доля не підказала, тож дівчина обирає серцем. */
export function needsHeartChoice(draws: readonly number[], base: BananaBase = BANANA_BASE): boolean {
  if (draws.length < 3) return false;
  const arch = new Set(draws.map((i) => base.cards.find((c) => c.index === i)?.archetype));
  return arch.size === draws.length;
}

/** Ключі жартів «руки» для довжини й товщини (тексти — у translations). */
export function handsKeys(
  lengthCm: number,
  thicknessCm: number,
  base: BananaBase = BANANA_BASE,
): { length: LengthHandsKey; thickness: ThicknessHandsKey } {
  return { length: stepKey(base.hands.length, lengthCm), thickness: stepKey(base.hands.thickness, thicknessCm) };
}

/** Перевірка цілісності бази після ручних правок; порожній список — усе гаразд. */
export function validateBase(base: BananaBase = BANANA_BASE): string[] {
  const errors: string[] = [];
  const { standard: st, draw, card2, cards } = base;
  if (cards.length !== 78) errors.push(`карт ${cards.length}, а має бути 78`);
  const idx = new Set(cards.map((c) => c.index));
  for (let i = 0; i < 78; i++) if (!idx.has(i)) errors.push(`немає карти з індексом ${i}`);

  const lo = st.lengthCm - 3 * st.lengthSdCm - 0.05;
  const hi = st.lengthCm + 3 * st.lengthSdCm + 0.05;
  const tlo = st.thicknessCm - 3 * st.thicknessSdCm - 0.05;
  const thi = st.thicknessCm + 3 * st.thicknessSdCm + 0.05;
  // Унікальний саме РОЗМІР (довжина + товщина): унікальні довжини не вміщаються в ±3 SD
  // (вище стандарту 58 карт, а місць по 0,1 см до 19,2 см — 50).
  const sizes = new Map<string, number>();
  const types = new Map(base.types.map((t) => [t.code, t]));
  const onStep = (v: number) => Math.abs(v * 10 - Math.round(v * 10)) < 1e-6;
  for (const c of cards) {
    const key = `${c.lengthCm.toFixed(1)}×${c.thicknessCm.toFixed(1)}`;
    if (sizes.has(key)) errors.push(`однаковий розмір ${key} см у карт ${sizes.get(key)} і ${c.index}`);
    sizes.set(key, c.index);
    if (!onStep(c.lengthCm) || !onStep(c.thicknessCm)) errors.push(`карта ${c.index}: розмір має бути з кроком 0,1 см`);
    if (c.lengthCm < lo || c.lengthCm > hi) errors.push(`карта ${c.index}: довжина ${c.lengthCm} поза ±3 SD`);
    if (c.thicknessCm < tlo || c.thicknessCm > thi) errors.push(`карта ${c.index}: товщина ${c.thicknessCm} поза ±3 SD`);
    if (!(c.archetype in draw.shapeWeights)) errors.push(`карта ${c.index}: невідомий архетип ${c.archetype}`);
    const t = types.get(c.type);
    if (!t) errors.push(`карта ${c.index}: невідомий вид ${c.type}`);
    else if (t.archetype !== c.archetype) errors.push(`карта ${c.index}: вид ${c.type} належить до ${t.archetype}`);
    if (!CARD2_STATUSES.includes(c.card2)) errors.push(`карта ${c.index}: невідомий стан ${c.card2}`);
    if (!(c.weight >= 0)) errors.push(`карта ${c.index}: weight має бути ≥ 0`);
    if (!Number.isInteger(c.photo) || c.photo < 0 || c.photo > 77) errors.push(`карта ${c.index}: photo поза 0–77`);
  }
  for (const s of CARD2_STATUSES) {
    if (cards.filter((c) => c.card2 === s).length < 2) errors.push(`для стану ${s} замало карт (потрібно ≥ 2)`);
  }
  if (!(draw.tau > 0)) errors.push("tau має бути > 0");
  for (const [k, w] of Object.entries(draw.shapeWeights)) if (!(w >= 0)) errors.push(`вага форми ${k} має бути ≥ 0`);
  if (!(card2.cutBonus >= 0 && card2.cutBonus <= 0.5)) errors.push("cutBonus має бути 0–0,5");
  if (!(draw.personalTilt >= 0 && draw.personalTilt <= 1)) errors.push("personalTilt має бути 0–1");
  const iw = draw.imprintWeights;
  if (!iw || IMPRINT_PARTS.some((k) => !(iw[k] >= 0))) errors.push("imprintWeights: потрібні name, age, country, system ≥ 0");
  else if (Math.abs(IMPRINT_PARTS.reduce((acc, k) => acc + iw[k], 0) - 1) > 1e-6) errors.push("imprintWeights: сума має бути 1");
  const rt = draw.retry;
  if (!rt || !Array.isArray(rt.fate) || rt.fate.length === 0 || rt.fate.some((x) => !(x >= 0 && x <= 1)) || !(rt.sameCardShare >= 0 && rt.sameCardShare <= 1)) {
    errors.push("retry: fate — шанси 0–1 для 2-ї й 3-ї спроби, sameCardShare 0–1");
  }
  if (!card2.regions[card2.defaultRegion]) errors.push(`немає регіону за замовчуванням ${card2.defaultRegion}`);
  for (const [k, r] of Object.entries(card2.regions)) {
    if (!(r.circumcisedShare >= 0 && r.circumcisedShare <= 1)) errors.push(`регіон ${k}: частка поза 0–1`);
  }
  const ag = base.age;
  if (!ag || !(ag.min > 0 && ag.min < ag.mature && ag.mature < ag.legend && ag.legend <= ag.max)) {
    errors.push("вікові пороги мають іти так: 0 < min < mature < legend ≤ max");
  }
  for (const steps of [base.hands.length, base.hands.thickness] as HandsStep<string>[][]) {
    if (steps[steps.length - 1]?.maxCm !== null) errors.push("останній крок «руки» має бути без межі (maxCm: null)");
    for (let i = 1; i < steps.length - 1; i++) {
      const a = steps[i - 1].maxCm;
      const b = steps[i].maxCm;
      if (a === null || b === null || b <= a) errors.push("кроки «руки» мають іти за зростанням");
    }
  }
  return errors;
}
