/**
 * PostHog analytics wrapper (Phase B).
 *
 * Single import point for all event tracking. If PostHog isn't configured
 * (env vars missing), every call is a no-op — so the rest of the app can
 * freely call `track("event_name", {...})` without conditional checks and
 * without errors in dev / preview / fresh forks.
 *
 * Privacy posture:
 *   - We never log personally identifying info — no full names, no
 *     birthdates, no questions the user typed into a card or moon form.
 *   - Anonymous distinct_id is auto-managed by PostHog (cookieless on
 *     first visit if the browser blocks cookies).
 *   - Reverse-proxied through /ingest (see next.config.ts) so adblockers
 *     don't drop events on the network path.
 *
 * Event taxonomy (kept tight on purpose — analytics rot when too rich).
 * What the admin counts from it: lib/analytics/tool-stats-specs.ts; $pageview (sent per
 * route by PostHogProvider) feeds «Відвідування сайту», lib/analytics/site-stats.ts;
 * lead_sent and contact_click feed «Заявки», lib/analytics/lead-stats.ts.
 *   tool_viewed              { tool }                    // sent by ToolGate, for every tool
 *   daily_card_drawn         { reversed, has_question, arcana }
 *   daily_card_reading       { source, lang }            // where the text came from: ai | limit | down | network
 *   daily_card_clarify_used  { reversed, arcana }
 *   daily_card_pdf_shared    { from }                    // "current" | "history"
 *   daily_card_weekly_drawn  { reversed, arcana }
 *   numerology_calculated    { life_path, has_master_number, has_karmic_debt, age_bucket }
 *   numerology_expanded      {}
 *   compatibility_calculated { type }                    // romantic | business | friendship
 *   compatibility_reading    {}                          // AI analysis of the couple received
 *   natal_chart_computed     {}
 *   natal_chart_portrait     {}                          // AI portrait received; same for the next two
 *   horoscope_portrait       {}
 *   year_forecast_portrait   {}
 *   dream_analyzed           { symbols }
 *   dream_saved              {}
 *   moon_event_calculated    { mode, has_natal }         // today | event | natal
 *   moon_natal_saved         {}                          // no birth details, just the action
 *   moon_natal_cleared       {}
 *   moon_ai_message_open     { sign }
 *   moon_recs_requested      { sign }
 *   cta_book_session         { from }                    // surface name
 *   lead_sent                { service, via }            // booking form reached Ellen: service = Ukrainian title, via = telegram | whatsapp | instagram
 *   contact_click            { to }                      // Ellen's telegram | whatsapp | instagram: «Швидкий звʼязок» or under a failed form
 *   banana_*  (Banana Tarot 18+; never names or ages):
 *     banana_underage        {}                          // guy's age < 18
 *     banana_drawn           { card, archetype, type, attempt, guys, age_tier, region, region_source }
 *     banana_retry           { attempt }                 // "Спробувати удачу ще раз" (max 3 per guy)
 *     banana_fate            { kind, attempt }           // same | similar | triple
 *     banana_heart_choice    { card }                    // 3 different archetypes → girl picks by heart
 *     banana_repeat_guy      { attempt }                 // same girl re-entered the same guy
 *     banana_card2           { status, region }
 *     banana_card2_declined  {}
 *     banana_goddess         { guys }                    // 3rd different guy
 *     banana_insatiable      { guys }                    // 7th guy — "insatiable" + offer to save the collection
 *     banana_save            { kind, result }            // result|collection · shared|downloaded|cancelled
 *     banana_next_guy        {}
 *     banana_friend          {}
 *     banana_social_click    { network }                 // instagram | tiktok | youtube | telegram
 */

import posthog from "posthog-js";
import { dropWhenStatsOff, statsOffHere } from "./stats-off";

/**
 * PostHog stays off without a key, and in a browser the owner left out of the
 * statistics («Не рахувати цей браузер» in the admin): nothing is sent from it.
 */
function off(): boolean {
  return !process.env.NEXT_PUBLIC_POSTHOG_KEY || statsOffHere();
}

let initialised = false;

export function initPostHog(): void {
  if (typeof window === "undefined") return;
  if (initialised) return;
  const key  = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST || "/ingest";
  if (!key || statsOffHere()) return; // not configured, or this browser is left out
  posthog.init(key, {
    api_host: host,
    ui_host: "https://eu.posthog.com",
    capture_pageview: false,         // we send pageviews manually per-route
    capture_pageleave: true,
    autocapture: true,
    person_profiles: "identified_only", // anonymous unless we ever call identify()
    persistence: "localStorage+cookie",
    // Session recording disabled — it captures every click/scroll on the
    // page and uploads it as a replayable video. Useful for debugging UX
    // bugs, but eats both PostHog's event budget and the user's bandwidth.
    // Re-enable per-incident by setting NEXT_PUBLIC_POSTHOG_REPLAY=1.
    disable_session_recording: process.env.NEXT_PUBLIC_POSTHOG_REPLAY !== "1",
    // A tab opened before «Не рахувати цей браузер» was pressed sends nothing from then on.
    before_send: dropWhenStatsOff,
    loaded: () => {
      initialised = true;
    },
  });
  initialised = true;
}

/**
 * React runs a child's effect before its parent's, so a tool page that is
 * already in the server HTML can fire `tool_viewed` before PostHogProvider has
 * called initPostHog(). posthog-js drops a capture before init, which is how
 * direct visits to a tool went missing from the admin statistics (2026-12-07).
 * Every send starts the init itself (idempotent); the admin stays untracked.
 */
function ready(): void {
  if (window.location.pathname.startsWith("/admin")) return;
  initPostHog();
}

/** Track an event. Safe to call before the provider's effect has run: it starts PostHog itself. */
export function track(event: string, props?: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  if (off()) return;
  try {
    ready();
    posthog.capture(event, props);
  } catch { /* never let analytics break the app */ }
}

/** Manually record a pageview — called from PostHogPageView on route change. */
export function trackPageview(url: string): void {
  if (typeof window === "undefined") return;
  if (off()) return;
  try {
    ready();
    posthog.capture("$pageview", { $current_url: url });
  } catch { /* */ }
}

/** Reset distinct_id on logout (used in Phase В with Supabase). */
export function resetAnalyticsIdentity(): void {
  if (typeof window === "undefined") return;
  if (off()) return;
  try { posthog.reset(); } catch { /* */ }
}

/** Identify the current visitor by a stable user id (Phase В). */
export function identifyUser(userId: string, traits?: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  if (off()) return;
  try { posthog.identify(userId, traits); } catch { /* */ }
}
