/**
 * POST /api/telegram/webhook
 *
 * Receives updates from the Telegram Bot API. We handle:
 *   1. /start <token>        — link a chat to the user who issued the token
 *   2. /start login_<id>     — sign-in with Telegram: the bot asks to confirm
 *   3. «Увійти на сайт» press — confirms that sign-in (callback query)
 *   4. /start (no token)     — generic welcome message
 *   5. Anything else         — gentle no-op reply so the user knows the bot heard
 * Sign-in with Telegram: lib/auth/telegram-login.ts. The button needs
 * "callback_query" among the webhook's allowed updates (admin «Налаштування»).
 *
 * Security:
 *   - Telegram sends X-Telegram-Bot-Api-Secret-Token if you set it on
 *     the setWebhook call. We compare to TELEGRAM_WEBHOOK_SECRET env var.
 *   - Fail closed: if the secret is not configured, every update is
 *     rejected (503) instead of being trusted blindly.
 *
 * Uses the service-role Supabase client because there's no logged-in
 * user at the time of the webhook — we resolve identity via the token.
 */

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { answerCallbackQuery, editMessageText, sendMessage, isTelegramConfigured, escapeHtml } from "@/lib/telegram/bot";
import { approveTelegramLogin, loginRequestState } from "@/lib/auth/telegram-login";
import { linkTelegramChat } from "@/lib/telegram/link";
import {
  callbackDataFor,
  langFromTelegram,
  loginBotTexts,
  loginIdFromCallbackData,
  loginIdFromStartParam,
} from "@/lib/auth/telegram-login-shared";

interface TelegramUser {
  id: number;
  is_bot?: boolean;
  first_name?: string;
  username?: string;
  language_code?: string;
}

interface TelegramChat {
  id: number;
  type: "private" | "group" | "supergroup" | "channel";
}

interface TelegramMessage {
  message_id: number;
  from?: TelegramUser;
  chat: TelegramChat;
  text?: string;
}

interface TelegramCallbackQuery {
  id: string;
  from: TelegramUser;
  /** Absent for very old messages; `date` 0 when the bot can no longer see it. */
  message?: { message_id: number; chat: TelegramChat; date?: number };
  data?: string;
}

interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
}

export async function POST(req: NextRequest) {
  if (!isTelegramConfigured()) {
    return NextResponse.json({ ok: true }); // silently accept until configured
  }
  // Verify the secret header set on setWebhook(). No secret configured =
  // no way to tell Telegram from a forged POST, so refuse everything.
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!expected) {
    console.error("[telegram/webhook] TELEGRAM_WEBHOOK_SECRET is not set — rejecting update");
    return NextResponse.json({ error: "not_configured" }, { status: 503 });
  }
  const got = req.headers.get("x-telegram-bot-api-secret-token");
  if (got !== expected) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let update: TelegramUpdate;
  try {
    update = await req.json() as TelegramUpdate;
  } catch {
    return NextResponse.json({ error: "bad_json" }, { status: 400 });
  }

  if (update.callback_query) {
    await handleCallbackQuery(update.callback_query);
    return NextResponse.json({ ok: true });
  }

  const msg = update.message;
  if (!msg?.from || msg.chat.type !== "private" || !msg.text) {
    // We only handle direct messages with text. Channel posts, etc — ignore.
    return NextResponse.json({ ok: true });
  }

  const chatId    = msg.chat.id;
  const text      = msg.text.trim();
  const firstName = msg.from.first_name ?? "";

  // Handle /start [token]
  if (text.startsWith("/start")) {
    const parts = text.split(/\s+/);
    const startParam = parts[1];

    const loginId = loginIdFromStartParam(startParam);
    if (loginId) {
      await handleLoginStart(chatId, loginId, msg.from.language_code);
    } else if (startParam) {
      await handleStartWithToken(chatId, startParam, firstName, msg.from.username);
    } else {
      await sendMessage(chatId,
        `<b>✦ Ellen Soul</b>\n\nЦе бот для нотифікацій з твого кабінету. ` +
        `Зайди на сайт, натисни «Підключити Telegram» — і повертайся з посиланням.\n\n` +
        `Це the bot for notifications from your cabinet. Visit the site, ` +
        `click "Connect Telegram" — and come back with the link.`
      );
    }
    return NextResponse.json({ ok: true });
  }

  // Anything else — friendly no-op.
  await sendMessage(chatId,
    `Привіт${firstName ? ` ${escapeHtml(firstName)}` : ""} ✨\n\n` +
    `Я бот для нотифікацій з Ellen Soul. Я не приймаю команд тут — ` +
    `налаштовуй сповіщення у <a href="https://ellen-soul.com/uk/account">кабінеті на сайті</a>.`
  );
  return NextResponse.json({ ok: true });
}

async function handleStartWithToken(
  chatId: number, token: string, firstName: string, username?: string,
): Promise<void> {
  const admin = getSupabaseAdmin();
  if (!admin) {
    await sendMessage(chatId, "Сервер ще не готовий — спробуй пізніше.");
    return;
  }

  // Look up the token. Must exist, not be consumed, not be expired.
  const { data: tok } = await admin
    .from("telegram_link_tokens")
    .select("user_id, expires_at, consumed_at")
    .eq("token", token)
    .maybeSingle();
  if (!tok) {
    await sendMessage(chatId, "Посилання недійсне. Згенеруй нове у кабінеті на сайті.");
    return;
  }
  if (tok.consumed_at) {
    await sendMessage(chatId, "Це посилання вже було використане. Якщо потрібно — створи нове у кабінеті.");
    return;
  }
  if (new Date(tok.expires_at).getTime() < Date.now()) {
    await sendMessage(chatId, "Посилання прострочене (термін дії 10 хвилин). Згенеруй нове у кабінеті.");
    return;
  }

  // Write chat_id + username back to the user's profile; one chat, one
  // account (lib/telegram/link.ts).
  await linkTelegramChat(tok.user_id, chatId, username ?? null);

  // Consume the token.
  await admin
    .from("telegram_link_tokens")
    .update({ consumed_at: new Date().toISOString() })
    .eq("token", token);

  // Confirmation to the user.
  await sendMessage(chatId,
    `<b>✓ Telegram підключено</b>\n\n` +
    `Привіт${firstName ? `, ${escapeHtml(firstName)}` : ""} ✨\n\n` +
    `Тепер ти отримуватимеш сповіщення про затемнення, ` +
    `Lunar Return, важливі моменти Місяця та особисті повідомлення від Ellen.\n\n` +
    `Налаштувати які саме — у <a href="https://ellen-soul.com/uk/account">кабінеті</a>.`
  );
}

// ── Sign-in with Telegram ──────────────────────────────────────────────────

/** `/start login_<id>`: ask to confirm with a button, in the page's language. */
async function handleLoginStart(chatId: number, loginId: string, languageCode?: string): Promise<void> {
  const request = await loginRequestState(loginId);
  const t = loginBotTexts(request.lang ?? langFromTelegram(languageCode));
  if (request.state === "gone") {
    await sendMessage(chatId, t.expired);
    return;
  }
  if (request.state === "approved") {
    await sendMessage(chatId, t.already);
    return;
  }
  await sendMessage(chatId, t.prompt, {
    reply_markup: { inline_keyboard: [[{ text: t.button, callback_data: callbackDataFor(loginId) }]] },
  });
}

/**
 * «Увійти на сайт» pressed. The press comes from the person's own private
 * chat with the bot, so `from` is the Telegram user who confirms.
 */
async function handleCallbackQuery(query: TelegramCallbackQuery): Promise<void> {
  const loginId = loginIdFromCallbackData(query.data);
  if (!loginId || query.from.is_bot || (query.message && query.message.chat.type !== "private")) {
    await answerCallbackQuery(query.id);
    return;
  }
  const result = await approveTelegramLogin(loginId, query.from.id, query.from.username);
  const t = loginBotTexts(result.approved ? result.lang : langFromTelegram(query.from.language_code));
  if (!result.approved) {
    await answerCallbackQuery(query.id, { text: t.alert_invalid, alert: true });
    return;
  }
  await answerCallbackQuery(query.id);
  if (query.message?.date) {
    await editMessageText(query.message.chat.id, query.message.message_id, t.done);
  } else {
    await sendMessage(query.from.id, t.done);
  }
}
