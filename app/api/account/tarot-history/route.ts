/**
 * GET  /api/account/tarot-history — the signed-in person's card journal, newest first
 * POST /api/account/tarot-history — saves one day of it
 *
 * The browser keeps the last 30 days; the account keeps every day, on every
 * device (owner, 2026-12-05: everything in the account stays in sync). Before
 * this, signing in moved the browser's journal into the account and the card
 * page never read it back. RLS scopes both to the person's own rows.
 */

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { blockedResponse } from "@/lib/account/blocked";
import { readJsonBody } from "@/lib/request-limits";
import { validReading } from "@/app/[lang]/studio/daily-card/_history";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** A little over a year; the page shows them as one list. */
const MAX_ROWS = 400;

type Row = {
  day: string;
  card_index: number;
  reversed: boolean;
  question: string | null;
  reading: unknown;
  drawn_at: string | null;
};

export async function GET() {
  const supa = await getSupabaseServer();
  if (!supa) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const { data: { user } } = await supa.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const { data, error } = await supa
    .from("tarot_history")
    .select("day, card_index, reversed, question, reading, drawn_at")
    .eq("user_id", user.id)
    .order("day", { ascending: false })
    .limit(MAX_ROWS);
  if (error) {
    console.error("tarot history read error:", error.message);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
  const entries = ((data as Row[] | null) ?? []).map((r) => ({
    day: r.day,
    cardIndex: r.card_index,
    reversed: r.reversed,
    question: r.question ?? undefined,
    reading: validReading(r.reading),
    drawnAt: r.drawn_at ?? `${r.day}T12:00:00Z`,
  }));
  return NextResponse.json({ entries }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
  const supa = await getSupabaseServer();
  if (!supa) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const { data: { user } } = await supa.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const blocked = await blockedResponse(supa, user.id);
  if (blocked) return blocked;

  // A day with its reading is a few kilobytes.
  const read = await readJsonBody<Record<string, unknown>>(req, 32 * 1024);
  if (read.deny) return read.deny;
  const e = read.data;
  const day = e?.day;
  const cardIndex = e?.cardIndex;
  if (typeof day !== "string" || !DAY.test(day) || !Number.isInteger(cardIndex)
      || (cardIndex as number) < 0 || (cardIndex as number) > 77) {
    return NextResponse.json({ error: "bad_entry" }, { status: 400 });
  }
  const reversed = e.reversed === true;
  const reading = validReading(e.reading);
  const row: Record<string, unknown> = {
    user_id: user.id,
    day,
    card_index: cardIndex,
    reversed,
    question: typeof e.question === "string" && e.question.trim() ? e.question.slice(0, 600) : null,
    drawn_at: typeof e.drawnAt === "string" && !Number.isNaN(Date.parse(e.drawnAt)) ? e.drawnAt : new Date().toISOString(),
  };

  // A draw is saved twice: the card at once, the reading when it arrives. If
  // the second request overtakes the first, the empty one must not wipe the
  // reading of the same card.
  if (reading) {
    row.reading = reading;
  } else {
    const { data: existing } = await supa
      .from("tarot_history")
      .select("card_index, reversed")
      .eq("user_id", user.id)
      .eq("day", day)
      .maybeSingle();
    const same = existing && existing.card_index === cardIndex && existing.reversed === reversed;
    if (!same) row.reading = null;
  }

  const { error } = await supa.from("tarot_history").upsert(row, { onConflict: "user_id,day" });
  if (error) {
    console.error("tarot history save error:", error.message);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
