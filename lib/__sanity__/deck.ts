/**
 * Перевірки колоди сайту (BACKLOG W34): усі 78 карт і сорочка лежать у `public/tarot/<id>/`
 * в обох розмірах і мають пропорцію з `lib/tarot/deck.json` — тоді кожна рамка заповнена без
 * обрізання й порожніх смуг. Картинки знає лише `lib/tarot/deck.ts`: шлях до файлу карти,
 * вписаний деінде в коді, — помилка. Частина `npm test`, без мережі.
 */

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { TAROT_CARDS } from "../data/tarot-cards";
import {
  CARD_RATIO,
  COVER_SCRIPT,
  DECK,
  DECK_COVERS,
  DEFAULT_COVER,
  cardFace,
  cardHeight,
  coverImage,
  parseCover,
  type CardSize,
} from "../tarot/deck";

function eq(label: string, actual: unknown, expected: unknown) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    console.error(`FAIL ${label}\n  expected: ${e}\n  actual:   ${a}`);
    process.exitCode = 1;
  } else {
    console.log(`OK   ${label}`);
  }
}

/** Width and height of a WebP file from its header (VP8, VP8L or VP8X). */
function webpSize(file: string): [number, number] | null {
  const b = readFileSync(file);
  if (b.toString("ascii", 0, 4) !== "RIFF" || b.toString("ascii", 8, 12) !== "WEBP") return null;
  const chunk = b.toString("ascii", 12, 16);
  if (chunk === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (chunk === "VP8L") {
    const bits = b.readUInt32LE(21);
    return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)];
  }
  if (chunk === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  return null;
}

const publicFile = (url: string) => join(process.cwd(), "public", url);
const SIZES: CardSize[] = ["full", "sm"];

// 1. Порядок карт: TAROT_CARDS[i] — карта i (інструменти беруть картинку за номером).
eq("1.1 у колоді 78 карт", TAROT_CARDS.length, 78);
eq("1.2 номер карти = її місце в списку", TAROT_CARDS.every((c, i) => c.index === i), true);
eq("1.3 у картах немає власних шляхів до картинок", TAROT_CARDS.some((c) => "image" in c), false);

// 2. Файли: усі лицьові й сорочка, в обох розмірах, розмір — як у deck.json.
for (const size of SIZES) {
  const urls = [...TAROT_CARDS.map((c) => cardFace(c.index, size)), coverImage(size)];
  const missing = urls.filter((u) => !existsSync(publicFile(u)));
  eq(`2.1 ${size}: 78 карт і сорочка на місці`, missing, []);
  const wrong = urls
    .filter((u) => existsSync(publicFile(u)))
    .map((u) => [u, webpSize(publicFile(u))] as const)
    .filter(([, wh]) => JSON.stringify(wh) !== JSON.stringify(DECK.files[size]))
    .map(([u, wh]) => `${u} ${wh?.join("×") ?? "не WebP"}`);
  eq(`2.2 ${size}: усі файли ${DECK.files[size].join("×")}`, wrong, []);
  const [w, h] = DECK.files[size];
  eq(`2.3 ${size}: пропорція файлів = пропорція колоди (рамка без смуг)`, Math.abs(w / h - CARD_RATIO) / CARD_RATIO < 0.002, true);
  const heavy = urls.filter((u) => existsSync(publicFile(u)) && statSync(publicFile(u)).size > (size === "full" ? 320_000 : 80_000));
  eq(`2.4 ${size}: жоден файл не важчий за ${size === "full" ? "320" : "80"} КБ`, heavy, []);
}
eq("2.5 висота карти 200 px — з пропорції", Math.round(cardHeight(200)), Math.round((200 * DECK.height) / DECK.width));

// 3. Зайвого немає: у public/tarot лише тека колоди (старі NN.webp / NN.jpg прибрано).
eq("3.1 public/tarot — лише тека колоди", readdirSync(join(process.cwd(), "public", "tarot")), [DECK.id]);
const deckDir = join(process.cwd(), "public", "tarot", DECK.id);
eq("3.2 у теці колоди — 78 карт, сорочка й мініатюри", readdirSync(deckDir).length, 78 + 1 + 1);

// 4. Шляхи до картинок карт — лише в lib/tarot/deck.ts.
{
  const roots = ["app", "components", "hooks", "lib", "contexts"];
  const hits: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(ts|tsx)$/.test(name) && !path.endsWith(join("lib", "tarot", "deck.ts"))) {
        const text = readFileSync(path, "utf8");
        if (/["'`]\/tarot\//.test(text)) hits.push(path);
      }
    }
  };
  for (const r of roots) if (existsSync(r)) walk(r);
  eq("4.1 «/tarot/…» ніде в коді, крім lib/tarot/deck.ts", hits, []);
}

// 5. Сорочка: дві, за замовчуванням Ellen Soul; скрипт у <head> — справжній JS.
eq("5.1 сорочки", [...DECK_COVERS], ["ellen", "standard"]);
eq("5.2 за замовчуванням — Ellen Soul", DEFAULT_COVER, "ellen");
eq("5.3 невідоме значення — Ellen Soul", [parseCover("standard"), parseCover("x"), parseCover(null)], ["standard", "ellen", "ellen"]);
let compiles = true;
try {
  new Function(COVER_SCRIPT);
} catch {
  compiles = false;
}
eq("5.4 скрипт сорочки в <head> компілюється", compiles, true);
eq("5.5 скрипт показує стандартну лише для «standard»", COVER_SCRIPT.includes('!=="standard")return'), true);
