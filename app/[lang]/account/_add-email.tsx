"use client";

/**
 * «Пошта для входу» (C24, C25; owner 2026-12-09). Only in an account made by
 * signing in with Telegram: its address is a placeholder, so it can be
 * entered only through Telegram.
 *
 * The address gets a letter with a code, as on the sign-in page. The code
 * goes to app/api/account/add-email, which moves this account into the
 * account of that address (a new one, or the person's own from before) and
 * signs this browser in to it. Then the page reloads by itself: the cards
 * below still hold this account's data, and saving them would write over
 * the merged account.
 */

import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { KeyRound, Loader2, Mail } from "lucide-react";
import FormSuccess from "@/components/ui/FormSuccess";
import { CabinetCard, FieldLabel } from "./_ui";
import type { CabinetTexts, Lang } from "./_texts";

const RESEND_AFTER_MS = 60_000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Long enough to read the heading. */
const RELOAD_AFTER_MS = 3000;

type Answer = { ok: true; signedIn?: boolean } | { ok: false; error: string };

async function ask(body: Record<string, string>): Promise<Answer> {
  try {
    const res = await fetch("/api/account/add-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string; signedIn?: boolean };
    if (res.ok) return { ok: true, signedIn: data.signedIn };
    return { ok: false, error: data.error ?? "failed" };
  } catch {
    return { ok: false, error: "network" };
  }
}

export function AddEmailCard({ t, lang, blocked }: { t: CabinetTexts; lang: Lang; blocked: boolean }) {
  const a = t.add_email;
  const id = useId();
  const [step, setStep] = useState<"email" | "code" | "done">("email");
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; contact: boolean } | null>(null);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [resent, setResent] = useState(false);

  useEffect(() => {
    if (step !== "code" || resendAt <= Date.now()) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [step, resendAt]);

  // A full load: the cards hold the old account's data in their state.
  const openCabinet = () => window.location.reload();
  useEffect(() => {
    if (step !== "done") return;
    const timer = window.setTimeout(openCabinet, RELOAD_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [step]);

  function fail(errorCode: string) {
    // Signed out or blocked meanwhile: the page shows the sign-in or the notice.
    if (errorCode === "unauthenticated" || errorCode === "blocked") return openCabinet();
    const text =
      errorCode === "bad_email" ? a.err_email
      : errorCode === "bad_code" ? a.err_code
      : errorCode === "rate" ? a.err_rate
      : errorCode === "not_ready" || errorCode === "not_configured" ? a.err_not_ready
      : errorCode === "merge_failed" ? a.err_merge
      : a.err_send;
    setError({ text, contact: errorCode !== "bad_email" && errorCode !== "bad_code" && errorCode !== "rate" });
  }

  async function send(address: string): Promise<boolean> {
    const answer = await ask({ step: "send", email: address, lang });
    if (!answer.ok) {
      fail(answer.error);
      return false;
    }
    setResendAt(Date.now() + RESEND_AFTER_MS);
    setNow(Date.now());
    return true;
  }

  async function onSend(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const address = email.trim();
    if (!EMAIL.test(address)) return fail("bad_email");
    setBusy(true);
    if (await send(address)) {
      setSentTo(address);
      setCode("");
      setResent(false);
      setStep("code");
    }
    setBusy(false);
  }

  async function onResend() {
    if (busy) return;
    setError(null);
    setResent(false);
    setBusy(true);
    if (await send(sentTo)) setResent(true);
    setBusy(false);
  }

  async function onConfirm(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const token = code.replace(/\D/g, "");
    if (token.length < 6) return fail("bad_code");
    setBusy(true);
    const answer = await ask({ step: "verify", email: sentTo, code: token });
    setBusy(false);
    if (answer.ok) setStep("done");
    else fail(answer.error);
  }

  const errorLine = error && (
    <p role="alert" className="field-error">
      {error.text}
      {error.contact && (
        <>
          {" "}
          <Link href={`/${lang}/contacts`} className="underline underline-offset-2">{a.contact}</Link>
        </>
      )}
    </p>
  );

  let body: ReactNode;
  if (step === "done") {
    body = (
      <FormSuccess title={a.done_title}>
        <p>{a.done_text}</p>
        <p className="mt-3 flex items-center justify-center gap-2 text-xs text-[#7A6A58]" aria-live="polite">
          <Loader2 size={14} className="animate-spin shrink-0" aria-hidden /> {a.done_reloading}
        </p>
      </FormSuccess>
    );
  } else if (step === "code") {
    const wait = Math.ceil((resendAt - now) / 1000);
    body = (
      // Keys: each step gets inputs of its own, not the other step's reused.
      <form key="code" onSubmit={onConfirm} className="space-y-4" noValidate>
        <p className="text-sm leading-relaxed text-[#5C4530]">
          {a.sent_to}
          {/* The address on its own line: inside a sentence it broke mid-word (DESIGN_SYSTEM). */}
          <strong className="block font-medium text-[#1C1512] wrap-anywhere">
            {sentTo.slice(0, sentTo.lastIndexOf("@") + 1)}
            <wbr />
            {sentTo.slice(sentTo.lastIndexOf("@") + 1)}
          </strong>
        </p>
        <div>
          <FieldLabel htmlFor={`${id}-code`}>{a.code_label}</FieldLabel>
          <div className="relative">
            <KeyRound aria-hidden size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#C4A97A]" />
            <input
              id={`${id}-code`}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={10}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              placeholder="12345678"
              aria-describedby={`${id}-code-hint`}
              className="input-luxury pl-10 tracking-[0.3em]"
            />
          </div>
          <p id={`${id}-code-hint`} className="field-hint">{a.code_hint}</p>
        </div>
        {errorLine}
        <button type="submit" disabled={busy || blocked} className="btn-primary w-full justify-center px-5 disabled:opacity-60">
          {busy ? <><Loader2 size={16} className="animate-spin shrink-0" aria-hidden /> {a.confirming}</> : a.confirm}
        </button>
        <div className="flex flex-col items-center gap-1 pt-1 text-sm">
          {wait > 0 ? (
            <p className="min-h-11 flex items-center text-[#7A6A58]" aria-live="polite">{a.resend_in(wait)}</p>
          ) : (
            <button type="button" onClick={onResend} disabled={busy}
                    className="min-h-11 text-[#9A6E28] underline-offset-4 hover:underline disabled:opacity-60">
              {a.resend}
            </button>
          )}
          {resent && <p className="field-hint mt-0" aria-live="polite">{a.resent}</p>}
          <button type="button" onClick={() => { setError(null); setStep("email"); }}
                  className="min-h-11 text-[#7A6A58] underline-offset-4 hover:underline">
            {a.change}
          </button>
        </div>
      </form>
    );
  } else {
    body = (
      <form key="email" onSubmit={onSend} className="space-y-4" noValidate>
        <p className="text-sm leading-relaxed text-[#5C4530]">{a.text}</p>
        <div>
          <FieldLabel htmlFor={`${id}-email`}>{a.label}</FieldLabel>
          <div className="relative">
            <Mail aria-hidden size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#C4A97A]" />
            <input
              id={`${id}-email`}
              type="email"
              required
              autoComplete="email"
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              disabled={blocked}
              className="input-luxury pl-10"
            />
          </div>
        </div>
        {errorLine}
        <button type="submit" disabled={busy || blocked} className="btn-primary w-full justify-center px-5 disabled:opacity-60">
          {busy ? <><Loader2 size={16} className="animate-spin shrink-0" aria-hidden /> {a.sending}</> : a.send}
        </button>
      </form>
    );
  }

  return (
    <CabinetCard id="add-email" title={a.title} icon={<Mail size={17} />} tip={a.tip} tipLabel={t.tip_label(a.title)}>
      {body}
    </CabinetCard>
  );
}
