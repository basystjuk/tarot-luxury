/**
 * GET  /api/account/profile  — returns the current user's profile row (or 401)
 * POST /api/account/profile  — updates the current user's profile from JSON body
 *
 * RLS on `public.profiles` keeps users from touching other users' rows; this
 * endpoint is therefore "auto-scoped" by the auth.uid() of the cookie.
 * A blocked account (migration 0009) can read its row but not change it.
 */

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { blockedResponse } from "@/lib/account/blocked";

type ProfilePatch = {
  display_name?: string | null;
  full_name?: string | null;
  birth_date?: string | null;      // YYYY-MM-DD
  birth_time?: string | null;      // HH:MM
  birth_place?: string | null;
  birth_lat?: number | null;
  birth_lon?: number | null;
  birth_tz?: string | null;
  natal_moon_lon?: number | null;
  /** EPHEMERIS_VERSION that produced natal_moon_lon — see lib/astro/version.ts. */
  natal_formula_version?: number | null;
  telegram_username?: string | null;
  tz?: string | null;              // IANA zone the user lives in now
  /** «Точний час не знаю» (migration 0009): birth_time then holds 12:00. */
  birth_time_unknown?: boolean;
};

const ALLOWED_FIELDS = new Set<keyof ProfilePatch>([
  "display_name", "full_name",
  "birth_date", "birth_time", "birth_place",
  "birth_lat", "birth_lon", "birth_tz",
  "natal_moon_lon", "natal_formula_version", "telegram_username", "tz",
  "birth_time_unknown",
]);

/**
 * Columns newer than the code that first wrote this route, newest first, with
 * the migration that adds each. A save that names one before its migration is
 * applied is retried without it (see POST).
 */
const NEWER_COLUMNS: Array<[keyof ProfilePatch, string]> = [
  ["birth_time_unknown", "0009"],
  ["natal_formula_version", "0007"],
];

/** Is this a zone Intl actually knows? Guards against junk reaching the cron. */
function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export async function GET() {
  const supa = await getSupabaseServer();
  if (!supa) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const { data: { user } } = await supa.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const { data, error } = await supa
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  if (error) {
    console.error("profile read error:", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
  return NextResponse.json({ profile: data ?? null });
}

export async function POST(req: NextRequest) {
  const supa = await getSupabaseServer();
  if (!supa) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const { data: { user } } = await supa.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const blocked = await blockedResponse(supa, user.id);
  if (blocked) return blocked;

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "bad_json" }, { status: 400 }); }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "bad_body" }, { status: 400 });

  // Whitelist + trim — never trust the client to send only allowed fields.
  const patch: ProfilePatch = {};
  for (const [k, v] of Object.entries(body)) {
    if (ALLOWED_FIELDS.has(k as keyof ProfilePatch)) {
      (patch as Record<string, unknown>)[k] = typeof v === "string" ? v.trim() || null : v;
    }
  }
  if (patch.birth_time_unknown !== undefined && typeof patch.birth_time_unknown !== "boolean") {
    return NextResponse.json({ error: "bad_birth_time_unknown" }, { status: 400 });
  }

  // Telegram username — strip leading @ if present, no other validation here.
  if (typeof patch.telegram_username === "string") {
    patch.telegram_username = patch.telegram_username.replace(/^@/, "") || null;
  }

  // Timezone — a bad zone here would throw inside the notification cron and
  // cost that user every message, so reject it at the door.
  if (typeof patch.tz === "string" && !isValidTimeZone(patch.tz)) {
    return NextResponse.json({ error: "bad_timezone" }, { status: 400 });
  }

  const save = (p: ProfilePatch) => supa
    .from("profiles")
    .update(p)
    .eq("id", user.id)
    .select("*")
    .maybeSingle();
  let { data, error } = await save(patch);

  // Survive a deploy that lands before migration 0007 or 0009. Postgres
  // rejects the whole UPDATE when one column is unknown, which would mean
  // nobody can save their profile at all until the SQL is run — a far worse
  // failure than losing a cache stamp or the «time unknown» mark. Retry
  // without the newer columns, newest first. The client treats a missing
  // stamp as stale and recomputes; the mark comes back with the migration.
  let fallback: ProfilePatch = patch;
  for (const [column, migration] of NEWER_COLUMNS) {
    if (!error || fallback[column] === undefined) continue;
    console.warn(`profile update failed; retrying without ${column} (migration ${migration} not applied?)`, error);
    const { [column]: _drop, ...rest } = fallback;
    void _drop;
    fallback = rest;
    ({ data, error } = await save(fallback));
  }

  if (error) {
    console.error("profile update error:", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
  return NextResponse.json({ profile: data });
}
