"use client";

/**
 * The Telegram card of the account page: linking the bot and Ellen's channel.
 *
 *   1. The bot: "Connect" opens t.me/<bot>?start=<token>; the bot writes the
 *      chat id into the profile, and this card asks every 3 s until it is
 *      there. Then a test message can be sent.
 *   2. The channel (t.me/ellen_soul_taro, not Ellen's personal profile): a
 *      link, and "Check", which asks Telegram whether the person is in it.
 *
 * What the bot sends is chosen in the notifications card (_notifications.tsx).
 */

import { useEffect, useState } from "react";
import { AlertCircle, Check, ExternalLink, Loader2, Send } from "lucide-react";
import { track } from "@/lib/analytics/posthog";
// The channel, not Ellen's personal profile: that one is for messages (contacts).
import { SOCIAL_LINKS } from "@/components/ui/SocialIcons";
import { InfoTip } from "@/components/ui/InfoTip";
import { cn } from "@/lib/utils";
import { CabinetCard } from "./_ui";
import type { CabinetTexts } from "./_texts";

export function TelegramCard({
  t,
  chatId,
  username,
  initialSubscribed,
  blocked,
  onLinked,
}: {
  t: CabinetTexts;
  chatId: number | null;
  username: string | null;
  initialSubscribed: boolean;
  blocked: boolean;
  onLinked: (chatId: number, username: string | null) => void;
}) {
  const [subscribed, setSubscribed] = useState<boolean | null>(initialSubscribed ? true : null);

  // ── Linking the bot ───────────────────────────────────────────────────────
  const [linking, setLinking] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  async function connect() {
    setLinking(true);
    try {
      const res = await fetch("/api/telegram/link", { method: "POST" });
      if (!res.ok) { setUnavailable(res.status === 503); return; }
      const data = (await res.json()) as { deeplink?: string };
      if (data.deeplink) {
        window.open(data.deeplink, "_blank", "noopener,noreferrer");
        setWaiting(true);
      }
    } catch {
      setUnavailable(true);
    } finally {
      setLinking(false);
    }
  }

  // Ask every 3 s until the bot has written the chat id back.
  useEffect(() => {
    if (!waiting || chatId) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch("/api/account/profile", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (data.profile?.telegram_chat_id) {
          onLinked(data.profile.telegram_chat_id, data.profile.telegram_username ?? null);
          setWaiting(false);
          track("telegram_linked"); // funnel: tool → account → bot → channel
        }
      } catch { /* try again in 3 s */ }
    }, 3000);
    return () => clearInterval(interval);
  }, [waiting, chatId, onLinked]);

  // ── Test message ──────────────────────────────────────────────────────────
  const [test, setTest] = useState<"idle" | "sending" | "sent" | "error">("idle");
  async function sendTest() {
    setTest("sending");
    try {
      const res = await fetch("/api/telegram/test-message", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      setTest(data.sent ? "sent" : "error");
    } catch {
      setTest("error");
    }
    setTimeout(() => setTest("idle"), 3000);
  }

  // ── The channel ───────────────────────────────────────────────────────────
  const [checking, setChecking] = useState(false);
  const [checkFailed, setCheckFailed] = useState(false);
  async function checkChannel() {
    setChecking(true);
    setCheckFailed(false);
    try {
      const res = await fetch("/api/telegram/verify-subscription", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (typeof data.subscribed === "boolean") {
        if (data.subscribed && subscribed !== true) track("channel_subscribed");
        setSubscribed(data.subscribed);
      } else {
        setCheckFailed(true);
      }
    } catch {
      setCheckFailed(true);
    } finally {
      setChecking(false);
    }
  }

  return (
    <CabinetCard title={t.tg_title} icon={<Send size={16} />} tip={t.tg_tip} tipLabel={t.tip_label(t.tg_title)}>
      {/* ── The bot ── */}
      {chatId ? (
        <div className="flex items-start gap-3 rounded-xl border border-[#3F6A35]/25 bg-[#3F6A35]/8 p-4">
          <Check aria-hidden size={18} className="mt-0.5 shrink-0 text-[#3F6A35]" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-[#3F6A35]">
              {t.tg_linked}{username ? <span className="font-normal text-[#5C4530]"> · @{username}</span> : null}
            </p>
            <button type="button" onClick={sendTest} disabled={test === "sending" || blocked}
                    className="-ml-1 mt-1 inline-flex min-h-11 items-center gap-2 px-1 text-sm text-[#9A6E28] hover:text-[#1C1512] disabled:opacity-50">
              {test === "sending" ? <Loader2 aria-hidden size={14} className="animate-spin" /> : <Send aria-hidden size={14} />}
              {test === "sent" ? t.test_sent : test === "sending" ? t.test_sending : test === "error" ? t.test_err : t.test_send}
            </button>
          </div>
        </div>
      ) : waiting ? (
        <div className="flex items-start gap-3 rounded-xl border border-[#D4A853]/35 bg-[#D4A853]/10 p-4" aria-live="polite">
          <Loader2 aria-hidden size={18} className="mt-0.5 shrink-0 animate-spin text-[#B8883A]" />
          <div>
            <p className="text-sm font-medium text-[#9A6E28]">{t.tg_waiting}</p>
            <p className="mt-1 text-sm text-[#5C4530]">{t.tg_waiting_hint}</p>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-[#C4A97A]/20 bg-[#C4A97A]/6 p-4">
          <p className="mb-3 text-sm text-[#5C4530]">{unavailable ? t.tg_unavailable : t.tg_not_linked}</p>
          <button type="button" onClick={connect} disabled={linking || blocked} className="btn-primary disabled:opacity-50">
            {linking ? <><Loader2 aria-hidden size={15} className="animate-spin" /> {t.tg_connecting}</>
                     : <><Send aria-hidden size={15} /> {t.tg_connect}</>}
          </button>
        </div>
      )}

      {/* ── Ellen's channel ── */}
      {/* data-no-snow: on a divider inside a card snow reads as a grey bar */}
      <div data-no-snow className="border-t border-[#C4A97A]/15 pt-4">
        <div className="mb-1 flex items-center gap-1.5">
          <p className="text-xs uppercase tracking-widest text-[#9A6E28]">{t.channel_title}</p>
          <InfoTip label={t.tip_label(t.channel_title)}>{t.channel_tip}</InfoTip>
        </div>
        <p className={cn("text-sm", subscribed === true ? "text-[#3F6A35]" : subscribed === false ? "text-[#9A6E28]" : "text-[#7A6A58]")}>
          {subscribed === true ? `✓ ${t.sub_yes}` : subscribed === false ? t.sub_no : t.sub_unknown}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-5">
          <a href={SOCIAL_LINKS.telegram} target="_blank" rel="noopener noreferrer"
             className="inline-flex min-h-11 items-center gap-1.5 text-sm text-[#9A6E28] hover:text-[#1C1512]">
            <ExternalLink aria-hidden size={14} /> {t.sub_open}
          </a>
          {chatId ? (
            <button type="button" onClick={checkChannel} disabled={checking || blocked}
                    className="inline-flex min-h-11 items-center gap-1.5 text-sm text-[#5C4530] hover:text-[#9A6E28] disabled:opacity-50">
              {checking ? <Loader2 aria-hidden size={14} className="animate-spin" /> : <Check aria-hidden size={14} />}
              {checking ? t.sub_checking : t.sub_check}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs text-[#7A6A58]">
              <AlertCircle aria-hidden size={13} /> {t.sub_link_first}
            </span>
          )}
        </div>
        {checkFailed && <p className="text-xs text-[#A8432F]" aria-live="polite">{t.sub_check_failed}</p>}
      </div>
    </CabinetCard>
  );
}
