"use client";

/**
 * Deleting the profile (owner, 2026-12-05): «кнопка видалення профілю з
 * описом, де зберігаються дані і що буде після видалення; окремо запитання
 * відписатись від усіх сповіщень у Telegram і від каналу».
 *
 * The card says what is kept and where. The window then goes step by step:
 * what happens → (Telegram linked) keep the bot's messages or not → leave
 * Ellen's channel or not → confirm, with "also clear this browser" → result.
 * The server side is /api/account/delete.
 */

import { useState } from "react";
import { ExternalLink, Loader2, Trash2 } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { SOCIAL_LINKS } from "@/components/ui/SocialIcons";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { invalidateProfileCache } from "@/hooks/useProfile";
import { cn } from "@/lib/utils";
import { CabinetCard } from "./_ui";
import type { CabinetTexts } from "./_texts";

type Step = "intro" | "telegram" | "channel" | "confirm" | "working" | "done";
type ChannelOutcome = "removed" | "not_member" | "manual" | "skipped";

/** What the site keeps in this browser (never the admin's own keys). */
const DEVICE_PREFIXES = ["ellen-soul:", "tarot-luxury:"];

function clearDeviceData() {
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && DEVICE_PREFIXES.some((p) => key.startsWith(p))) keys.push(key);
    }
    keys.forEach((key) => window.localStorage.removeItem(key));
  } catch { /* private mode: nothing kept anyway */ }
}

export function DeleteAccount({ t, lang, linked }: { t: CabinetTexts; lang: string; linked: boolean }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("intro");
  const [tgChoice, setTgChoice] = useState<"unsubscribe" | "keep" | null>(null);
  const [channelChoice, setChannelChoice] = useState<"leave" | "stay" | null>(null);
  const [clearDevice, setClearDevice] = useState(true);
  const [error, setError] = useState(false);
  const [result, setResult] = useState<{ deleted: "account" | "personal"; channel: ChannelOutcome } | null>(null);

  const keep = linked && tgChoice === "keep";

  function start() {
    setStep("intro");
    setTgChoice(null);
    setChannelChoice(null);
    setClearDevice(true);
    setError(false);
    setResult(null);
    setOpen(true);
  }

  function finish() {
    // A full load on purpose, not router.push: it drops everything this tab
    // still holds for the deleted account (the card journal, the profile).
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (result?.deleted === "account") window.location.assign(`/${lang}`);
    else if (result) window.location.reload();
    else setOpen(false);
  }

  async function run() {
    setStep("working");
    setError(false);
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keepTelegram: keep, leaveChannel: channelChoice === "leave" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.deleted) throw new Error(String(res.status));
      if (clearDevice) clearDeviceData();
      invalidateProfileCache();
      if (data.deleted === "account") {
        // The server cleared the cookies; drop the copy this page holds too.
        try { await getSupabaseBrowser()?.auth.signOut({ scope: "local" }); } catch { /* */ }
      }
      setResult({ deleted: data.deleted, channel: data.channel ?? "skipped" });
      setStep("done");
    } catch {
      setError(true);
      setStep("confirm");
    }
  }

  const title =
    step === "intro" ? t.del_step1_title
    : step === "telegram" ? t.del_tg_title
    : step === "channel" ? t.del_ch_title
    : step === "done" ? (result?.deleted === "personal" ? t.del_done_keep : t.del_done_full)
    : t.del_confirm_title;

  return (
    <>
      <CabinetCard title={t.del_title} icon={<Trash2 size={16} />}>
        <div className="-mt-1 space-y-2 text-sm leading-relaxed text-[#5C4530]">
          <p>{t.del_where}</p>
          <p className="text-[#7A6A58]">{t.del_device}</p>
        </div>
        <button type="button" onClick={start}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#A8432F]/45 px-5 text-sm text-[#A8432F] transition-colors hover:bg-[#A8432F]/8">
          <Trash2 aria-hidden size={15} /> {t.del_button}
        </button>
      </CabinetCard>

      <Modal open={open} onClose={() => { if (step !== "working") finish(); }} title={title}
             subtitle={step === "intro" ? t.del_step1_sub : undefined}>
        {step === "intro" && (
          <div className="space-y-5">
            <ul className="space-y-3 text-sm leading-relaxed text-[#5C4530]">
              {t.del_step1_points.map((line) => (
                <li key={line} className="flex gap-2.5"><span aria-hidden className="text-[#B8883A]">•</span><span>{line}</span></li>
              ))}
            </ul>
            <Actions>
              <SecondaryButton onClick={() => setOpen(false)}>{t.del_cancel}</SecondaryButton>
              <PrimaryButton onClick={() => setStep(linked ? "telegram" : "channel")}>{t.del_next}</PrimaryButton>
            </Actions>
          </div>
        )}

        {step === "telegram" && (
          <div className="space-y-4">
            <p className="text-[15px] text-[#1C1512]">{t.del_tg_question}</p>
            <div role="radiogroup" aria-label={t.del_tg_question} className="space-y-2.5">
              <Choice name="del-tg" checked={tgChoice === "unsubscribe"} onChange={() => setTgChoice("unsubscribe")}
                      title={t.del_tg_yes} desc={t.del_tg_yes_desc} />
              <Choice name="del-tg" checked={tgChoice === "keep"} onChange={() => setTgChoice("keep")}
                      title={t.del_tg_no} desc={t.del_tg_no_desc} />
            </div>
            <Actions>
              <SecondaryButton onClick={() => setStep("intro")}>{t.del_back}</SecondaryButton>
              <PrimaryButton disabled={!tgChoice} onClick={() => setStep("channel")}>{t.del_next}</PrimaryButton>
            </Actions>
          </div>
        )}

        {step === "channel" && (
          <div className="space-y-4">
            <p className="text-[15px] text-[#1C1512]">{t.del_ch_question}</p>
            <div role="radiogroup" aria-label={t.del_ch_question} className="space-y-2.5">
              <Choice name="del-ch" checked={channelChoice === "leave"} onChange={() => setChannelChoice("leave")}
                      title={t.del_ch_yes} desc={linked ? undefined : t.del_ch_manual_note} />
              <Choice name="del-ch" checked={channelChoice === "stay"} onChange={() => setChannelChoice("stay")}
                      title={t.del_ch_no} />
            </div>
            <Actions>
              <SecondaryButton onClick={() => setStep(linked ? "telegram" : "intro")}>{t.del_back}</SecondaryButton>
              <PrimaryButton disabled={!channelChoice} onClick={() => setStep("confirm")}>{t.del_next}</PrimaryButton>
            </Actions>
          </div>
        )}

        {(step === "confirm" || step === "working") && (
          <div className="space-y-4">
            <ul className="space-y-2 text-sm leading-relaxed text-[#5C4530]">
              <li className="flex gap-2.5"><span aria-hidden className="text-[#B8883A]">•</span><span>{keep ? t.del_confirm_keep : t.del_confirm_full}</span></li>
              {channelChoice === "leave" && (
                <li className="flex gap-2.5"><span aria-hidden className="text-[#B8883A]">•</span><span>{t.del_confirm_channel}</span></li>
              )}
            </ul>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#C4A97A]/25 p-3.5 text-sm text-[#5C4530]">
              <input type="checkbox" checked={clearDevice} onChange={(e) => setClearDevice(e.target.checked)}
                     className="mt-0.5 h-5 w-5 shrink-0 accent-[#B8883A]" />
              {t.del_clear_device}
            </label>
            {error && <p className="text-sm text-[#A8432F]" role="alert">{t.del_error}</p>}
            <Actions>
              <SecondaryButton disabled={step === "working"} onClick={() => setStep("channel")}>{t.del_back}</SecondaryButton>
              <button type="button" onClick={run} disabled={step === "working"}
                      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#A8432F] px-6 text-sm font-medium text-white transition-colors hover:bg-[#8F3726] disabled:opacity-60">
                {step === "working" ? <><Loader2 aria-hidden size={16} className="animate-spin" /> {t.del_working}</>
                  : keep ? t.del_do_keep : t.del_do_full}
              </button>
            </Actions>
          </div>
        )}

        {step === "done" && result && (
          <div className="space-y-4 text-sm leading-relaxed text-[#5C4530]" aria-live="polite">
            {result.deleted === "personal" && <p>{t.del_done_keep_text}</p>}
            {result.channel === "removed" && <p>{t.del_ch_removed}</p>}
            {result.channel === "not_member" && <p>{t.del_ch_not_member}</p>}
            {result.channel === "manual" && (
              <div className="space-y-2">
                <p>{t.del_ch_manual}</p>
                <a href={SOCIAL_LINKS.telegram} target="_blank" rel="noopener noreferrer"
                   className="inline-flex min-h-11 items-center gap-1.5 text-[#9A6E28] hover:text-[#1C1512]">
                  <ExternalLink aria-hidden size={14} /> {t.del_open_channel}
                </a>
              </div>
            )}
            <Actions>
              <PrimaryButton onClick={finish}>{result.deleted === "account" ? t.del_home : t.del_close}</PrimaryButton>
            </Actions>
          </div>
        )}
      </Modal>
    </>
  );
}

function Actions({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">{children}</div>;
}

function PrimaryButton({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="btn-primary disabled:opacity-50">
      {children}
    </button>
  );
}

function SecondaryButton({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
            className="inline-flex min-h-12 items-center justify-center rounded-full border border-[#C4A97A]/50 px-6 text-sm text-[#5C4530] transition-colors hover:border-[#B8883A] hover:text-[#1C1512] disabled:opacity-50">
      {children}
    </button>
  );
}

function Choice({ name, checked, onChange, title, desc }: {
  name: string;
  checked: boolean;
  onChange: () => void;
  title: string;
  desc?: string;
}) {
  return (
    <label className={cn(
      "flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors",
      checked ? "border-[#B8883A] bg-[#D4A853]/10" : "border-[#C4A97A]/30 hover:border-[#C4A97A]/60",
    )}>
      <input type="radio" name={name} checked={checked} onChange={onChange} className="mt-0.5 h-5 w-5 shrink-0 accent-[#B8883A]" />
      <span className="min-w-0">
        <span className="block text-[15px] text-[#1C1512]">{title}</span>
        {desc && <span className="mt-0.5 block text-sm leading-relaxed text-[#7A6A58]">{desc}</span>}
      </span>
    </label>
  );
}
