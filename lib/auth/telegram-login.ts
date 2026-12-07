/**
 * Sign-in with Telegram (owner 2026-12-07), server side.
 *
 * Supabase has no Telegram provider, so the bot is the proof of identity:
 *
 *   1. `start`: the sign-in page asks for an attempt. We store it (migration
 *      0011) with the hash of a secret that only that browser holds, in an
 *      httpOnly cookie. The page links to t.me/<bot>?start=login_<id>.
 *   2. The person presses Start, then «Увійти на сайт» in the bot. The webhook
 *      (secret header, so the update is Telegram's) writes their Telegram id.
 *      Only they can press it: the message is in their private chat.
 *   3. `finish`: the page that started asks with its cookie. We use the
 *      attempt up, find or create the account of that Telegram user and sign
 *      this browser in through Supabase's own one-time token (admin
 *      generateLink + verifyOtp), so the session is a normal Supabase one.
 *
 * Why the cookie: the link alone must not sign anyone in. If a stranger sent
 * someone their own link and the person confirmed it, the stranger's browser
 * would get that person's account. With the secret in the cookie, only the
 * browser that asked can finish, and the bot warns not to press for a link
 * someone else sent.
 *
 * The account: the one this Telegram is linked to (the cabinet's «Підключити
 * Telegram» or an earlier sign-in through Telegram), or a new one with a
 * placeholder address that receives no mail (telegram-login-shared.ts).
 */

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getSupabaseServer } from "@/lib/supabase/server";
import { linkTelegramChat } from "@/lib/telegram/link";
import {
  isLoginId,
  loginLang,
  pickLinkedProfile,
  startParamFor,
  telegramLoginEmail,
  type LinkedProfile,
  type LoginLang,
} from "./telegram-login-shared";

/** How long an attempt can be confirmed in the bot. */
export const LOGIN_TTL_SECONDS = 10 * 60;
/**
 * After that, how long a confirmed attempt can still be used: the page stops
 * asking 5 s after the end, so this only covers a slow network.
 */
const FINISH_GRACE_MS = 2 * 60 * 1000;
/** The attempt's cookie in the browser lives as long as it can be used. */
export const LOGIN_COOKIE_MAX_AGE = LOGIN_TTL_SECONDS + FINISH_GRACE_MS / 1000;
/** The cookie goes only to the two routes that need it. */
export const LOGIN_COOKIE_PATH = "/api/auth/telegram";

export function loginCookieName(id: string): string {
  return `tgl_${id}`;
}

/**
 * Everything the flow needs: the bot, its name for the link, the webhook
 * secret (without it the webhook refuses every update) and the database.
 */
export function isTelegramLoginConfigured(): boolean {
  const env = process.env;
  return Boolean(
    env.TELEGRAM_BOT_TOKEN &&
    env.TELEGRAM_BOT_USERNAME &&
    env.TELEGRAM_WEBHOOK_SECRET &&
    env.NEXT_PUBLIC_SUPABASE_URL &&
    env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// ── 1. Start ────────────────────────────────────────────────────────────────

export type StartedLogin = {
  id: string;
  secret: string;
  deeplink: string;
};

export async function startTelegramLogin(lang: LoginLang): Promise<StartedLogin | null> {
  const admin = getSupabaseAdmin();
  const bot = process.env.TELEGRAM_BOT_USERNAME;
  if (!admin || !bot) return null;

  // Old attempts go first: none is useful after its 10 minutes, and the
  // table holds Telegram ids (PII rule: keep no longer than needed).
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const cleanup = await admin.from("telegram_login_requests").delete().lt("created_at", dayAgo);
  if (cleanup.error) console.error("[telegram-login] cleanup failed:", cleanup.error.code);

  const id = randomBytes(18).toString("base64url");
  const secret = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + LOGIN_TTL_SECONDS * 1000).toISOString();
  const { error } = await admin.from("telegram_login_requests").insert({
    id,
    secret_hash: sha256(secret),
    lang,
    expires_at: expiresAt,
  });
  if (error) {
    // PGRST205: the table is missing, migration 0011 is not applied yet.
    console.error("[telegram-login] start failed:", error.code);
    return null;
  }
  return {
    id,
    secret,
    deeplink: `https://t.me/${encodeURIComponent(bot)}?start=${startParamFor(id)}`,
  };
}

// ── 2. In the bot ───────────────────────────────────────────────────────────

export type LoginRequestState =
  | { state: "open"; lang: LoginLang }
  | { state: "approved"; lang: LoginLang }
  | { state: "gone"; lang: LoginLang | null };

/** What the bot answers to `/start login_<id>`. Changes nothing. */
export async function loginRequestState(id: string): Promise<LoginRequestState> {
  const admin = getSupabaseAdmin();
  if (!admin || !isLoginId(id)) return { state: "gone", lang: null };
  const { data } = await admin
    .from("telegram_login_requests")
    .select("lang, expires_at, approved_at, consumed_at")
    .eq("id", id)
    .maybeSingle();
  if (!data) return { state: "gone", lang: null };
  const lang = data.lang as LoginLang;
  if (data.consumed_at) return { state: "gone", lang };
  if (data.approved_at) return { state: "approved", lang };
  if (Date.parse(data.expires_at) <= Date.now()) return { state: "gone", lang };
  return { state: "open", lang };
}

/**
 * «Увійти на сайт» pressed. One update: an attempt is approved once, by one
 * Telegram user, and only while it is open.
 */
export async function approveTelegramLogin(
  id: string,
  telegramId: number,
  username: string | undefined,
): Promise<{ approved: true; lang: LoginLang } | { approved: false }> {
  const admin = getSupabaseAdmin();
  if (!admin || !isLoginId(id) || !Number.isSafeInteger(telegramId) || telegramId <= 0) {
    return { approved: false };
  }
  const { data, error } = await admin
    .from("telegram_login_requests")
    .update({
      telegram_id: telegramId,
      telegram_username: username?.slice(0, 64) ?? null,
      approved_at: new Date().toISOString(),
    })
    .eq("id", id)
    .is("approved_at", null)
    .is("consumed_at", null)
    .gt("expires_at", new Date().toISOString())
    .select("lang");
  if (error) {
    console.error("[telegram-login] approve failed:", error.code);
    return { approved: false };
  }
  const row = data?.[0];
  return row ? { approved: true, lang: row.lang as LoginLang } : { approved: false };
}

// ── 3. Finish ───────────────────────────────────────────────────────────────

export type FinishResult = "pending" | "signed_in" | "expired" | "failed";

/**
 * Called by the page that started the attempt, with the secret from its
 * cookie. Signs this browser in once the person has confirmed in the bot.
 */
export async function finishTelegramLogin(id: string, secret: string | undefined): Promise<FinishResult> {
  const admin = getSupabaseAdmin();
  if (!admin) return "failed";
  if (!isLoginId(id) || !secret) return "expired";

  const { data: row, error } = await admin
    .from("telegram_login_requests")
    .select("secret_hash, expires_at, approved_at, consumed_at")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    console.error("[telegram-login] read failed:", error.code);
    return "failed";
  }
  // A wrong secret answers as an unknown attempt: nothing to learn from it.
  if (!row || !sameHash(row.secret_hash, sha256(secret))) return "expired";
  if (row.consumed_at) return "expired";
  if (!row.approved_at) {
    return Date.parse(row.expires_at) <= Date.now() ? "expired" : "pending";
  }
  // Confirmed in time, but the page did not come for it: it stops asking 5 s
  // after the end, so a later request is not from the page.
  if (Date.parse(row.expires_at) <= Date.now() - FINISH_GRACE_MS) return "expired";
  const usableAfter = new Date(Date.now() - FINISH_GRACE_MS).toISOString();

  // Use the attempt up in the same statement that reads it, so two requests
  // from the page (two tabs, a retry) cannot both sign in.
  const { data: used, error: useError } = await admin
    .from("telegram_login_requests")
    .update({ consumed_at: new Date().toISOString() })
    .eq("id", id)
    .is("consumed_at", null)
    .not("approved_at", "is", null)
    .gt("expires_at", usableAfter)
    .select("telegram_id, telegram_username, lang");
  if (useError) {
    console.error("[telegram-login] consume failed:", useError.code);
    return "failed";
  }
  const approved = used?.[0];
  if (!approved?.telegram_id) return "expired";

  const signedIn = await signInAsTelegramUser(
    Number(approved.telegram_id),
    approved.telegram_username ?? null,
    loginLang(approved.lang),
  );
  return signedIn ? "signed_in" : "failed";
}

/** The account of this Telegram user, made if there is none yet. */
async function accountFor(telegramId: number): Promise<{ id: string } | null> {
  const admin = getSupabaseAdmin();
  if (!admin) return null;

  const { data: linked, error } = await admin
    .from("profiles")
    .select("id, email, updated_at, created_at")
    .eq("telegram_chat_id", telegramId)
    .limit(20);
  if (error) {
    console.error("[telegram-login] profile lookup failed:", error.code);
    return null;
  }
  const chosen = pickLinkedProfile((linked ?? []) as LinkedProfile[]);
  if (chosen) return { id: chosen.id };

  // An account made by an earlier sign-in, whose Telegram link was since
  // removed, keeps its placeholder address: the same person, the same account.
  const email = telegramLoginEmail(telegramId);
  const byEmail = async () => {
    const { data } = await admin.from("profiles").select("id").eq("email", email).maybeSingle();
    return data ? { id: data.id as string } : null;
  };
  const earlier = await byEmail();
  if (earlier) return earlier;

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { signed_up_with: "telegram" },
  });
  if (created?.user) return { id: created.user.id };
  // Two attempts of one person at once: the other one made it first.
  if (createError?.code === "email_exists") return byEmail();
  console.error("[telegram-login] create user failed:", createError?.code ?? createError?.status);
  return null;
}

/** Signs this browser in as the account of `telegramId` (session cookies). */
async function signInAsTelegramUser(telegramId: number, username: string | null, lang: LoginLang): Promise<boolean> {
  const admin = getSupabaseAdmin();
  const supa = await getSupabaseServer();
  if (!admin || !supa) return false;

  const account = await accountFor(telegramId);
  if (!account) return false;

  // The link is what notifications use, and what finds this account next time;
  // one chat, one account (lib/telegram/link.ts). A new account's profile row
  // is made by the handle_new_user trigger together with the user.
  await linkTelegramChat(account.id, telegramId, username);

  // The bot is linked here, not in the cabinet, so the language of the
  // messages is set the way the cabinet sets it (CRM_TELEGRAM, C20): the
  // page's language, while the person has not chosen one. The row is made
  // with the profile (trigger trg_profile_prefs, 0002). Before 0010 there is
  // no such column: nothing changes then.
  const { error: langError } = await admin
    .from("notification_prefs")
    .update({ notify_lang: lang })
    .eq("user_id", account.id)
    .is("notify_lang", null);
  if (langError && langError.code !== "PGRST204" && langError.code !== "42703") {
    console.error("[telegram-login] message language failed:", langError.code);
  }

  const { data: user, error: userError } = await admin.auth.admin.getUserById(account.id);
  const email = user?.user?.email;
  if (!email) {
    console.error("[telegram-login] account has no email:", userError?.code ?? "none");
    return false;
  }

  // A one-time token for this account, used at once by this request. No mail
  // is sent and no send limit applies (Supabase source, admin generate_link).
  const { data: link, error: linkGenError } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (!link?.properties?.hashed_token) {
    console.error("[telegram-login] generate link failed:", linkGenError?.code ?? linkGenError?.status);
    return false;
  }
  const { error: verifyError } = await supa.auth.verifyOtp({
    token_hash: link.properties.hashed_token,
    type: link.properties.verification_type,
  });
  if (verifyError) {
    console.error("[telegram-login] verify failed:", verifyError.code ?? verifyError.status);
    return false;
  }
  return true;
}
