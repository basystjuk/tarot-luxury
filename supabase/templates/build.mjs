// The sign-in letter (C23): one Supabase template, three languages.
//
//   node supabase/templates/build.mjs                 → magic_link.html, magic_link.subject.txt
//   node supabase/templates/build.mjs --preview DIR   → also DIR/letter-uk|ru|en.html with a sample code
//
// Supabase keeps one template per letter type, so the letter picks its
// language itself, from the address the page asks Supabase to come back to:
// the site sends `${origin}/${lang}/account/callback` (lib/auth/email-redirect.ts),
// and on ellen-soul.com that address is one of three exact strings. Anything
// else (a preview deploy, localhost: Supabase replaces addresses outside
// ellen-soul.com with the Site URL) gets the Ukrainian letter.
//
// Supabase renders it with Go's html/template: `{{ .Token }}` is the code,
// `{{ .Email }}` the address, `{{ .RedirectTo }}` that address. HTML comments
// are dropped by it, so there are none in the letter. After a change: run
// this, paste both files into Supabase (Authentication → Emails → «Magic link
// or OTP» and «Confirm sign up»), send yourself a code.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = "https://ellen-soul.com";
const LANGS = ["uk", "ru", "en"];
export const redirectFor = (lang) => `${SITE}/${lang}/account/callback`;

const TEXT = {
  // After the code; the sender's name is «Ellen Soul». Supabase takes a subject
  // of at most 255 characters, template included.
  subject: { uk: "ваш код для входу", ru: "ваш код для входа", en: "your sign-in code" },
  preheader: {
    uk: "Введіть цей код на сайті. Він діє одну годину.",
    ru: "Введите этот код на сайте. Он действует один час.",
    en: "Enter this code on the site. It works for one hour.",
  },
  subtitle: { uk: "таро · психологія", ru: "таро · психология", en: "tarot · psychology" },
  heading: { uk: "Ваш код для входу", ru: "Ваш код для входа", en: "Your sign-in code" },
  lead: {
    uk: "Введіть його на сайті Ellen Soul, де ви щойно вказали цю пошту.",
    ru: "Введите его на сайте Ellen Soul, где вы только что указали эту почту.",
    en: "Enter it on the Ellen Soul site, where you’ve just typed this address.",
  },
  validity: {
    uk: "Код діє годину й спрацює лише раз.",
    ru: "Код действует час и сработает лишь раз.",
    en: "The code is valid for one hour and works once.",
  },
  safety: {
    uk: "Не просили код? Просто видаліть цей лист: без коду ніхто не увійде у ваш кабінет. І нікому його не пересилайте — Ellen Soul ніколи не просить код.",
    ru: "Не запрашивали код? Просто удалите это письмо: без кода никто не войдёт в ваш кабинет. И никому его не пересылайте — Ellen Soul никогда не просит код.",
    en: "Didn't ask for a code? Just delete this email: no one can enter your account without it. And never forward it — Ellen Soul never asks for the code.",
  },
  signoff: { uk: "З теплом,", ru: "С теплом,", en: "With warmth," },
  channel: { uk: "Telegram-канал", ru: "Telegram-канал", en: "Telegram channel" },
  why: {
    uk: "Лист надіслано, бо на ellen-soul.com попросили код для входу з адресою {email}.",
    ru: "Письмо отправлено, потому что на ellen-soul.com запросили код для входа с адресом {email}.",
    en: "You got this email because a sign-in code for {email} was requested on ellen-soul.com.",
  },
};

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Palette (DESIGN_SYSTEM): cream-50 card, sand-100 page, warm text, gold accents.
const SERIF = "'Cormorant Garamond',Cormorant,Georgia,'Times New Roman',serif";
const SANS = "Jost,'Helvetica Neue',Helvetica,Arial,sans-serif";

/** The letter, with `t(key)` giving each text and `v(name)` each value. */
function letter(t, v, htmlLang, langPath) {
  return `<!DOCTYPE html>
<html lang="${htmlLang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light">
<title>Ellen Soul</title>
</head>
<body style="margin:0;padding:0;background-color:#F2EBD9;-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;">${t("preheader")}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F2EBD9;">
<tr><td align="center" style="padding:32px 12px 40px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;background-color:#FDFBF7;border:1px solid #E8DCC5;border-radius:12px;">
<tr><td align="center" style="padding:40px 28px 0;">
<div style="font-family:${SERIF};font-size:34px;line-height:1.1;color:#1C1512;letter-spacing:0.5px;">Ellen Soul</div>
<div style="font-family:${SANS};font-size:10px;line-height:1;letter-spacing:0.18em;text-transform:uppercase;color:#7A6A58;padding-top:8px;">${t("subtitle")}</div>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:22px;">
<tr>
<td width="56" valign="middle"><div style="height:1px;line-height:1px;font-size:0;background-color:#E8C98A;">&nbsp;</div></td>
<td valign="middle" style="padding:0 12px;font-family:${SERIF};font-size:15px;line-height:1;color:#D4A853;">&#10022;</td>
<td width="56" valign="middle"><div style="height:1px;line-height:1px;font-size:0;background-color:#E8C98A;">&nbsp;</div></td>
</tr>
</table>
</td></tr>
<tr><td align="center" style="padding:14px 32px 0;">
<h1 style="margin:0;font-family:${SERIF};font-weight:400;font-size:30px;line-height:1.2;color:#1C1512;">${t("heading")}</h1>
<p style="margin:12px 0 0;font-family:${SANS};font-size:15px;line-height:1.6;color:#3D2F20;">${t("lead")}</p>
</td></tr>
<tr><td align="center" style="padding:26px 24px 0;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="background-color:#FAF7F0;border:1px solid #E8C98A;border-radius:12px;">
<tr><td align="center" style="padding:18px 22px 18px 30px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:32px;line-height:1;font-weight:500;letter-spacing:8px;color:#1C1512;">${v("code")}</td></tr>
</table>
<p style="margin:14px 0 0;font-family:${SANS};font-size:13px;line-height:1.5;color:#7A6A58;">${t("validity")}</p>
</td></tr>
<tr><td style="padding:28px 32px 0;"><div style="border-top:1px solid #E8DCC5;font-size:0;line-height:0;">&nbsp;</div></td></tr>
<tr><td align="center" style="padding:20px 32px 0;">
<p style="margin:0;font-family:${SANS};font-size:13px;line-height:1.6;color:#5C4530;">${t("safety")}</p>
</td></tr>
<tr><td align="center" style="padding:26px 32px 36px;">
<div style="font-family:${SANS};font-size:13px;line-height:1.4;color:#7A6A58;">${t("signoff")}</div>
<div style="font-family:${SERIF};font-style:italic;font-size:24px;line-height:1.3;color:#9A6E28;padding-top:2px;">Ellen Soul</div>
</td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
<tr><td align="center" style="padding:20px 20px 0;font-family:${SANS};font-size:12px;line-height:1.7;color:#7A6A58;">
<a href="${SITE}/${langPath}" style="color:#9A6E28;text-decoration:none;">ellen-soul.com</a>&nbsp;&nbsp;·&nbsp;&nbsp;<a href="https://t.me/ellen_soul_taro" style="color:#9A6E28;text-decoration:none;">${t("channel")}</a><br>
${t("why")}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>
`;
}

const fill = (s, vals) => s.replace(/\{(code|email)\}/g, (_, k) => vals[k]);

// ── The Supabase template ────────────────────────────────────────────────────
const GO_VALUES = { code: "{{ .Token }}", email: "{{ .Email }}" };
const pick = (byLang) =>
  `{{ if $ru }}${byLang.ru}{{ else if $en }}${byLang.en}{{ else }}${byLang.uk}{{ end }}`;
const goText = (key) => pick(Object.fromEntries(LANGS.map((l) => [l, fill(esc(TEXT[key][l]), GO_VALUES)])));
const vars =
  `{{ $ru := eq .RedirectTo "${redirectFor("ru")}" }}` + `{{ $en := eq .RedirectTo "${redirectFor("en")}" }}`;
const goTemplate = vars + letter(goText, (k) => GO_VALUES[k], pick({ uk: "uk", ru: "ru", en: "en" }), pick({ uk: "uk", ru: "ru", en: "en" }));

const goSubject =
  `{{ .Token }} — {{ if eq .RedirectTo "${redirectFor("ru")}" }}${TEXT.subject.ru}` +
  `{{ else if eq .RedirectTo "${redirectFor("en")}" }}${TEXT.subject.en}{{ else }}${TEXT.subject.uk}{{ end }}`;
if (goSubject.length > 255) throw new Error(`subject is ${goSubject.length} characters, Supabase takes 255`);

const here = dirname(fileURLToPath(import.meta.url));
writeFileSync(join(here, "magic_link.html"), goTemplate);
writeFileSync(join(here, "magic_link.subject.txt"), goSubject + "\n");

// ── Previews ─────────────────────────────────────────────────────────────────
const at = process.argv.indexOf("--preview");
if (at > 0 && process.argv[at + 1]) {
  const dir = process.argv[at + 1];
  mkdirSync(dir, { recursive: true });
  const sample = { code: "48207135", email: "olena@example.com" };
  for (const lang of LANGS) {
    const t = (key) => fill(esc(TEXT[key][lang]), sample);
    writeFileSync(join(dir, `letter-${lang}.html`), letter(t, (k) => sample[k], lang, lang));
    writeFileSync(join(dir, `subject-${lang}.txt`), `${sample.code} — ${TEXT.subject[lang]}\n`);
  }
}
console.log("ok:", join(here, "magic_link.html"));
