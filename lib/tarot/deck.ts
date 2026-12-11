/**
 * The site's tarot deck: one place for every tool that shows a card (BACKLOG W34, 2026-12-11).
 *
 * Faces and the deck's own back are files in `public/tarot/<id>/`, made by
 * `scripts/deck/import-deck.mjs` from the owner's masters; `./deck.json` says which deck and
 * what size its masters are. Every frame takes the cards' own ratio from here, so a face fills
 * its frame with nothing cut and no empty strips. Names and the order of the 78 cards live in
 * `lib/data/tarot-cards.ts`; the pictures, only here.
 *
 * The back is the person's choice, the same in every tool: «Ellen Soul» (the site's own back,
 * drawn by `components/tarot/CardBack.tsx`) or «Стандартна» (the deck's back from the files).
 * The choice is kept in the browser (`hooks/useDeckCover.ts`).
 */

import raw from "./deck.json";

interface DeckManifest {
  id: string;
  /** Size of the masters, px: every face and the back are of this one size. */
  width: number;
  height: number;
  /** [width, height] of the files on the site, px. */
  files: Record<CardSize, number[]>;
}

export const DECK = raw as DeckManifest;

/**
 * `full` — the card on screen and in the saved pictures (600 px: 200 css px at 3×);
 * `sm` — small cards up to 120 css px: journal, home page (240 px).
 */
export type CardSize = "full" | "sm";

/** Width : height of every card, ≈ 0.596. */
export const CARD_RATIO = DECK.width / DECK.height;

/** For CSS `aspect-ratio`. */
export const CARD_ASPECT = `${DECK.width} / ${DECK.height}`;

/** Height of a card `width` wide, in the same units. */
export function cardHeight(width: number): number {
  return width / CARD_RATIO;
}

function file(name: string, size: CardSize): string {
  return `/tarot/${DECK.id}/${size === "sm" ? "sm/" : ""}${name}.webp`;
}

/** The face of card `index` (0–77, as in TAROT_CARDS). */
export function cardFace(index: number, size: CardSize = "full"): string {
  return file(String(index).padStart(2, "0"), size);
}

// ── The back ────────────────────────────────────────────────────────────────

export const DECK_COVERS = ["ellen", "standard"] as const;
export type DeckCover = (typeof DECK_COVERS)[number];

/** Until the person picks: the site's own back, as before the choice existed. */
export const DEFAULT_COVER: DeckCover = "ellen";

/** The deck's own back (the «Стандартна» choice). */
export function coverImage(size: CardSize = "full"): string {
  return file("back", size);
}

/** Where the choice is kept in the browser. */
export const COVER_STORAGE_KEY = "ellen-soul:deck-cover";

export function parseCover(value: unknown): DeckCover {
  return value === "standard" ? "standard" : DEFAULT_COVER;
}

/** Id of the style that the head script adds for «Стандартна»; `useDeckCover` removes it. */
export const COVER_STYLE_ID = "deck-cover-first-paint";

/**
 * Runs in <head> before the first paint (app/layout.tsx). The server knows nothing of the
 * choice and sends the Ellen Soul back; for someone who picked «Стандартна» this style shows
 * the deck's back from the first frame, until the page has read the choice itself.
 * A style in <head>, as `daily-card/_today-hint.ts`: React 19 leaves it alone.
 */
export const COVER_SCRIPT =
  "(function(){try{" +
  `if(localStorage.getItem(${JSON.stringify(COVER_STORAGE_KEY)})!=="standard")return;` +
  `var s=document.createElement("style");s.id=${JSON.stringify(COVER_STYLE_ID)};` +
  "s.textContent='.deck-back-ellen{display:none!important}.deck-back-standard{display:block!important}';" +
  "document.head.appendChild(s)" +
  "}catch(e){}})();";
