"use client";

/**
 * The account page (round R1, owner's messages of 2026-12-05). Phones first:
 * it is where most visitors come from.
 *
 * Top to bottom: the heading, with the person's Sun sign drawn behind the
 * page; a notice when the admin blocked the account; the "Today" widget (as
 * on the home page); the profile; an email to sign in with (an account made
 * with Telegram only); Telegram; notifications; deleting the profile;
 * signing out. Every field and every notification has a pop-up
 * that says what it is for (InfoTip).
 */

import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, ShieldAlert } from "lucide-react";
import { useLanguage } from "@/hooks/useLanguage";
import type { Profile } from "@/hooks/useProfile";
import type { ToolId } from "@/lib/tools-config";
import { firstNameOf, sunSignOf } from "@/lib/account/profile-fields";
import { isTelegramLoginEmail } from "@/lib/auth/telegram-login-shared";
import { InfoTip } from "@/components/ui/InfoTip";
import { ZodiacSign } from "@/components/ui/ZodiacSign";
import { cn } from "@/lib/utils";
import { TodayWidget } from "../_today-widget";
import { MigrationModal } from "./_migration-modal";
import { ProfileForm } from "./_profile-form";
import { TelegramCard } from "./_telegram-card";
import { AddEmailCard } from "./_add-email";
import { NotificationsCard } from "./_notifications";
import { DeleteAccount } from "./_delete-account";
import { CARD } from "./_ui";
import { CABINET_TEXTS, langOf } from "./_texts";

interface Props {
  initialProfile: Profile | null;
  email: string;
  lang: string;
  /** Studio tools that are on, in the admin's order. */
  enabledTools: ToolId[];
}

export function CabinetClient({ initialProfile, email, lang: langProp, enabledTools }: Props) {
  const { language } = useLanguage();
  const router = useRouter();
  const lang = langOf(language);
  const t = CABINET_TEXTS[lang];

  const [profile, setProfile] = useState<Profile | null>(initialProfile);
  const [chatId, setChatId] = useState<number | null>(initialProfile?.telegram_chat_id ?? null);
  const [tgUsername, setTgUsername] = useState<string | null>(initialProfile?.telegram_username ?? null);
  const onLinked = useCallback((id: number, username: string | null) => {
    setChatId(id);
    setTgUsername(username);
  }, []);

  const blocked = Boolean(profile?.blocked_at);
  const name = firstNameOf(profile);
  const sign = sunSignOf(profile);

  return (
    <>
      {/* One-time offer to bring what this browser kept before the account existed */}
      <MigrationModal language={language} onImported={() => router.refresh()} />

      {/* No overflow clip on this block: the iPhone shook the fixed sign and the sticky
          «Save» bar inside it while the page scrolled, and the fixed header outside it stood
          still (owner's videos, 2026-12-11; W42). The body already stops sideways scrolling. */}
      <div className="relative isolate bg-[#FDFBF7]">
        {/* The Sun sign behind the page; it stays in view while the cards scroll by. Fixed,
            not sticky (PR #58). The footer comes right after this block and slides over it. */}
        {sign != null && (
          <div aria-hidden data-no-snow className="pointer-events-none absolute inset-0 -z-10 select-none">
            <div className="fixed inset-x-0 top-24 flex justify-center pt-8">
              <div className="relative flex h-[19rem] w-[19rem] items-center justify-center rounded-full border border-[#C4A97A]/20 sm:h-[27rem] sm:w-[27rem]">
                <div className="absolute inset-5 rounded-full border border-dashed border-[#C4A97A]/15" />
                <ZodiacSign sign={sign} strokeWidth={1} className="h-[10.5rem] w-[10.5rem] text-[#B8883A] opacity-[0.09] sm:h-[15rem] sm:w-[15rem]" />
              </div>
            </div>
          </div>
        )}

        {/* ── Heading ── */}
        <section className="relative pt-36 pb-10">
          <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_60%_40%_at_50%_0%,rgba(196,169,122,0.12),transparent)]" />
          <div className="mx-auto max-w-2xl px-6 text-center">
            <span className="tag mb-5 inline-block">{t.tag}</span>
            <h1 className="font-[family-name:var(--font-cormorant)] text-[clamp(2.25rem,4.5vw,3.5rem)] font-normal leading-[1.06] text-[#1C1512]">
              {t.title}
            </h1>
            {(name || sign != null) && (
              <p className="mt-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
                {name && <span className="font-[family-name:var(--font-cormorant)] text-[1.75rem] leading-tight text-[#1C1512] break-words">{name}</span>}
                {name && sign != null && <span aria-hidden className="text-[#C4A97A]">·</span>}
                {sign != null && (
                  <span className="inline-flex items-center gap-1.5 text-base text-[#5C4530]">
                    <ZodiacSign sign={sign} strokeWidth={1.75} className="h-[1.125rem] w-[1.125rem] shrink-0 text-[#B8883A]" />
                    {t.signs[sign]}
                    <InfoTip label={t.sign_tip_label}>{t.sign_tip}</InfoTip>
                  </span>
                )}
              </p>
            )}
            {sign == null && <p className="mt-2 text-sm text-[#9A6E28]">{t.no_sign}</p>}
            <p className="mx-auto mt-4 max-w-md leading-relaxed text-[#7A6A58]">{t.sub}</p>
          </div>
        </section>

        <section className="relative pb-24 sm:pb-28">
          <div className="mx-auto max-w-2xl space-y-6 px-4 sm:px-6">
            {/* ── Blocked by the admin ── */}
            {blocked && (
              <div role="alert" className={cn(CARD, "border-[#A8432F]/35! bg-[#FBF1EE]/90!")}>
                <div className="flex items-start gap-3">
                  <ShieldAlert aria-hidden size={20} className="mt-0.5 shrink-0 text-[#A8432F]" />
                  <div className="min-w-0 text-sm leading-relaxed text-[#5C4530]">
                    <p className="text-base font-medium text-[#A8432F]">{t.blocked_title}</p>
                    {profile?.blocked_reason && (
                      <p className="mt-1.5"><span className="text-[#7A6A58]">{t.blocked_reason}:</span> {profile.blocked_reason}</p>
                    )}
                    <p className="mt-2">{t.blocked_text}</p>
                    <Link href={`/${lang}/contacts`} className="mt-1 inline-flex min-h-11 items-center text-[#9A6E28] underline underline-offset-2 hover:text-[#1C1512]">
                      {t.blocked_contact}
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {/* ── Today, as on the home page ── */}
            <TodayWidget enabled={enabledTools} embedded />

            <ProfileForm t={t} email={email} profile={profile} language={language} blocked={blocked}
                         onSaved={setProfile} />

            {/* An account made with Telegram: an address to sign in with, and one
                account where the person had two (C24, C25). */}
            {isTelegramLoginEmail(email) && <AddEmailCard t={t} lang={lang} blocked={blocked} />}

            <TelegramCard t={t} chatId={chatId} username={tgUsername}
                          initialSubscribed={profile?.subscribed_to_channel ?? false}
                          blocked={blocked} onLinked={onLinked} />

            <NotificationsCard t={t} lang={lang} enabledTools={enabledTools} linked={chatId != null}
                               blocked={blocked} initialTz={profile?.tz ?? null} />

            <DeleteAccount t={t} lang={langProp} linked={chatId != null} />

            {/* Its own form: a form inside the profile form is not valid HTML. */}
            <form action="/api/account/sign-out" method="POST" className="flex justify-center pt-2">
              <input type="hidden" name="lang" value={langProp} />
              <button type="submit" className="inline-flex min-h-11 items-center gap-2 px-3 text-sm text-[#7A6A58] hover:text-[#9A6E28]">
                <LogOut aria-hidden size={15} /> {t.sign_out}
              </button>
            </form>
          </div>
        </section>
      </div>
    </>
  );
}
