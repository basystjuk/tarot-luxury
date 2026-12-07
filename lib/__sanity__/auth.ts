/**
 * Sanity checks for sign-in (Telegram, Google, email; owner 2026-12-07) —
 * not a real test runner; runs as part of `npm test`.
 * Sets process.exitCode = 1 on any mismatch.
 */

import {
  callbackDataFor,
  isLoginId,
  isTelegramLoginEmail,
  langFromTelegram,
  loginBotTexts,
  loginIdFromCallbackData,
  loginIdFromStartParam,
  loginLang,
  pickLinkedProfile,
  shownEmail,
  startParamFor,
  telegramLoginEmail,
} from "../auth/telegram-login-shared";
import { readSignInNext } from "../auth/sign-in-next";
import { isEmbeddedBrowser } from "../auth/embedded-browser";
import { safeNextPath } from "../safe-redirect";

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

// ── Attempt ids in the bot's start parameter and button ──────────────────
const ID = "AbCdEfGhIjKlMnOpQrStUv_-"; // 24 characters of base64url
eq("an attempt id is 24 base64url characters", isLoginId(ID), true);
eq("a shorter id is refused", isLoginId(ID.slice(1)), false);
eq("an id with other characters is refused", isLoginId(`${ID.slice(1)}.`), false);
eq("start parameter round trip", loginIdFromStartParam(startParamFor(ID)), ID);
eq("start parameter fits Telegram's 64 characters", startParamFor(ID).length <= 64, true);
eq("start parameter uses only Telegram's alphabet", /^[A-Za-z0-9_-]+$/.test(startParamFor(ID)), true);
eq("a cabinet link token is not a sign-in", loginIdFromStartParam("0123456789abcdef0123456789abcdef"), null);
eq("no start parameter", loginIdFromStartParam(undefined), null);
eq("junk after the prefix", loginIdFromStartParam("login_../../x"), null);
eq("button data round trip", loginIdFromCallbackData(callbackDataFor(ID)), ID);
eq("button data fits Telegram's 64 bytes", new TextEncoder().encode(callbackDataFor(ID)).length <= 64, true);
eq("other button data is ignored", loginIdFromCallbackData("other:x"), null);

// ── The placeholder address of an account made with Telegram ─────────────
const placeholder = telegramLoginEmail(123456789);
eq("placeholder address", placeholder, "tg123456789@telegram.invalid");
eq("placeholder is recognised", isTelegramLoginEmail(placeholder), true);
eq("placeholder in capitals is recognised", isTelegramLoginEmail(placeholder.toUpperCase()), true);
eq("a real address is not a placeholder", isTelegramLoginEmail("olena@gmail.com"), false);
eq("an address that only contains the domain is not one", isTelegramLoginEmail("x@telegram.invalid.example.com"), false);
eq("no address", isTelegramLoginEmail(null), false);
eq("placeholder is never shown", shownEmail(placeholder), null);
eq("a real address is shown", shownEmail("olena@gmail.com"), "olena@gmail.com");
// Supabase checks only the form of the address (checkmail.ValidateFormat).
eq(
  "placeholder has the form of an address",
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/.test(placeholder),
  true,
);

// ── Which account a Telegram user signs in to ────────────────────────────
const tgAccount = { id: "tg", email: placeholder, updated_at: "2026-12-07T10:00:00Z", created_at: "2026-12-01T10:00:00Z" };
const mailAccount = { id: "mail", email: "olena@gmail.com", updated_at: "2026-12-02T10:00:00Z", created_at: "2026-11-01T10:00:00Z" };
const newerMail = { id: "mail2", email: "o@ukr.net", updated_at: "2026-12-05T10:00:00Z", created_at: "2026-11-20T10:00:00Z" };
eq("no linked account", pickLinkedProfile([]), null);
eq("one linked account", pickLinkedProfile([tgAccount])?.id, "tg");
eq("a real address wins over a newer placeholder", pickLinkedProfile([tgAccount, mailAccount])?.id, "mail");
eq("then the one changed last", pickLinkedProfile([mailAccount, newerMail, tgAccount])?.id, "mail2");
eq("no dates at all still picks one", pickLinkedProfile([{ id: "a", email: null, updated_at: null, created_at: null }])?.id, "a");

// ── Languages ────────────────────────────────────────────────────────────
eq("page language ru", loginLang("ru"), "ru");
eq("unknown page language is uk", loginLang("de"), "uk");
eq("Telegram en-GB", langFromTelegram("en-GB"), "en");
eq("Telegram ru", langFromTelegram("ru"), "ru");
eq("Telegram without a language", langFromTelegram(undefined), "uk");
for (const lang of ["uk", "ru", "en"] as const) {
  const t = loginBotTexts(lang);
  const missing = Object.entries(t).filter(([, v]) => !v.trim()).map(([k]) => k);
  eq(`bot texts ${lang}: none empty`, missing, []);
  // HTML parse mode: only <b> may appear, every tag closed.
  const tags = Object.values(t).join(" ").match(/<\/?[a-z]+>/g) ?? [];
  eq(`bot texts ${lang}: only <b> tags`, tags.every((tag) => tag === "<b>" || tag === "</b>"), true);
  eq(`bot texts ${lang}: tags closed`, tags.filter((x) => x === "<b>").length, tags.filter((x) => x === "</b>").length);
}

// ── Where to go after signing in ─────────────────────────────────────────
eq("next from the cookie, encoded", safeNextPath(readSignInNext("%2Fuk%2Fstudio%2Fnumerology"), "/uk/account"), "/uk/studio/numerology");
eq("next from the cookie, already decoded", safeNextPath(readSignInNext("/ru/studio/horoscope"), "/ru/account"), "/ru/studio/horoscope");
eq("a cookie pointing off the site is refused", safeNextPath(readSignInNext("https%3A%2F%2Fevil.example"), "/uk/account"), "/uk/account");
eq("a cookie with // is refused", safeNextPath(readSignInNext("%2F%2Fevil.example"), "/uk/account"), "/uk/account");
eq("a broken cookie value is kept as it is, then checked", safeNextPath(readSignInNext("%E0%A4%A"), "/uk/account"), "/uk/account");
eq("no cookie", readSignInNext(undefined), null);

// ── Google is hidden in other apps' browsers ─────────────────────────────
const UA = {
  iphoneSafari: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  iphoneChrome: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
  iphoneInstagram: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 357.0.0.25.101 (iPhone15,2; iOS 18_1; uk_UA; uk; scale=3.00; 1179x2556; 658309426)",
  iphoneWebView: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
  androidChrome: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  androidWebView: "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36",
  androidFacebook: "Mozilla/5.0 (Linux; Android 14; SM-S918B Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/490.0.0.27.68;]",
  macSafari: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  windowsChrome: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};
eq("iPhone Safari keeps Google", isEmbeddedBrowser(UA.iphoneSafari), false);
eq("iPhone Chrome keeps Google", isEmbeddedBrowser(UA.iphoneChrome), false);
eq("Instagram on iPhone hides it", isEmbeddedBrowser(UA.iphoneInstagram), true);
eq("an iPhone app's WebView hides it", isEmbeddedBrowser(UA.iphoneWebView), true);
eq("Android Chrome keeps Google", isEmbeddedBrowser(UA.androidChrome), false);
eq("Android WebView hides it", isEmbeddedBrowser(UA.androidWebView), true);
eq("Facebook on Android hides it", isEmbeddedBrowser(UA.androidFacebook), true);
eq("Mac Safari keeps Google", isEmbeddedBrowser(UA.macSafari), false);
eq("Windows Chrome keeps Google", isEmbeddedBrowser(UA.windowsChrome), false);

if (process.exitCode) console.log("\nauth sanity: FAILED");
else console.log("\nauth sanity: all ok");
