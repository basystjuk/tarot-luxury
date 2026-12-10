"use client";

/**
 * The sign-in page (owner 2026-12-07): three ways into the same cabinet.
 *
 *   1. Telegram — the main button. The page gets an attempt from the server
 *      as soon as it opens, so the button is a real link to the bot: a tap
 *      opens the Telegram app on a phone (a link opened from a script after a
 *      wait often does not). Then the page asks every 2 s whether the person
 *      confirmed in the bot, and opens the cabinet. lib/auth/telegram-login.ts
 *   2. Google — Supabase's own flow, back through /account/callback. Hidden in
 *      the browsers inside other apps: Google refuses to sign in there.
 *   3. Email — Supabase sends a letter with a code and a link. The code is
 *      typed here, in this browser; the link works too.
 *
 * One primary button per screen: Telegram on the choice, «Надіслати код» and
 * «Увійти» on the email screens.
 */

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, KeyRound, Loader2, Mail, Send } from "lucide-react";
import AnimatedSection from "@/components/ui/AnimatedSection";
import GoldDivider from "@/components/ui/GoldDivider";
import FormSuccess from "@/components/ui/FormSuccess";
import { getSupabaseBrowser, isSupabaseConfigured } from "@/lib/supabase/client";
import { track } from "@/lib/analytics/posthog";
import { SIGN_IN_NEXT_COOKIE, SIGN_IN_NEXT_MAX_AGE } from "@/lib/auth/sign-in-next";
import { isEmbeddedBrowser } from "@/lib/auth/embedded-browser";
import { emailRedirectFor } from "@/lib/auth/email-redirect";
import type { SignInMethods } from "@/lib/auth/sign-in-methods";
import { SIGN_IN_TEXTS, type SignInTexts } from "./_texts";

export type SignInError = "link" | "oauth";
type Lang = "uk" | "ru" | "en";
type View = "choose" | "email" | "code" | "telegram";
type TgLink = { id: string; deeplink: string; expiresAt: number };
type TgState = "preparing" | "ready" | "unavailable" | "waiting" | "signing" | "expired" | "failed";

const POLL_MS = 2000;
/** A fresh attempt this long before the old one runs out. */
const REFRESH_BEFORE_MS = 60_000;
/** Supabase lets one address ask for a new letter once a minute. */
const RESEND_AFTER_MS = 60_000;

// The cabinet's padding (DESIGN_SYSTEM): on a 320 px phone the buttons keep
// room for their icon and label.
const CARD = "card-luxury p-5 sm:p-8 hover:transform-none";

// The browser inside another app: no Google there (lib/auth/embedded-browser).
const noSubscribe = () => () => {};

function rememberNext(next: string) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${SIGN_IN_NEXT_COOKIE}=${encodeURIComponent(next)}; Path=/; Max-Age=${SIGN_IN_NEXT_MAX_AGE}; SameSite=Lax${secure}`;
}

function GoogleMark() {
  // Google's «G» in its own colours, as its sign-in guidelines require
  // (DESIGN_SYSTEM: the one mark outside the palette).
  return (
    <svg aria-hidden width="18" height="18" viewBox="0 0 48 48" className="shrink-0">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export function SignInClient({
  lang,
  next,
  methods,
  initialError,
}: {
  lang: Lang;
  /** Where to go after signing in: a path on this site, checked on the server. */
  next: string;
  methods: SignInMethods;
  initialError: SignInError | null;
}) {
  const t = SIGN_IN_TEXTS[lang];
  const configured = isSupabaseConfigured();
  const embedded = useSyncExternalStore(noSubscribe, () => isEmbeddedBrowser(navigator.userAgent), () => false);

  const [view, setView] = useState<View>("choose");
  const [error, setError] = useState<string | null>(
    initialError === "link" ? t.err_link : initialError === "oauth" ? t.err_oauth : null,
  );

  // ── Telegram ──────────────────────────────────────────────────────────────
  const [tg, setTg] = useState<TgLink | null>(null);
  const [tgState, setTgState] = useState<TgState>(methods.telegram ? "preparing" : "unavailable");

  const prepareTelegram = useCallback(async () => {
    setTgState("preparing");
    try {
      const res = await fetch("/api/auth/telegram/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lang }),
      });
      if (!res.ok) {
        setTgState("unavailable");
        return;
      }
      const data = (await res.json()) as { id: string; deeplink: string; expiresIn: number };
      // Counted on this device's clock: a phone set minutes wrong would see a
      // server time as long past, and every attempt as expired.
      setTg({ id: data.id, deeplink: data.deeplink, expiresAt: Date.now() + data.expiresIn * 1000 });
      setTgState("ready");
    } catch {
      setTgState("unavailable");
    }
  }, [lang]);

  // One attempt when the page opens (the ref keeps React's development double
  // run from asking twice).
  const asked = useRef(false);
  useEffect(() => {
    if (!methods.telegram || !configured || asked.current) return;
    asked.current = true;
    void prepareTelegram();
  }, [methods.telegram, configured, prepareTelegram]);

  // A page left open: a fresh attempt before this one runs out, so the button
  // never leads to an expired one.
  useEffect(() => {
    if (tgState !== "ready" || !tg) return;
    const timer = window.setTimeout(() => void prepareTelegram(), Math.max(0, tg.expiresAt - Date.now() - REFRESH_BEFORE_MS));
    return () => window.clearTimeout(timer);
  }, [tgState, tg, prepareTelegram]);

  // Waiting for the bot: ask now and then, and at once when the person comes
  // back to this tab from Telegram. One question at a time.
  useEffect(() => {
    if (tgState !== "waiting" || !tg) return;
    let stopped = false;
    let busy = false;
    let timer: number | undefined;
    const check = async () => {
      if (stopped || busy) return;
      window.clearTimeout(timer);
      if (Date.now() > tg.expiresAt + 5000) {
        setTgState("expired");
        return;
      }
      busy = true;
      let status: string | null = null;
      try {
        const res = await fetch("/api/auth/telegram/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: tg.id }),
        });
        status = res.ok ? ((await res.json()) as { status?: string }).status ?? null : null;
      } catch {
        status = null; // offline for a moment: ask again
      }
      busy = false;
      if (stopped) return;
      if (status === "signed_in") {
        stopped = true;
        setTgState("signing");
        track("sign_in_completed", { method: "telegram" });
        window.location.assign(next);
        return;
      }
      if (status === "expired") return setTgState("expired");
      if (status === "failed") return setTgState("failed");
      timer = window.setTimeout(check, POLL_MS);
    };
    timer = window.setTimeout(check, POLL_MS);
    const onBack = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onBack);
    window.addEventListener("focus", onBack);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onBack);
      window.removeEventListener("focus", onBack);
    };
  }, [tgState, tg, next]);

  function onTelegramTap() {
    // The link itself opens Telegram; this only switches the page to waiting.
    setError(null);
    track("sign_in_started", { method: "telegram" });
    setView("telegram");
    setTgState("waiting");
  }

  function telegramAgain() {
    setView("choose");
    void prepareTelegram();
  }

  // ── Google ────────────────────────────────────────────────────────────────
  const [googleBusy, setGoogleBusy] = useState(false);

  async function signInWithGoogle() {
    const supa = getSupabaseBrowser();
    if (!supa) return setError(t.unconfigured);
    setError(null);
    setGoogleBusy(true);
    track("sign_in_started", { method: "google" });
    rememberNext(next);
    const { error: oauthError } = await supa.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/${lang}/account/callback` },
    });
    // On success the browser is already on its way to Google.
    if (oauthError) {
      setGoogleBusy(false);
      setError(t.err_oauth);
    }
  }

  // ── Email ─────────────────────────────────────────────────────────────────
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [resent, setResent] = useState(false);

  useEffect(() => {
    if (view !== "code" || resendAt <= Date.now()) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [view, resendAt]);

  async function sendLetter(address: string): Promise<boolean> {
    const supa = getSupabaseBrowser();
    if (!supa) {
      setError(t.unconfigured);
      return false;
    }
    rememberNext(next); // for the link in the letter
    const { error: sendError } = await supa.auth.signInWithOtp({
      email: address,
      // Also picks the letter's language (lib/auth/email-redirect.ts).
      options: { emailRedirectTo: emailRedirectFor(window.location.origin, lang), shouldCreateUser: true },
    });
    if (sendError) {
      setError(sendError.status === 429 ? t.err_rate : t.err_send);
      return false;
    }
    setResendAt(Date.now() + RESEND_AFTER_MS);
    setNow(Date.now());
    return true;
  }

  async function onSendCode(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const address = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return setError(t.err_email_format);
    setBusy(true);
    track("sign_in_started", { method: "email" });
    try {
      if (await sendLetter(address)) {
        setSentTo(address);
        setCode("");
        setResent(false);
        setView("code");
      }
    } catch {
      setError(t.err_send);
    } finally {
      setBusy(false);
    }
  }

  async function onResend() {
    if (!sentTo || busy) return;
    setError(null);
    setResent(false);
    setBusy(true);
    try {
      if (await sendLetter(sentTo)) setResent(true);
    } catch {
      setError(t.err_send);
    } finally {
      setBusy(false);
    }
  }

  async function onVerify(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const token = code.replace(/\D/g, "");
    if (!sentTo || token.length < 6) return setError(t.err_code);
    const supa = getSupabaseBrowser();
    if (!supa) return setError(t.unconfigured);
    setBusy(true);
    try {
      const { error: verifyError } = await supa.auth.verifyOtp({ email: sentTo, token, type: "email" });
      if (verifyError) {
        setError(verifyError.status === 429 ? t.err_rate : t.err_code);
        setBusy(false);
        return;
      }
      track("sign_in_completed", { method: "email" });
      window.location.assign(next);
    } catch {
      setError(t.err_code);
      setBusy(false);
    }
  }

  // ── What to show ──────────────────────────────────────────────────────────
  const showTelegram = methods.telegram && tgState !== "unavailable";
  const showGoogle = methods.google && !embedded;
  const hasChoice = showTelegram || showGoogle;
  // With nothing to choose from, the email form is the page.
  const screen: View = view === "choose" && !hasChoice ? "email" : view;

  function back() {
    setError(null);
    setView("choose");
    // Leaving the wait: the same link stays on the button while it has time
    // left (a confirmation already given in the bot still counts then).
    if (tgState === "waiting" && tg && tg.expiresAt - Date.now() > REFRESH_BEFORE_MS) setTgState("ready");
    else if (tgState === "waiting" || tgState === "expired" || tgState === "failed") void prepareTelegram();
  }

  if (!configured) {
    return (
      <section className="pt-36 pb-24 bg-[#FDFBF7] min-h-[60vh]">
        <div className="max-w-md mx-auto px-6 text-center">
          <p className="text-[#7A6A58] italic">{t.unconfigured}</p>
        </div>
      </section>
    );
  }

  const errorLine = error && <p role="alert" className="field-error">{error}</p>;
  const backLink = hasChoice && (
    <button type="button" onClick={back}
            className="mx-auto flex min-h-11 items-center gap-1.5 text-sm text-[#7A6A58] transition-colors hover:text-[#9A6E28]">
      <ArrowLeft size={15} aria-hidden /> {t.other_ways}
    </button>
  );
  const webviewNote = methods.google && embedded && (
    <p className="field-hint text-center">{t.google_webview_note}</p>
  );

  let body: ReactNode;
  if (screen === "telegram") {
    body = (
      <TelegramWait t={t} state={tgState} deeplink={tg?.deeplink ?? null} onRetry={telegramAgain} onBack={back} />
    );
  } else if (screen === "code" && sentTo) {
    const wait = Math.ceil((resendAt - now) / 1000);
    body = (
      <>
        <FormSuccess as="h2" icon={<Mail size={24} strokeWidth={1.75} />} title={t.code_title}>
          <p>
            {t.code_sent_to}
            {/* Адреса — окремим рядком, щоб не рвалась посеред слова. Задовга переноситься
                спершу після «@», і лише якщо й так не влазить — будь-де. */}
            <strong className="block font-medium text-[#1C1512] wrap-anywhere">
              {sentTo.slice(0, sentTo.lastIndexOf("@") + 1)}
              <wbr />
              {sentTo.slice(sentTo.lastIndexOf("@") + 1)}
            </strong>
          </p>
          <p className="mt-3 text-xs text-[#7A6A58] leading-relaxed">{t.code_hint}</p>
        </FormSuccess>
        <form onSubmit={onVerify} className="space-y-4" noValidate>
          <div>
            <label htmlFor="sign-in-code" className="field-label">{t.code_label}</label>
            <div className="relative">
              <KeyRound aria-hidden size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#C4A97A]" />
              <input
                id="sign-in-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={10}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                placeholder="12345678"
                className="input-luxury pl-10 tracking-[0.3em]"
              />
            </div>
          </div>
          {errorLine}
          <button type="submit" disabled={busy} className="btn-primary w-full justify-center px-5 disabled:opacity-60">
            {busy ? <><Loader2 size={16} className="animate-spin shrink-0" aria-hidden /> {t.code_checking}</> : t.code_submit}
          </button>
          <div className="flex flex-col items-center gap-1 pt-1 text-sm">
            {wait > 0 ? (
              <p className="min-h-11 flex items-center text-[#7A6A58]" aria-live="polite">{t.code_resend_in(wait)}</p>
            ) : (
              <button type="button" onClick={onResend} disabled={busy}
                      className="min-h-11 text-[#9A6E28] underline-offset-4 hover:underline disabled:opacity-60">
                {t.code_resend}
              </button>
            )}
            {resent && <p className="field-hint mt-0" aria-live="polite">{t.code_resent}</p>}
            <button type="button" onClick={() => { setError(null); setView("email"); }}
                    className="min-h-11 text-[#7A6A58] underline-offset-4 hover:underline">
              {t.code_other_email}
            </button>
          </div>
        </form>
      </>
    );
  } else if (screen === "email" || screen === "code") {
    body = (
      <form onSubmit={onSendCode} className="space-y-4" noValidate>
        <div>
          <label htmlFor="sign-in-email" className="field-label">{t.email_label}</label>
          <div className="relative">
            <Mail aria-hidden size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#C4A97A]" />
            <input
              id="sign-in-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t.email_ph}
              className="input-luxury pl-10"
            />
          </div>
        </div>
        {errorLine}
        <button type="submit" disabled={busy} className="btn-primary w-full justify-center px-5 disabled:opacity-60">
          {busy ? <><Loader2 size={16} className="animate-spin shrink-0" aria-hidden /> {t.email_sending}</> : t.email_submit}
        </button>
        {webviewNote}
        {backLink}
      </form>
    );
  } else {
    body = (
      <div className="space-y-3">
        {errorLine}
        {showTelegram && (
          <div>
            {tgState === "ready" && tg ? (
              <a href={tg.deeplink} target="_blank" rel="noopener noreferrer" onClick={onTelegramTap}
                 className="btn-primary w-full justify-center px-5">
                <Send size={17} aria-hidden className="shrink-0" /> {t.tg_button}
              </a>
            ) : (
              <button type="button" disabled className="btn-primary w-full justify-center px-5 opacity-70">
                <Loader2 size={16} className="animate-spin shrink-0" aria-hidden /> {t.tg_preparing}
              </button>
            )}
            <p className="field-hint text-center">{t.tg_hint}</p>
          </div>
        )}
        {showGoogle && (
          <button type="button" onClick={signInWithGoogle} disabled={googleBusy}
                  className="btn-outline w-full justify-center px-5 disabled:opacity-60">
            {googleBusy ? <Loader2 size={16} className="animate-spin shrink-0" aria-hidden /> : <GoogleMark />}
            {googleBusy ? t.google_redirecting : t.google_button}
          </button>
        )}
        <button type="button" onClick={() => { setError(null); setView("email"); }}
                className="btn-outline w-full justify-center px-5">
          <Mail size={17} aria-hidden className="shrink-0" /> {t.email_button}
        </button>
        {webviewNote}
      </div>
    );
  }

  return (
    <>
      <section className="pt-36 pb-12 bg-[#FDFBF7] relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_50%_0%,rgba(196,169,122,0.1),transparent)]" />
        <div className="relative max-w-2xl mx-auto px-6 text-center">
          <AnimatedSection>
            <span className="tag mb-6 inline-block">{t.tag}</span>
            <h1 className="text-[clamp(2.25rem,4.5vw,3.5rem)] text-[#1C1512] mb-4 leading-[1.06]"
                style={{ fontFamily: "var(--font-cormorant)", fontWeight: 400 }}>
              {t.title}
            </h1>
            <p className="text-[#7A6A58] leading-relaxed">{t.sub}</p>
          </AnimatedSection>
        </div>
      </section>

      <GoldDivider />

      <section className="section-padding bg-[#FDFBF7]">
        <div className="max-w-md mx-auto px-6">
          <AnimatedSection>
            <div className={CARD}>
              {body}
              <p className="text-[11px] text-[#9A8A78] italic leading-snug text-center pt-5">
                🔒 {t.privacy}
              </p>
            </div>
          </AnimatedSection>
        </div>
      </section>
    </>
  );
}

function TelegramWait({
  t,
  state,
  deeplink,
  onRetry,
  onBack,
}: {
  t: SignInTexts;
  state: TgState;
  deeplink: string | null;
  onRetry: () => void;
  onBack: () => void;
}) {
  if (state === "expired" || state === "failed") {
    return (
      <div className="space-y-4 text-center">
        <p role="alert" className="text-[15px] leading-relaxed text-[#5C4530]">
          {state === "expired" ? t.tg_expired : t.tg_failed}
        </p>
        <button type="button" onClick={onRetry} className="btn-primary w-full justify-center px-5">
          <Send size={17} aria-hidden className="shrink-0" /> {t.tg_retry}
        </button>
        <button type="button" onClick={onBack}
                className="mx-auto flex min-h-11 items-center gap-1.5 text-sm text-[#7A6A58] transition-colors hover:text-[#9A6E28]">
          <ArrowLeft size={15} aria-hidden /> {t.other_ways}
        </button>
      </div>
    );
  }
  const signing = state === "signing";
  return (
    <FormSuccess
      as="h2"
      icon={<Send size={23} strokeWidth={1.75} />}
      title={t.tg_wait_title}
      actions={
        <>
          {deeplink && !signing && (
            <a href={deeplink} target="_blank" rel="noopener noreferrer" className="btn-outline w-full justify-center px-5">
              <Send size={16} aria-hidden className="shrink-0" /> {t.tg_open_again}
            </a>
          )}
          {!signing && (
            <button type="button" onClick={onBack}
                    className="flex min-h-11 items-center gap-1.5 text-sm text-[#7A6A58] transition-colors hover:text-[#9A6E28]">
              <ArrowLeft size={15} aria-hidden /> {t.other_ways}
            </button>
          )}
        </>
      }
    >
      <ol className="mx-auto mt-1 max-w-xs list-decimal space-y-1.5 pl-5 text-left text-[14px]">
        {t.tg_wait_steps.map((step) => <li key={step}>{step}</li>)}
      </ol>
      <p className="mt-5 inline-flex items-center gap-2 text-sm text-[#7A6A58]" aria-live="polite">
        <Loader2 size={15} className="animate-spin" aria-hidden /> {signing ? t.signing_in : t.tg_waiting}
      </p>
    </FormSuccess>
  );
}
