/**
 * Daily-card history (Phase A — local journal).
 *
 * Stores up to 30 days of drawn cards in localStorage. Once Supabase
 * arrives (Phase В), this becomes the migration source and the cap goes
 * away. Until then we warn the user before pruning and let them save a
 * day's reading as a PNG before it's lost.
 *
 * The journal is keyed by Kyiv day (YYYY-MM-DD) so the daily lookup
 * stays consistent with the rate-limit + draw-once-per-day rules.
 */

import { studioDayISO } from "@/lib/time/day";

/** The journal in localStorage; also read by the head script in _today-hint.ts. */
export const STORAGE_KEY = "ellen-soul:tarot-history";
const MAX_ENTRIES = 30;

export interface HistoryReading {
  meaning: string;
  advice: string;
  affirmation: string;
}

export interface HistoryEntry {
  day: string;            // YYYY-MM-DD in Kyiv tz
  cardIndex: number;      // 0–77
  reversed: boolean;
  question?: string;      // optional user question
  reading: HistoryReading | null; // null = no personal reading; the UI shows the card's classic meaning
  drawnAt: string;        // ISO timestamp (informational)
}

/** Re-export of the shared studio day so existing callers keep working.
 *  The implementation (and the canonical "Europe/Kyiv" spelling) lives in
 *  lib/time/day.ts. */
export function getKyivDay(): string {
  return studioDayISO();
}

/**
 * A reading counts only if it has text. While the AI was down (Aug–Dec 2026)
 * its error answers were saved as readings, and those days stayed blank.
 */
export function validReading(r: unknown): HistoryReading | null {
  if (!r || typeof r !== "object") return null;
  const { meaning, advice, affirmation } = r as Partial<Record<keyof HistoryReading, unknown>>;
  if (typeof meaning !== "string" || !meaning.trim()) return null;
  return {
    meaning,
    advice: typeof advice === "string" ? advice : "",
    affirmation: typeof affirmation === "string" ? affirmation : "",
  };
}

function readAll(): HistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HistoryEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        e => e && typeof e.day === "string"
          && typeof e.cardIndex === "number"
          && e.cardIndex >= 0 && e.cardIndex < 78
      )
      .map(e => ({ ...e, reading: validReading(e.reading) }));
  } catch {
    return [];
  }
}

function writeAll(entries: HistoryEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch { /* quota / private mode — non-fatal */ }
}

const newestFirst = (a: HistoryEntry, b: HistoryEntry) => (a.day < b.day ? 1 : -1);

/**
 * The account's journal, once the page has it (signed in; see
 * _account-journal.ts). null = this browser's journal only. Kept here, with no
 * imports, so server code can still use validReading from this file.
 */
let accountJournal: HistoryEntry[] | null = null;

/**
 * Called by _account-journal.ts with the account's full list. The newest 30
 * days also land in this browser, so today's card drawn on another device
 * shows here (the home and account pages read the browser's copy).
 */
export function setAccountJournal(entries: HistoryEntry[] | null): void {
  accountJournal = entries ? entries.slice().sort(newestFirst) : null;
  if (!accountJournal) return;
  const byDay = new Map(accountJournal.map(e => [e.day, e]));
  for (const e of readAll()) byDay.set(e.day, e);
  writeAll([...byDay.values()].sort(newestFirst).slice(0, MAX_ENTRIES));
}

/** Does the page show the account's journal (every day, every device)? */
export function isAccountJournal(): boolean {
  return accountJournal !== null;
}

/** Return all history entries newest-first: the account's when signed in. */
export function listHistory(): HistoryEntry[] {
  if (!accountJournal) return readAll().slice().sort(newestFirst);
  // This browser may hold a fresher copy of a day (a reading that has just
  // arrived), so its entries win over the account's.
  const byDay = new Map(accountJournal.map(e => [e.day, e]));
  for (const e of readAll()) byDay.set(e.day, e);
  return [...byDay.values()].sort(newestFirst);
}

/** Look up the entry for a specific Kyiv day, or null. */
export function getEntry(day: string): HistoryEntry | null {
  return readAll().find(e => e.day === day) ?? accountJournal?.find(e => e.day === day) ?? null;
}

/**
 * Save (or update) today's entry. Returns `{ pruned }` — the slice of
 * older entries that had to be dropped to honour the 30-entry cap, so
 * the UI can warn / offer download.
 */
export function saveEntry(entry: HistoryEntry): { pruned: HistoryEntry[] } {
  const all = readAll();
  const others = all.filter(e => e.day !== entry.day);
  const merged = [entry, ...others].sort((a, b) => (a.day < b.day ? 1 : -1));
  const pruned: HistoryEntry[] = [];
  while (merged.length > MAX_ENTRIES) {
    const removed = merged.pop();
    if (removed) pruned.push(removed);
  }
  writeAll(merged);
  if (accountJournal) setAccountJournal([entry, ...accountJournal.filter(e => e.day !== entry.day)]);
  // Signed in, nothing is lost: the account keeps every day.
  return { pruned: accountJournal ? [] : pruned };
}

/**
 * Returns how close we are to the cap — used for the "warn before pruning"
 * hint. The account has no cap: cap is Infinity there.
 */
export function nearingCap(): { count: number; cap: number; oldest: HistoryEntry | null } {
  const all = listHistory();
  return {
    count: all.length,
    cap: accountJournal ? Infinity : MAX_ENTRIES,
    oldest: all[all.length - 1] ?? null,
  };
}

/** Erase everything. Only call from an explicit user "clear all" action. */
export function clearHistory(): void {
  if (typeof window === "undefined") return;
  try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* */ }
}
