"use client";

/**
 * Does it snow for this visitor: the schedule from the admin, unless the
 * visitor switched the snow off. The same switch (the snowflake in the header)
 * turns off all the New Year decor for this visitor: snow, garland, sleigh and
 * snowman, ornaments and everything else of New Year 2027 (owner, 2026-12-09).
 */

import { useSyncExternalStore } from "react";
import { SNOW_AMOUNTS, type SnowAmount } from "@/lib/snow";
import { SNOW_CHOICE as CHOICE, SNOW_OFF_STYLE_ID } from "./early";
const watchers = new Set<() => void>();

/** Kept in memory as well: the switch must work where storage is blocked. */
let off: boolean | null = null;
let asked: SnowAmount | null | undefined;
let shown: string[] | undefined;

function watch(changed: () => void) {
  watchers.add(changed);
  return () => {
    watchers.delete(changed);
  };
}

/**
 * `?snow=heavy` (the preview button in the admin) shows snow on any date, for
 * the whole visit, so that the owner can walk through the pages.
 */
function preview(): SnowAmount | null {
  if (asked === undefined) {
    const value = new URLSearchParams(window.location.search).get("snow");
    asked = value === null ? null : (SNOW_AMOUNTS.find((a) => a.id === value)?.id ?? "normal");
  }
  return asked;
}

/**
 * `?ny=ornaments` (the preview buttons of «Новий рік 2027» in the
 * admin) shows that New Year decor on any date, for the whole visit. Several
 * are separated by commas.
 */
function previewed(): string[] {
  if (shown === undefined) shown = new URLSearchParams(window.location.search).get("ny")?.split(",").filter(Boolean) ?? [];
  return shown;
}

function switchedOff(): boolean {
  if (off === null) {
    // A preview from the admin shows the decor even where the snowflake is off.
    if (preview() || previewed().length) return (off = false);
    try {
      off = localStorage.getItem(CHOICE) === "off";
    } catch {
      off = false;
    }
  }
  return off;
}

function switchOff(next: boolean) {
  off = next;
  try {
    if (next) localStorage.setItem(CHOICE, "off");
    else localStorage.removeItem(CHOICE);
  } catch {
    /* the choice lives until the page is reloaded */
  }
  // The style that hid the decor before the first paint (early.ts) would keep it hidden.
  if (!next) document.getElementById(SNOW_OFF_STYLE_ID)?.remove();
  for (const changed of watchers) changed();
}

/** Is the New Year decor on for this visitor: the snowflake was not switched off. */
export function useDecorOn(): boolean {
  return !useSyncExternalStore(watch, switchedOff, () => false);
}

/** Is this New Year decor (`ornaments`…), or with no name any of them, asked for with `?ny=` (the admin's preview). */
export function useNewYearPreview(name?: string): boolean {
  return useSyncExternalStore(watch, () => (name ? previewed().includes(name) : previewed().length > 0), () => false);
}

/** `scheduled` comes from the server (root layout): how much it snows today, null for no snow. */
export function useSnow(scheduled: SnowAmount | null) {
  const amount = useSyncExternalStore(watch, preview, () => null) ?? scheduled;
  const on = !useSyncExternalStore(watch, switchedOff, () => false);
  return { amount, on, toggle: () => switchOff(on) };
}
