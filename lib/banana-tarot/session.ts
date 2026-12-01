/**
 * «Памʼять» Banana Tarot — лише в браузері: localStorage + копія в cookie (див. «Резервна копія» нижче).
 * Повні імена нікуди не йдуть; сервер лише повертає браузеру його ж стислу копію й нічого не зберігає.
 *
 * Дівчина → її обранці → до MAX_ATTEMPTS спроб на кожного. Дівчину впізнаємо за хешем її імені,
 * обранця — за хешем «імʼя|вік». Повних імен не зберігаємо: для колекції — маска «А*****» і вік. Функції чисті: приймають стан і повертають новий — localStorage читає/пише сторінка.
 */

import type { Card2Status } from "./types";

export const STORAGE_KEY = "ellen-soul:banana-tarot:v2";
/** Скільки разів можна подивитися на одного обранця (перша карта + повтори). */
export const MAX_ATTEMPTS = 3;
/** На якому різному обранці дівчина — богиня. */
export const GODDESS_AT = 3;
/** З якого різного обранця дівчина — «Ненаситна» і починається колекція (рішення власника 2026-12-01). */
export const COLLECTION_AT = 7;
const MAX_GIRLS = 60;
const MAX_GUYS = 100;
const DECK_SIZE = 78;

export interface Card2Pick {
  status: Card2Status;
  card: number;
}

export interface GuyRecord {
  /** Маска імені «А*****» — для колекції (повне імʼя не зберігаємо). */
  masked: string;
  age: number;
  /** Карти-розміри за спробами (повтори можливі — це «доля»). */
  draws: number[];
  /** Карта, яку дівчина обрала серцем після трьох різних (інакше null). */
  chosen: number | null;
  /** Друга карта — одна на обранця. */
  card2: Card2Pick | null;
  at: number;
}

export interface GirlRecord {
  guys: Record<string, GuyRecord>;
  /** Оверлей «богиня» вже показано. */
  goddess: boolean;
  /** Оверлей «Ненаситна» (7-й обранець, пропозиція зберегти колекцію) вже показано. */
  insatiable: boolean;
  at: number;
}

export interface BananaStore {
  v: 2;
  girls: Record<string, GirlRecord>;
}

export function emptyStore(): BananaStore {
  return { v: 2, girls: {} };
}

const isCard = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < DECK_SIZE;
const STATUSES: readonly string[] = ["uncut", "cut"];
const num = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : d);

function sanitizeGuy(g: unknown): GuyRecord | null {
  if (!g || typeof g !== "object") return null;
  const r = g as Record<string, unknown>;
  const draws = Array.isArray(r.draws) ? r.draws.filter(isCard).slice(0, MAX_ATTEMPTS) : [];
  if (draws.length === 0) return null;
  const c2 = r.card2 as Record<string, unknown> | null | undefined;
  return {
    masked: typeof r.masked === "string" ? r.masked.slice(0, 16) : "?",
    age: num(r.age),
    draws,
    chosen: isCard(r.chosen) && draws.includes(r.chosen) ? r.chosen : null,
    card2:
      c2 && typeof c2 === "object" && STATUSES.includes(c2.status as string) && isCard(c2.card)
        ? { status: c2.status as Card2Status, card: c2.card as number }
        : null,
    at: num(r.at),
  };
}

/** Прочитати збережений стан; будь-яке сміття (чи стара версія) → порожній стан. */
export function parseStore(raw: string | null): BananaStore {
  if (!raw) return emptyStore();
  try {
    const d = JSON.parse(raw) as { v?: unknown; girls?: unknown };
    if (d?.v !== 2 || !d.girls || typeof d.girls !== "object") return emptyStore();
    const girls: Record<string, GirlRecord> = {};
    for (const [k, g] of Object.entries(d.girls as Record<string, unknown>)) {
      if (!g || typeof g !== "object") continue;
      const r = g as Record<string, unknown>;
      const guys: Record<string, GuyRecord> = {};
      for (const [gk, guy] of Object.entries((r.guys as Record<string, unknown>) ?? {})) {
        const s = sanitizeGuy(guy);
        if (s) guys[gk] = s;
      }
      girls[k] = {
        guys,
        goddess: r.goddess === true,
        insatiable: r.insatiable === true,
        at: num(r.at),
      };
    }
    return { v: 2, girls };
  } catch {
    return emptyStore();
  }
}

export function serializeStore(store: BananaStore): string {
  return JSON.stringify(store);
}

/** «  Олена » і «олена» — та сама людина; апострофи зводимо до одного. */
export function normalizeName(name: string): string {
  return name
    .normalize("NFC")
    .trim()
    .toLocaleLowerCase("uk")
    .replace(/[’'`ʼ]/g, "ʼ")
    .replace(/\s+/g, " ");
}

/** cyrb53 — короткий некриптографічний хеш (цього досить: це лише локальна мітка). */
function cyrb53(str: string, seed = 0): string {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export function girlKey(name: string): string {
  return cyrb53(`girl|${normalizeName(name)}`);
}

/** Ключ обранця не залежить від дівчини: той самий «Андрій, 27» — та сама перша карта всюди. */
export function guyKey(name: string, age: number): string {
  return cyrb53(`${normalizeName(name)}|${age}`);
}

/** «Андрій» → «А*****»: перша літера, далі зірочки замість літер (рішення власника 2026-12-01). */
export function maskName(name: string): string {
  const chars = Array.from(name.trim().replace(/\s+/g, " "));
  if (chars.length === 0) return "?";
  return chars[0].toLocaleUpperCase("uk") + "*".repeat(Math.min(chars.length - 1, 12));
}

export function getGuy(store: BananaStore, girl: string, guy: string): GuyRecord | null {
  return store.girls[girl]?.guys[guy] ?? null;
}

/** Скільки різних обранців у дівчини. */
export function guysCount(store: BananaStore, girl: string): number {
  return Object.keys(store.girls[girl]?.guys ?? {}).length;
}

function trimByAt<T extends { at: number }>(map: Record<string, T>, max: number): Record<string, T> {
  const keys = Object.keys(map);
  if (keys.length <= max) return map;
  const keep = keys.sort((a, b) => map[b].at - map[a].at).slice(0, max);
  return Object.fromEntries(keep.map((k) => [k, map[k]]));
}

// ── Резервна копія в cookie ───────────────────────────────────────────────
// Safari (iPhone/Mac) стирає localStorage, якщо сайт не відкривали 7 днів користування браузером.
// Тому памʼять дублюємо в cookie, який ставить сервер (`/api/banana-keep`, 400 днів, лише для цього шляху):
// такий cookie Safari не обрізає. Сервер нічого не зберігає — лише повертає браузеру його ж копію.
// Рішення власника 2026-12-01: памʼять обранців ≥ 6 місяців. Повних імен у копії немає — лише хеші,
// перша літера маски (кодом) + кількість зірочок, вік, карти й час.

/** Найбільша довжина копії: cookie має ліміт ~4096 байт разом з іменем. */
export const BACKUP_MAX_CHARS = 3800;
const BACKUP_PREFIX = "B1";
/** Символи, які проходять у cookie без кодування. */
export const BACKUP_CHARSET = /^[A-Za-z0-9_.~!*-]*$/;

const cardCode = (n: number) => n.toString(36).padStart(2, "0");
const secs36 = (ms: number) => Math.max(0, Math.floor(ms / 1000)).toString(36);

function encodeGuy(key: string, g: GuyRecord): string {
  const chars = Array.from(g.masked);
  const letter = (chars[0] ?? "?").codePointAt(0) ?? 63;
  const card2 = g.card2 ? `${g.card2.status === "cut" ? "c" : "u"}${cardCode(g.card2.card)}` : "-";
  return [
    key,
    letter.toString(36),
    Math.max(0, chars.length - 1),
    g.age,
    g.draws.map(cardCode).join(""),
    g.chosen === null ? "-" : cardCode(g.chosen),
    card2,
    secs36(g.at),
  ].join(".");
}

function encodeGirlHead(key: string, g: GirlRecord): string {
  return `${key}_${(g.goddess ? 1 : 0) + (g.insatiable ? 2 : 0)}_${secs36(g.at)}`;
}

/**
 * Стисла копія памʼяті для cookie. Не влазить — лишаються найновіші обранці (старші відкидаються).
 * Формат: «B1» + («!» + дівчина + («~» + обранець)*)*; лише символи BACKUP_CHARSET.
 */
export function encodeBackup(store: BananaStore, max = BACKUP_MAX_CHARS): string {
  const items = Object.entries(store.girls).flatMap(([gk, g]) =>
    Object.entries(g.guys).map(([k, guy]) => ({ gk, k, guy })),
  );
  items.sort((a, b) => b.guy.at - a.guy.at);
  const parts = new Map<string, string[]>();
  let size = BACKUP_PREFIX.length;
  for (const it of items) {
    if (!BACKUP_CHARSET.test(it.gk) || !BACKUP_CHARSET.test(it.k)) continue;
    const guy = encodeGuy(it.k, it.guy);
    const head = parts.has(it.gk) ? "" : `!${encodeGirlHead(it.gk, store.girls[it.gk])}`;
    const cost = head.length + 1 + guy.length;
    if (size + cost > max) break;
    size += cost;
    const list = parts.get(it.gk) ?? [];
    list.push(guy);
    parts.set(it.gk, list);
  }
  let out = BACKUP_PREFIX;
  for (const [gk, guys] of parts) out += `!${encodeGirlHead(gk, store.girls[gk])}~${guys.join("~")}`;
  return out;
}

/** Розібрати копію з cookie; сміття → порожній стан (усе проходить ту саму перевірку, що й localStorage). */
export function decodeBackup(text: string | null | undefined): BananaStore {
  if (!text || !text.startsWith(BACKUP_PREFIX) || text.length > BACKUP_MAX_CHARS + 200 || !BACKUP_CHARSET.test(text)) {
    return emptyStore();
  }
  const girls: Record<string, unknown> = {};
  for (const part of text.slice(BACKUP_PREFIX.length).split("!")) {
    if (!part) continue;
    const [head, ...guyParts] = part.split("~");
    const [gk, flags, gat] = head.split("_");
    if (!gk) continue;
    const f = Number.parseInt(flags ?? "0", 10) || 0;
    const guys: Record<string, unknown> = {};
    for (const gp of guyParts) {
      const [key, letter, stars, age, draws, chosen, card2, at] = gp.split(".");
      if (!key || !draws) continue;
      const cp = Number.parseInt(letter ?? "", 36);
      const first = Number.isInteger(cp) && cp > 32 && cp <= 0x10ffff ? String.fromCodePoint(cp) : "?";
      guys[key] = {
        masked: first + "*".repeat(Math.min(12, Math.max(0, Number.parseInt(stars ?? "0", 10) || 0))),
        age: Number(age),
        draws: (draws.match(/.{2}/g) ?? []).map((x) => Number.parseInt(x, 36)),
        chosen: !chosen || chosen === "-" ? null : Number.parseInt(chosen, 36),
        card2:
          !card2 || card2 === "-"
            ? null
            : { status: card2[0] === "c" ? "cut" : card2[0] === "u" ? "uncut" : "?", card: Number.parseInt(card2.slice(1), 36) },
        at: (Number.parseInt(at ?? "0", 36) || 0) * 1000,
      };
    }
    girls[gk] = { guys, goddess: (f & 1) === 1, insatiable: (f & 2) === 2, at: (Number.parseInt(gat ?? "0", 36) || 0) * 1000 };
  }
  return parseStore(JSON.stringify({ v: 2, girls }));
}

/**
 * Обʼєднати памʼять браузера з копією з cookie. Для того самого обранця перемагає новіший запис
 * (за рівного часу — той, де більше спроб; далі — локальний, бо в ньому точніший час і вибір серцем).
 */
export function mergeStores(local: BananaStore, backup: BananaStore): BananaStore {
  const girls: Record<string, GirlRecord> = { ...local.girls };
  for (const [gk, gb] of Object.entries(backup.girls)) {
    const ga = girls[gk];
    if (!ga) {
      girls[gk] = gb;
      continue;
    }
    const guys: Record<string, GuyRecord> = { ...ga.guys };
    for (const [k, yb] of Object.entries(gb.guys)) {
      const ya = guys[k];
      const newer = !ya || Math.floor(yb.at / 1000) > Math.floor(ya.at / 1000) || (Math.floor(yb.at / 1000) === Math.floor(ya.at / 1000) && yb.draws.length > ya.draws.length);
      if (newer) guys[k] = yb;
    }
    girls[gk] = {
      guys: trimByAt(guys, MAX_GUYS),
      goddess: ga.goddess || gb.goddess,
      insatiable: ga.insatiable || gb.insatiable,
      at: Math.max(ga.at, gb.at),
    };
  }
  return { v: 2, girls: trimByAt(girls, MAX_GIRLS) };
}

export interface DrawRecorded {
  store: BananaStore;
  /** Номер спроби для цього обранця (1…MAX_ATTEMPTS). */
  attempt: number;
  draws: number[];
  /** Різних обранців у дівчини після запису. */
  guys: number;
  newGuy: boolean;
  goddessNow: boolean;
  /** 7-й різний обранець: «Ненаситна» + пропозиція зберегти колекцію. */
  insatiableNow: boolean;
}

/** Записати карту для обранця. Понад MAX_ATTEMPTS — стан не змінюється (сторінка ховає кнопку). */
export function recordDraw(
  store: BananaStore,
  girl: string,
  guy: string,
  info: { name: string; age: number },
  card: number,
  now: number,
): DrawRecorded {
  const g: GirlRecord = store.girls[girl] ?? { guys: {}, goddess: false, insatiable: false, at: 0 };
  const prev = g.guys[guy];
  if (prev && prev.draws.length >= MAX_ATTEMPTS) {
    const count = Object.keys(g.guys).length;
    return {
      store,
      attempt: prev.draws.length,
      draws: prev.draws,
      guys: count,
      newGuy: false,
      goddessNow: false,
      insatiableNow: false,
    };
  }
  const draws = [...(prev?.draws ?? []), card];
  const guyRec: GuyRecord = {
    masked: maskName(info.name),
    age: info.age,
    draws,
    chosen: null,
    card2: prev?.card2 ?? null,
    at: now,
  };
  const guys = trimByAt({ ...g.guys, [guy]: guyRec }, MAX_GUYS);
  const count = Object.keys(guys).length;
  const newGuy = !prev;
  const goddessNow = newGuy && count >= GODDESS_AT && !g.goddess;
  const insatiableNow = newGuy && count >= COLLECTION_AT && !g.insatiable;
  const girlRec: GirlRecord = {
    guys,
    goddess: g.goddess || goddessNow,
    insatiable: g.insatiable || insatiableNow,
    at: now,
  };
  return {
    store: { v: 2, girls: trimByAt({ ...store.girls, [girl]: girlRec }, MAX_GIRLS) },
    attempt: draws.length,
    draws,
    guys: count,
    newGuy,
    goddessNow,
    insatiableNow,
  };
}

export function recordCard2(store: BananaStore, girl: string, guy: string, pick: Card2Pick, now: number): BananaStore {
  const g = store.girls[girl];
  const rec = g?.guys[guy];
  if (!g || !rec) return store;
  return {
    v: 2,
    girls: { ...store.girls, [girl]: { ...g, at: now, guys: { ...g.guys, [guy]: { ...rec, card2: pick, at: now } } } },
  };
}

/** Дівчина обрала серцем одну з трьох різних карт — вона й лишається за обранцем. */
export function recordChoice(store: BananaStore, girl: string, guy: string, card: number, now: number): BananaStore {
  const g = store.girls[girl];
  const rec = g?.guys[guy];
  if (!g || !rec || !rec.draws.includes(card)) return store;
  return {
    v: 2,
    girls: { ...store.girls, [girl]: { ...g, at: now, guys: { ...g.guys, [guy]: { ...rec, chosen: card, at: now } } } },
  };
}

/** Поточна карта обранця: обрана серцем, інакше остання. */
export function currentCard(rec: Pick<GuyRecord, "draws" | "chosen">): number {
  return rec.chosen ?? rec.draws[rec.draws.length - 1];
}

export interface CollectionRow {
  masked: string;
  age: number;
  /** Поточна карта обранця. */
  card: number;
}

/** Колекція дівчини — обранці в порядку останнього погляду на них. */
export function collection(store: BananaStore, girl: string): CollectionRow[] {
  const guys = Object.values(store.girls[girl]?.guys ?? {});
  return guys
    .sort((a, b) => a.at - b.at)
    .map((g) => ({ masked: g.masked, age: g.age, card: currentCard(g) }));
}
