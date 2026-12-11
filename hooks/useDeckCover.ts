"use client";

/**
 * The back of the deck the person picked — one choice for every tool with cards
 * (Карта дня, Banana Tarot and those to come), kept in the browser.
 *
 * As `useZodiacMode`: the tools are separate pages without a shared provider, so the shared
 * surface is the storage key plus a subscription. `storage` events bring a change from another
 * tab; the listener set, from another component of this page (the picker → the cards).
 * Without localStorage (some private windows) the choice lives until the page is closed.
 */

import { useCallback, useLayoutEffect, useSyncExternalStore } from "react";
import { COVER_STORAGE_KEY, COVER_STYLE_ID, DEFAULT_COVER, coverImage, parseCover, type DeckCover } from "@/lib/tarot/deck";

const listeners = new Set<() => void>();
/** The last choice made on this page, for browsers that refuse localStorage. */
let picked: DeckCover | null = null;

function read(): DeckCover {
  try {
    const stored = window.localStorage.getItem(COVER_STORAGE_KEY);
    if (stored !== null) return parseCover(stored);
  } catch {
    /* private window */
  }
  return picked ?? DEFAULT_COVER;
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === COVER_STORAGE_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

let preloaded = false;
/** The deck's back, fetched before a shuffle needs it (it is a CSS background: hidden, it never loads). */
function preloadStandard(): void {
  if (preloaded) return;
  preloaded = true;
  const img = new window.Image();
  img.decoding = "async";
  img.src = coverImage("full");
}

export function useDeckCover(): [DeckCover, (cover: DeckCover) => void] {
  // The server and the hydration pass see the default; the stored choice comes right after.
  const cover = useSyncExternalStore(subscribe, read, () => DEFAULT_COVER);

  // The head script (COVER_SCRIPT) held the deck's back on screen until now. Once the cards
  // show the stored choice themselves, its style goes, or a switch back would be overruled.
  useLayoutEffect(() => {
    if (cover === read()) document.getElementById(COVER_STYLE_ID)?.remove();
    if (cover === "standard") preloadStandard();
  }, [cover]);

  const setCover = useCallback((next: DeckCover) => {
    picked = next;
    try {
      window.localStorage.setItem(COVER_STORAGE_KEY, next);
    } catch {
      /* private window: `picked` keeps it for this page */
    }
    for (const fn of listeners) fn();
  }, []);

  return [cover, setCover];
}
