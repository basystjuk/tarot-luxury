/**
 * Blocked accounts (migration 0009).
 *
 * The admin blocks an account and types the reason (owner, 2026-12-05). A
 * blocked person can still sign in, read their data, see the reason on the
 * account page and delete the account; every other change through the
 * account APIs is refused, and the morning cron skips them.
 */

import { NextResponse } from "next/server";
import type { getSupabaseServer } from "@/lib/supabase/server";

type ServerClient = NonNullable<Awaited<ReturnType<typeof getSupabaseServer>>>;

export interface BlockState {
  blocked: boolean;
  reason: string | null;
}

/** A profile row as the account APIs see it once migration 0009 is applied. */
export function blockStateOf(row: unknown): BlockState {
  const r = row as { blocked_at?: string | null; blocked_reason?: string | null } | null;
  return { blocked: !!r?.blocked_at, reason: r?.blocked_reason ?? null };
}

/**
 * The person's own block state. Reads `*`, so it also works before the
 * migration: no column means nobody is blocked.
 */
export async function blockState(supa: ServerClient, userId: string): Promise<BlockState> {
  const { data } = await supa.from("profiles").select("*").eq("id", userId).maybeSingle();
  return blockStateOf(data);
}

/** A 403 answer for a blocked account, or null when the change may go ahead. */
export async function blockedResponse(supa: ServerClient, userId: string): Promise<NextResponse | null> {
  const state = await blockState(supa, userId);
  return state.blocked
    ? NextResponse.json({ error: "blocked", reason: state.reason }, { status: 403 })
    : null;
}
