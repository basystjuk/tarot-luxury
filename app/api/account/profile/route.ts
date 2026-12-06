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
import { cleanProfilePatch, type ProfilePatch } from "@/lib/account/profile-patch";
import { readJsonBody } from "@/lib/request-limits";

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
    console.error("profile read error:", error.code);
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

  // A profile is a few hundred bytes; 16 KB leaves room and stops a flood.
  const read = await readJsonBody<Record<string, unknown>>(req, 16 * 1024);
  if (read.deny) return read.deny;

  // Only the fields a person may change, each of the right type and length.
  const cleaned = cleanProfilePatch(read.data);
  if ("error" in cleaned) return NextResponse.json({ error: cleaned.error }, { status: 400 });
  const patch = cleaned.patch;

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
    console.warn(`profile update failed; retrying without ${column} (migration ${migration} not applied?)`, error.code);
    const { [column]: _drop, ...rest } = fallback;
    void _drop;
    fallback = rest;
    ({ data, error } = await save(fallback));
  }

  if (error) {
    // The code only: a database message can repeat what the person typed (PII).
    console.error("profile update error:", error.code);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
  return NextResponse.json({ profile: data });
}
