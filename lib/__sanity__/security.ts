/**
 * Sanity checks for the security primitives — not a real test runner; runs as
 * part of `npm test`. Sets process.exitCode = 1 on any mismatch.
 */

import {
  ADMIN_SESSION_MAX_AGE_SECONDS,
  createAdminSessionToken,
  deriveSecret,
  isValidAdminSessionToken,
  safeEqual,
  usableAdminPassword,
} from "../admin-session";
import { consumeMemoryLimit } from "../rate-limit-memory";
import { escapeHtml } from "../telegram/bot";
import { safeNextPath } from "../safe-redirect";
import { isSameOrigin } from "../same-origin";

function eq(label: string, actual: unknown, expected: unknown) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    console.error(`FAIL ${label}\n  expected: ${e}\n  actual:   ${a}`);
    process.exitCode = 1;
  } else {
    console.log(`OK   ${label}`);
  }
}

// ── Admin password rules ──────────────────────────────────────────────────
const PASSWORD = "sanity-check-password-1";
eq("missing password refused", usableAdminPassword(undefined), null);
eq("blank password refused", usableAdminPassword("                    "), null);
eq("short password refused", usableAdminPassword("fifteen-chars-x"), null);
eq("long password accepted", usableAdminPassword(PASSWORD), PASSWORD);
eq("equal strings match", safeEqual("same", "same"), true);
eq("different strings differ", safeEqual("same", "other"), false);
eq("derived secrets are purpose-bound", deriveSecret(PASSWORD, "a") === deriveSecret(PASSWORD, "b"), false);

// ── Admin session tokens ──────────────────────────────────────────────────
const NOW = 1_800_000_000_000;
const token = createAdminSessionToken(PASSWORD, NOW);
const [expires, signature] = token.split(".");
eq("fresh token valid", isValidAdminSessionToken(PASSWORD, token, NOW), true);
eq("valid just before expiry", isValidAdminSessionToken(PASSWORD, token, NOW + (ADMIN_SESSION_MAX_AGE_SECONDS - 1) * 1000), true);
eq("expired token refused", isValidAdminSessionToken(PASSWORD, token, NOW + ADMIN_SESSION_MAX_AGE_SECONDS * 1000), false);
eq("new password invalidates sessions", isValidAdminSessionToken("another-long-password-2", token, NOW), false);
eq("extended expiry refused", isValidAdminSessionToken(PASSWORD, `${Number(expires) + 9999}.${signature}`, NOW), false);
eq("forged signature refused", isValidAdminSessionToken(PASSWORD, `${expires}.${"0".repeat(64)}`, NOW), false);
eq("empty token refused", isValidAdminSessionToken(PASSWORD, undefined, NOW), false);
eq("garbage token refused", isValidAdminSessionToken(PASSWORD, "admin=true", NOW), false);

// Browser push and its endpoint checks were removed on 2026-12-05 (owner).

// ── Fallback rate limiter ─────────────────────────────────────────────────
const store = new Map<string, { count: number; resetAt: number }>();
eq("limit: 1st allowed", consumeMemoryLimit(store, "k", 2, 1000, 0), true);
eq("limit: 2nd allowed", consumeMemoryLimit(store, "k", 2, 1000, 10), true);
eq("limit: 3rd blocked", consumeMemoryLimit(store, "k", 2, 1000, 20), false);
eq("limit: other key independent", consumeMemoryLimit(store, "other", 2, 1000, 20), true);
eq("limit: resets after window", consumeMemoryLimit(store, "k", 2, 1000, 1000), true);
// Card of the day: 20 personal readings a day from one address (owner, 2026-12-05).
const day = new Map<string, { count: number; resetAt: number }>();
const twentyOne = Array.from({ length: 21 }, (_, i) => consumeMemoryLimit(day, "tarot-reading:addr", 20, 172_800_000, i));
eq("limit 20: twenty readings pass", twentyOne.slice(0, 20).every(Boolean), true);
eq("limit 20: the 21st is refused", twentyOne[20], false);
const crowded = new Map<string, { count: number; resetAt: number }>();
for (let i = 0; i < 6000; i++) consumeMemoryLimit(crowded, `k${i}`, 1, 60_000, 0);
eq("limit: memory stays bounded", crowded.size <= 5000, true);

// ── Telegram text ─────────────────────────────────────────────────────────
eq(
  "display name cannot inject a link",
  escapeHtml('<a href="https://evil.example">Ellen</a>'),
  '&lt;a href="https://evil.example"&gt;Ellen&lt;/a&gt;',
);

// ── The address after signing in (R5) ─────────────────────────────────────
const HOME = "/uk/account";
eq("next: missing → the cabinet", safeNextPath(null, HOME), HOME);
eq("next: a path on the site passes", safeNextPath("/ru/studio/daily-card?x=1#top", HOME), "/ru/studio/daily-card?x=1#top");
eq("next: another site is refused", safeNextPath("https://evil.example/", HOME), HOME);
eq("next: //host is refused", safeNextPath("//evil.example/", HOME), HOME);
eq("next: /\\host is refused", safeNextPath("/\\evil.example/", HOME), HOME);
eq("next: a tab that parsing would drop is refused", safeNextPath("/\t/evil.example/", HOME), HOME);
eq("next: a line break is refused", safeNextPath("/\n/evil.example/", HOME), HOME);
eq("next: javascript: is refused", safeNextPath("javascript:alert(1)", HOME), HOME);
eq("next: a relative path is refused", safeNextPath("uk/account", HOME), HOME);
eq("next: an encoded //host stays a path here", safeNextPath("/%2F%2Fevil.example", HOME), "/%2F%2Fevil.example");
eq("next: dot segments stay on the site", safeNextPath("/uk/../../evil", HOME), "/evil");
eq("next: very long is refused", safeNextPath("/" + "a".repeat(600), HOME), HOME);

// ── Writes only from this site's pages (R5) ───────────────────────────────
const post = (headers: Record<string, string>) =>
  new Request("https://ellen-soul.com/api/account/profile", { method: "POST", headers });
eq("origin: this site passes", isSameOrigin(post({ origin: "https://ellen-soul.com" })), true);
eq("origin: another site is refused", isSameOrigin(post({ origin: "https://evil.example" })), false);
eq("origin: a look-alike host is refused", isSameOrigin(post({ origin: "https://ellen-soul.com.evil.example" })), false);
eq("origin: \"null\" is refused", isSameOrigin(post({ origin: "null" })), false);
eq("origin: none, not a browser (webhook, cron) passes", isSameOrigin(post({})), true);
eq("origin: none, but the browser says cross-site, is refused", isSameOrigin(post({ "sec-fetch-site": "cross-site" })), false);

console.log("\nsecurity sanity checks done");
