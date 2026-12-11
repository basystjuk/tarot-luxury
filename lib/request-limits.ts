/**
 * Size-limited JSON body reader for public API routes. Bounds how much text can
 * reach the AI provider or Telegram from a single request.
 */

import { NextResponse } from "next/server";

/**
 * Our own per-visitor limits. Kept here so the admin «Ліміти сервісів» tab
 * shows the same numbers the routes use.
 *
 * Personal readings a Kyiv day from one network address (owner, 2026-12-05).
 * Not one: a home Wi-Fi or a mobile operator gives many people the same
 * address, and the browser already keeps one card per device a day. The cap
 * only stops a single address from spending everybody's AI quota.
 */
export const TAROT_READINGS_PER_ADDRESS = 20;
/** Booking-form messages an hour from one address. */
export const LEADS_PER_HOUR = 5;
/** Admin sign-in attempts per address per window. */
export const ADMIN_LOGIN_ATTEMPTS = 10;
export const ADMIN_LOGIN_WINDOW_SECONDS = 15 * 60;

/** Comfortably above the largest payload the Studio tools send. */
export const AI_BODY_LIMIT_BYTES = 16 * 1024;

type ReadResult<T> = { data: T; deny?: undefined } | { data?: undefined; deny: NextResponse };

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- routes narrow the fields they read
export async function readJsonBody<T = any>(req: Request, maxBytes: number = AI_BODY_LIMIT_BYTES): Promise<ReadResult<T>> {
  const tooLarge = () => ({ deny: NextResponse.json({ error: "payload_too_large" }, { status: 413 }) });
  const invalid = () => ({ deny: NextResponse.json({ error: "bad_json" }, { status: 400 }) });

  if (Number(req.headers.get("content-length") ?? 0) > maxBytes) return tooLarge();
  let text: string;
  try {
    text = await req.text();
  } catch {
    return invalid();
  }
  if (Buffer.byteLength(text) > maxBytes) return tooLarge();
  try {
    const data: unknown = JSON.parse(text);
    if (!data || typeof data !== "object" || Array.isArray(data)) return invalid();
    return { data: data as T };
  } catch {
    return invalid();
  }
}

// The same-site check lives in ./same-origin, which the middleware loads too.
export { isSameOrigin } from "./same-origin";

/** A trimmed string of at most `max` characters; anything else becomes "". */
export function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
