/**
 * Sign-in with Telegram: the parts without secrets or Node.js APIs, shared by
 * the server, the bot's webhook, the cabinet, the admin and `npm test`.
 * The flow itself: lib/auth/telegram-login.ts.
 */

export type LoginLang = "uk" | "ru" | "en";

export function loginLang(value: unknown): LoginLang {
  return value === "ru" || value === "en" ? value : "uk";
}

// ── Attempt ids ─────────────────────────────────────────────────────────────
// 18 random bytes as base64url: 24 characters of [A-Za-z0-9_-], the alphabet
// Telegram allows in a start parameter (at most 64 characters).

const LOGIN_ID = /^[A-Za-z0-9_-]{24}$/;
const START_PREFIX = "login_";
const CALLBACK_PREFIX = "login:";

export function isLoginId(value: unknown): value is string {
  return typeof value === "string" && LOGIN_ID.test(value);
}

/** `/start login_<id>` → the id; anything else (a link token, junk) → null. */
export function loginIdFromStartParam(param: string | undefined): string | null {
  if (!param?.startsWith(START_PREFIX)) return null;
  const id = param.slice(START_PREFIX.length);
  return isLoginId(id) ? id : null;
}

export function startParamFor(id: string): string {
  return `${START_PREFIX}${id}`;
}

/** The bot's «Увійти на сайт» button carries `login:<id>` (64 bytes at most). */
export function callbackDataFor(id: string): string {
  return `${CALLBACK_PREFIX}${id}`;
}

export function loginIdFromCallbackData(data: string | undefined): string | null {
  if (!data?.startsWith(CALLBACK_PREFIX)) return null;
  const id = data.slice(CALLBACK_PREFIX.length);
  return isLoginId(id) ? id : null;
}

// ── The address of an account made by Telegram ─────────────────────────────
// Supabase needs an email for every account it can sign in, and a person who
// comes through Telegram gives none. The account gets an address that cannot
// receive mail: `.invalid` is reserved for that (RFC 2606) and never resolves,
// so nobody can ever own it and take the account over by email. Supabase
// sends nothing when the server creates such an account or signs it in
// (checked in its source: admin create user, generate link).
// The address is never shown: the cabinet and the admin show Telegram instead.

const TELEGRAM_EMAIL_DOMAIN = "telegram.invalid";

export function telegramLoginEmail(telegramId: number): string {
  return `tg${telegramId}@${TELEGRAM_EMAIL_DOMAIN}`;
}

export function isTelegramLoginEmail(email: string | null | undefined): boolean {
  return typeof email === "string" && email.toLowerCase().endsWith(`@${TELEGRAM_EMAIL_DOMAIN}`);
}

/** A real address to show, or null for none and for the Telegram placeholder. */
export function shownEmail(email: string | null | undefined): string | null {
  return email && !isTelegramLoginEmail(email) ? email : null;
}

// ── Two accounts of one person (C25) ───────────────────────────────────────
// «Підключити Telegram» in an account, pressed in a Telegram that already has
// an account of its own (made by signing in with it): the bot asks before the
// two become one and shows whose account the link leads to. A link someone
// else sent must not carry this person's data off to that someone.

const MERGE_YES = "merge:";
const MERGE_NO = "nomerge:";
/** The cabinet's link tokens: 16 random bytes in hex (app/api/telegram/link). */
const LINK_TOKEN = /^[0-9a-f]{32}$/;

export function isLinkToken(value: unknown): value is string {
  return typeof value === "string" && LINK_TOKEN.test(value);
}

export function mergeCallbackData(token: string, yes: boolean): string {
  return `${yes ? MERGE_YES : MERGE_NO}${token}`;
}

export function mergeChoiceFromCallbackData(data: string | undefined): { token: string; yes: boolean } | null {
  if (!data) return null;
  const prefix = data.startsWith(MERGE_YES) ? MERGE_YES : data.startsWith(MERGE_NO) ? MERGE_NO : null;
  if (!prefix) return null;
  const token = data.slice(prefix.length);
  return isLinkToken(token) ? { token, yes: prefix === MERGE_YES } : null;
}

/** `a•••@gmail.com`: enough for its owner to know it, too little to write to it. */
export function maskedEmail(email: string): string {
  const at = email.lastIndexOf("@");
  return at > 0 ? `${email[0]}•••${email.slice(at)}` : "•••";
}

// ── Which account a Telegram user signs in to ──────────────────────────────
// One Telegram can be linked to more than one account: say a person signed in
// with Telegram first, later with email, and linked the same Telegram there.
// The account with a real address wins (the one they set up on purpose), then
// the one changed most recently.

export type LinkedProfile = {
  id: string;
  email: string | null;
  updated_at: string | null;
  created_at: string | null;
};

export function pickLinkedProfile(profiles: LinkedProfile[]): LinkedProfile | null {
  if (profiles.length === 0) return null;
  const time = (p: LinkedProfile) => Date.parse(p.updated_at ?? p.created_at ?? "") || 0;
  return [...profiles].sort((a, b) => {
    const realA = shownEmail(a.email) ? 1 : 0;
    const realB = shownEmail(b.email) ? 1 : 0;
    if (realA !== realB) return realB - realA;
    return time(b) - time(a);
  })[0];
}

// ── What the bot says ──────────────────────────────────────────────────────
// Replies to the person's own action, in the language of the page they
// started from. HTML parse mode; nothing here comes from the person.

export type LoginBotTexts = {
  prompt: string;
  button: string;
  done: string;
  already: string;
  expired: string;
  alert_invalid: string;
};

const BOT_TEXTS: Record<LoginLang, LoginBotTexts> = {
  uk: {
    prompt:
      "<b>✦ Вхід до кабінету Ellen Soul</b>\n\n" +
      "Натисни «Увійти на сайт», і кабінет відкриється на ellen-soul.com у браузері, з якого ти входиш.\n\n" +
      "Якщо це посилання тобі хтось надіслав, не натискай: так чужа людина отримає доступ до твого кабінету.",
    button: "✓ Увійти на сайт",
    done:
      "<b>✓ Вхід підтверджено</b>\n\n" +
      "Повернись у браузер: кабінет відкриється сам.\n\n" +
      "Сповіщення з кабінету приходитимуть сюди. Вибрати, які саме, або вимкнути їх можна в кабінеті, у розділі «Сповіщення».",
    already: "Цей вхід уже підтверджено. Повернись у браузер.",
    expired: "Час на цей вхід минув. Натисни «Увійти через Telegram» на сайті ще раз.",
    alert_invalid: "Цей вхід уже недійсний. Почни вхід на сайті ще раз.",
  },
  ru: {
    prompt:
      "<b>✦ Вход в кабинет Ellen Soul</b>\n\n" +
      "Нажми «Войти на сайт», и кабинет откроется на ellen-soul.com в браузере, из которого ты входишь.\n\n" +
      "Если эту ссылку тебе кто-то прислал, не нажимай: так посторонний получит доступ к твоему кабинету.",
    button: "✓ Войти на сайт",
    done:
      "<b>✓ Вход подтверждён</b>\n\n" +
      "Вернись в браузер: кабинет откроется сам.\n\n" +
      "Уведомления из кабинета будут приходить сюда. Выбрать, какие именно, или отключить их можно в кабинете, в разделе «Уведомления».",
    already: "Этот вход уже подтверждён. Вернись в браузер.",
    expired: "Время на этот вход вышло. Нажми «Войти через Telegram» на сайте ещё раз.",
    alert_invalid: "Этот вход уже недействителен. Начни вход на сайте ещё раз.",
  },
  en: {
    prompt:
      "<b>✦ Sign in to your Ellen Soul account</b>\n\n" +
      "Tap “Sign in to the site” and your account will open on ellen-soul.com, in the browser you are signing in from.\n\n" +
      "If someone sent you this link, don't tap: that would give a stranger access to your account.",
    button: "✓ Sign in to the site",
    done:
      "<b>✓ Sign-in confirmed</b>\n\n" +
      "Go back to your browser: your account will open by itself.\n\n" +
      "Notifications from your account will come here. Choose which ones, or turn them off, in your account under “Notifications”.",
    already: "This sign-in is already confirmed. Go back to your browser.",
    expired: "This sign-in has expired. Tap “Sign in with Telegram” on the site again.",
    alert_invalid: "This sign-in is no longer valid. Start again on the site.",
  },
};

export function loginBotTexts(lang: LoginLang): LoginBotTexts {
  return BOT_TEXTS[lang];
}

/** Telegram's own language code of the person (`uk`, `ru`, `en-GB`…). */
export function langFromTelegram(code: string | undefined): LoginLang {
  const base = code?.toLowerCase().split("-")[0];
  return base === "ru" ? "ru" : base === "en" ? "en" : "uk";
}
