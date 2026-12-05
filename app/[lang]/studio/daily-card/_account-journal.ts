"use client";

/**
 * The card journal in the account (signed in only).
 *
 * The browser keeps the last 30 days (_history.ts); the account keeps every
 * day and shows the same journal on every device (owner, 2026-12-05: «вся
 * інформація … синхронізована»). Signing in used to move the browser's
 * journal into the account, and the card page never read it back: the
 * journal looked empty.
 */

import { hasBrowserSession } from "@/lib/supabase/client";
import { listHistory, setAccountJournal, validReading, type HistoryEntry } from "./_history";

const API = "/api/account/tarot-history";

async function post(entry: HistoryEntry): Promise<boolean> {
  try {
    const res = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entry),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Saves a day to the account too, when someone is signed in. */
export async function saveToAccount(entry: HistoryEntry): Promise<void> {
  if (await hasBrowserSession()) await post(entry);
}

/**
 * Brings this browser and the account to the same journal: days only this
 * browser has go up, and the page then lists the account's full journal.
 * Returns that list (newest first), or null without an account.
 */
export async function syncAccountJournal(): Promise<HistoryEntry[] | null> {
  if (!(await hasBrowserSession())) return null;
  let remote: HistoryEntry[];
  try {
    const res = await fetch(API, { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { entries?: HistoryEntry[] };
    remote = (data.entries ?? [])
      .filter((e) => typeof e?.day === "string" && Number.isInteger(e?.cardIndex))
      .map((e) => ({ ...e, reading: validReading(e.reading) }));
  } catch {
    return null;
  }

  const byDay = new Map(remote.map((e) => [e.day, e]));
  for (const local of listHistory()) {
    const there = byDay.get(local.day);
    // Up go the days the account lacks, and readings it lacks for the same card.
    const better = !there || (!there.reading && local.reading && there.cardIndex === local.cardIndex);
    if (better && (await post(local))) byDay.set(local.day, local);
  }
  const all = [...byDay.values()];
  setAccountJournal(all);
  return listHistory();
}
