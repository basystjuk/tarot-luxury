"use client";

/**
 * World time for the New Year countdown and the burst. The visitor's clock may
 * be seconds or minutes off, so the server's time (/api/time) gives the
 * correction once a page, and every countdown on the page turns on one shared
 * timer, right after each whole second of the corrected clock: the digits turn
 * together with world time (canvas, 2026-12-09).
 */

import { useSyncExternalStore } from "react";

/** How far the visitor's clock is behind the server's, in ms. */
let offset = 0;
let syncing: Promise<void> | null = null;
let second: number | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const watchers = new Set<() => void>();

/** Now, by the server's clock, in ms since the epoch. */
export const worldNow = () => Date.now() + offset;

/** Asks the server's time once a page; the visitor's own clock until it answers, or if it does not. */
export function syncClock(): Promise<void> {
  syncing ??= (async () => {
    try {
      const sent = Date.now();
      const res = await fetch("/api/time", { cache: "no-store" });
      const { now } = (await res.json()) as { now?: unknown };
      const back = Date.now();
      // A slow answer says little about the moment it was written.
      if (typeof now === "number" && back - sent < 3000) {
        offset = now + (back - sent) / 2 - back;
        if (watchers.size) tick();
      }
    } catch {
      /* the visitor's own clock */
    }
  })();
  return syncing;
}

function tick() {
  clearTimeout(timer);
  const now = worldNow();
  second = Math.floor(now / 1000);
  for (const changed of watchers) changed();
  if (watchers.size) timer = setTimeout(tick, 1000 - (now % 1000) + 5);
}

// A tab in the background gets its timers late: on coming back it shows the right second at once.
function onVisible() {
  if (!document.hidden && watchers.size) tick();
}

function watch(changed: () => void) {
  watchers.add(changed);
  if (watchers.size === 1) {
    document.addEventListener("visibilitychange", onVisible);
    void syncClock();
    // React reads the new second right after subscribing.
    const now = worldNow();
    second = Math.floor(now / 1000);
    timer = setTimeout(tick, 1000 - (now % 1000) + 5);
  }
  return () => {
    watchers.delete(changed);
    if (!watchers.size) {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    }
  };
}

/** The current second of world time (seconds since the epoch); null on the server and until the page runs. */
export function useWorldSecond(): number | null {
  return useSyncExternalStore(watch, () => second, () => null);
}
