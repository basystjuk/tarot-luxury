// The site's tarot deck from the owner's masters (BACKLOG W34, 2026-12-11).
//
// Every tool takes its cards from one place: the files below and lib/tarot/deck.json,
// which lib/tarot/deck.ts reads. A new deck = run this once on its folder, look at the
// result, commit public/tarot/<id>/ and lib/tarot/deck.json, remove the old folder.
//
//   node scripts/deck/import-deck.mjs "<folder with the PNG masters>" [deck id]
//
// The folder holds 78 faces and the deck's own back, named as the owner's files are:
//   00_the_fool.png … 21_the_world.png                  Major Arcana, by number
//   wands_01_ace.png, wands_02.png … wands_10.png,
//   wands_11_page, wands_12_knight, wands_13_queen, wands_14_king (and cups, swords, pentacles)
//   card_back.png (any name ending in card_back)        the back, «Стандартна» in the tools
// Plain numbers 00.png … 77.png (the site's order) work as well. PNG, because it keeps every
// pixel: the owner's WebP copies of 2026-12-09 were lossy for 57 of the 79 files.
//
// Out, all WebP from the masters (a 6–7 MB PNG stays out of git):
//   public/tarot/<id>/NN.webp      600 px wide — the card on screen (200 css px × 3) and in pictures
//   public/tarot/<id>/sm/NN.webp   240 px wide — journal, week, home page (up to 120 css px × 2)
//   public/tarot/<id>/back.webp, sm/back.webp
//   lib/tarot/deck.json            id and the masters' size: the frames take its ratio
//
// Stops without writing anything if a card is missing, doubled, or of another size.

import { createRequire } from "node:module";
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const sharp = createRequire(join(root, "package.json"))("sharp"); // comes with next

const SIZES = { full: 600, sm: 240 };
const QUALITY = 80;
const SUIT_START = { wands: 22, cups: 36, swords: 50, pentacles: 64 };

const [masters, id = "rws-1909"] = process.argv.slice(2);
if (!masters || !existsSync(masters)) {
  console.error('usage: node scripts/deck/import-deck.mjs "<folder with PNG masters>" [deck id]');
  process.exit(1);
}
if (!/^[a-z0-9-]+$/.test(id)) {
  console.error(`deck id «${id}»: lower-case letters, digits and «-» only`);
  process.exit(1);
}

/** Index 0–77 for a face, "back" for the back, null for anything else. */
function slot(name) {
  if (/card_back$/.test(name)) return "back";
  let m = /^(\d{2})(?:_[a-z_]+)?$/.exec(name);
  if (m) {
    const n = Number(m[1]);
    // «00_the_fool»… are Major Arcana; a bare «NN» is the site's own order.
    if (name.includes("_") ? n <= 21 : n <= 77) return n;
    return null;
  }
  m = /^(wands|cups|swords|pentacles)_(\d{2})(?:_(ace|page|knight|queen|king))?$/.exec(name);
  if (m) {
    const rank = Number(m[2]);
    const named = { ace: 1, page: 11, knight: 12, queen: 13, king: 14 }[m[3]];
    if (rank < 1 || rank > 14 || (named && named !== rank)) return null;
    return SUIT_START[m[1]] + rank - 1;
  }
  return null;
}

const found = new Map();
const problems = [];
for (const file of readdirSync(masters).sort()) {
  if (!file.toLowerCase().endsWith(".png")) continue;
  const name = file.slice(0, -4).toLowerCase();
  const s = slot(name);
  if (s === null) problems.push(`not a card name: ${file}`);
  else if (found.has(s)) problems.push(`twice: ${found.get(s)} and ${file}`);
  else found.set(s, file);
}
for (let i = 0; i < 78; i++) if (!found.has(i)) problems.push(`missing card ${i}`);
if (!found.has("back")) problems.push("missing the back (…card_back.png)");

const sizes = new Map();
for (const [s, file] of found) {
  const { width, height } = await sharp(join(masters, file)).metadata();
  sizes.set(s, `${width}×${height}`);
}
const kinds = [...new Set(sizes.values())];
if (kinds.length > 1) problems.push(`files of different sizes: ${kinds.join(", ")} — one size for all, so every frame fits`);
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
const [width, height] = kinds[0].split("×").map(Number);

const out = join(root, "public", "tarot", id);
mkdirSync(join(out, "sm"), { recursive: true });
let bytes = { full: 0, sm: 0 };
for (const [s, file] of found) {
  const base = s === "back" ? "back" : String(s).padStart(2, "0");
  for (const [size, w] of Object.entries(SIZES)) {
    const target = join(out, size === "full" ? "" : size, `${base}.webp`);
    const info = await sharp(join(masters, file))
      .resize({ width: w, kernel: "lanczos3" })
      .webp({ quality: QUALITY, effort: 6, smartSubsample: true })
      .toFile(target);
    bytes[size] += info.size;
  }
}

const h = (w) => Math.round((w * height) / width);
const manifest = {
  about:
    "Колода сайту: одне місце для всіх інструментів (lib/tarot/deck.ts). Генерує scripts/deck/import-deck.mjs з PNG-оригіналів власника; файли — public/tarot/<id>/: NN.webp, sm/NN.webp, back.webp (сорочка колоди).",
  id,
  width,
  height,
  files: Object.fromEntries(Object.entries(SIZES).map(([k, w]) => [k, [w, h(w)]])),
};
// Pairs [width, height] stay on one line.
const json = JSON.stringify(manifest, null, 2).replace(/\[\s+(\d+),\s+(\d+)\s+\]/g, "[$1, $2]");
writeFileSync(join(root, "lib", "tarot", "deck.json"), json + "\n");

const kb = (n) => `${Math.round(n / 1024)} KB`;
console.log(`deck ${id}: 78 faces + back, masters ${width}×${height}`);
console.log(`  ${out}: ${SIZES.full} px ${kb(bytes.full / 79)} each, ${SIZES.sm} px ${kb(bytes.sm / 79)} each, ${kb(bytes.full + bytes.sm)} in all`);
console.log("  lib/tarot/deck.json written. Remove the previous deck's folder if the id changed.");
