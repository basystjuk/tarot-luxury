/**
 * POST /api/telegram/webhook
 *
 * Receives updates from the Telegram Bot API. We handle:
 *   1. /start <token>        — link a chat to the user who issued the token
 *   2. /start login_<id>     — sign-in with Telegram: the bot asks to confirm
 *   3. «Увійти на сайт» press — confirms that sign-in (callback query)
 *   4. /start (no token)     — generic welcome message
 *   5. Anything else         — gentle no-op reply so the user knows the bot heard
 *   6. «Так, обʼєднати» / «Ні» — after 1, from a Telegram that already has an
 *      account of its own: one account, or nothing changes (C25)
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
import { accountsMadeByTelegram, mergeAccountInto } from "@/lib/account/merge";
import {
  callbackDataFor,
  isLinkToken,
  langFromTelegram,
  loginBotTexts,
  loginIdFromCallbackData,
  loginIdFromStartParam,
  maskedEmail,
  mergeCallbackData,
  mergeChoiceFromCallbackData,
  shownEmail,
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

  // This Telegram already has an account of its own, made by signing in with
  // it: the two become one only if the person says so (C25).
  const madeByTelegram = await accountsMadeByTelegram(chatId, tok.user_id);
  if (madeByTelegram.length > 0) {
    // The buttons carry the token; every token the cabinet makes fits them.
    if (isLinkToken(token)) await askToMerge(chatId, token, tok.user_id);
    else await sendMessage(chatId, "Посилання недійсне. Згенеруй нове у кабінеті на сайті.");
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
  await sendMessage(chatId, linkedText(firstName, false));
}

function linkedText(firstName: string, merged: boolean): string {
  return (
    `<b>✓ Telegram підключено</b>\n\n` +
    `Привіт${firstName ? `, ${escapeHtml(firstName)}` : ""} ✨\n\n` +
    `Тепер ти отримуватимеш сповіщення про затемнення, ` +
    `Lunar Return, важливі моменти Місяця та особисті повідомлення від Ellen.\n\n` +
    `Налаштувати які саме — у <a href="https://ellen-soul.com/uk/account">кабінеті</a>.` +
    (merged
      ? `\n\nКабінети обʼєднано: журнал карт, дані народження й налаштування тепер в одному кабінеті.`
      : ``)
  );
}

// ── One account where a person had two (C25) ──────────────────────────────

/**
 * The link from «Підключити Telegram» was opened in a Telegram that already
 * has an account of its own. The question names the account the link leads
 * to (its address masked): the link may be someone else's. The token stays
 * unused until a button is pressed, and expires as usual (10 minutes).
 */
async function askToMerge(chatId: number, token: string, userId: string): Promise<void> {
  const admin = getSupabaseAdmin();
  const { data } = admin
    ? await admin.from("profiles").select("email").eq("id", userId).maybeSingle()
    : { data: null };
  const email = shownEmail((data as { email?: string | null } | null)?.email);
  await sendMessage(chatId,
    `<b>Обʼєднати кабінети?</b>\n\n` +
    `У цього Telegram уже є свій кабінет на сайті: раніше тут був вхід через Telegram. ` +
    (email
      ? `А посилання веде до кабінету з поштою <b>${escapeHtml(maskedEmail(email))}</b>.\n\n` +
        `Якщо обидва твої, натисни «Так, обʼєднати»: журнал карт, дані народження й налаштування ` +
        `перейдуть у кабінет з поштою, і входити можна буде і через Telegram, і поштою.\n\n`
      : `А посилання веде до іншого кабінету.\n\n` +
        `Якщо обидва твої, натисни «Так, обʼєднати»: журнал карт, дані народження й налаштування перейдуть туди.\n\n`) +
    `Посилання не твоє або не знаєш, звідки воно, — натисни «Ні»: нічого не зміниться.`,
    {
      reply_markup: {
        inline_keyboard: [
          [{ text: "Так, обʼєднати", callback_data: mergeCallbackData(token, true) }],
          [{ text: "Ні", callback_data: mergeCallbackData(token, false) }],
        ],
      },
    },
  );
}

/** «Так, обʼєднати» or «Ні» under that question. */
async function handleMergeChoice(query: TelegramCallbackQuery, choice: { token: string; yes: boolean }): Promise<void> {
  const admin = getSupabaseAdmin();
  // Only in the person's own chat with the bot, whose id is theirs.
  const chatId = query.from.id;
  if (!admin || query.from.is_bot || !query.message || query.message.chat.id !== chatId) {
    await answerCallbackQuery(query.id);
    return;
  }
  await answerCallbackQuery(query.id);
  const message = query.message;
  // The buttons go away with the new text.
  const reply = (text: string) =>
    message.date ? editMessageText(chatId, message.message_id, text) : sendMessage(chatId, text);

  // Either answer uses the link up, and only one press counts.
  const { data } = await admin
    .from("telegram_link_tokens")
    .update({ consumed_at: new Date().toISOString() })
    .eq("token", choice.token)
    .is("consumed_at", null)
    .select("user_id, expires_at")
    .maybeSingle();
  const tok = data as { user_id: string; expires_at: string } | null;
  if (!tok || new Date(tok.expires_at).getTime() < Date.now()) {
    await reply("Це посилання вже використане або застаріло. Якщо потрібно — натисни «Підключити Telegram» у кабінеті ще раз.");
    return;
  }
  if (!choice.yes) {
    await reply("Добре, нічого не змінено: Telegram лишається у своєму кабінеті.");
    return;
  }

  // The data first: the merge also brings the Telegram link over, and if it
  // fails, both accounts stay as they were.
  let merged = false;
  for (const id of await accountsMadeByTelegram(chatId, tok.user_id)) {
    if (!(await mergeAccountInto(id, tok.user_id)).ok) {
      await reply("Не вдалося обʼєднати кабінети, нічого не змінено. Спробуй трохи згодом: натисни «Підключити Telegram» у кабінеті ще раз.");
      return;
    }
    merged = true;
  }
  await linkTelegramChat(tok.user_id, chatId, query.from.username ?? null);
  await reply(linkedText(query.from.first_name ?? "", merged));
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
 * «Увійти на сайт» pressed (or a merge answer, above). The press comes from
 * the person's own private chat with the bot, so `from` is the Telegram user
 * who confirms.
 */
async function handleCallbackQuery(query: TelegramCallbackQuery): Promise<void> {
  const mergeChoice = mergeChoiceFromCallbackData(query.data);
  if (mergeChoice) {
    await handleMergeChoice(query, mergeChoice);
    return;
  }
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
