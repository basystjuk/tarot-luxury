"use client";

/**
 * Does it snow for this visitor: the schedule from the admin, unless the
 * visitor switched the snow off.
 */

import { useSyncExternalStore } from "react";
import { SNOW_AMOUNTS, type SnowAmount } from "@/lib/snow";

const CHOICE = "ellen_snow";
const watchers = new Set<() => void>();

/** Kept in memory as well: the switch must work where storage is blocked. */
let off: boolean | null = null;
let asked: SnowAmount | null | undefined;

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
    if (asked) off = false;
  }
  return asked;
}

function switchedOff(): boolean {
  if (off === null) {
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
  for (const changed of watchers) changed();
}

/** `scheduled` comes from the server (root layout): how much it snows today, null for no snow. */
export function useSnow(scheduled: SnowAmount | null) {
  const amount = useSyncExternalStore(watch, preview, () => null) ?? scheduled;
  const on = !useSyncExternalStore(watch, switchedOff, () => false);
  return { amount, on, toggle: () => switchOff(on) };
}
