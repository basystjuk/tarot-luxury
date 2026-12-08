"use client";

/**
 * The way into the cabinet, in the header bar and in the phone menu. It looks
 * different once the visitor is signed in: an outlined person before, a gold
 * circle with the first letter of their name after.
 */

import Link from "next/link";
import { UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/hooks/useLanguage";
import { useProfile } from "@/hooks/useProfile";
import { useSignedIn } from "@/hooks/useSignedIn";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { shownEmail } from "@/lib/auth/telegram-login-shared";

/**
 * First letter of the name the person gave, or of their email, or of their
 * Telegram name (an account made with Telegram has no real email).
 */
function Initial() {
  const { profile } = useProfile();
  const name = (profile?.display_name || profile?.full_name || shownEmail(profile?.email) || profile?.telegram_username || "").trim();
  const first = Array.from(name)[0]?.toUpperCase();
  return first ? (
    <span aria-hidden className="text-[1.3rem] leading-none font-semibold" style={{ fontFamily: "var(--font-cormorant)" }}>{first}</span>
  ) : (
    <UserRound aria-hidden size={19} />
  );
}

/** Round button in the header bar, beside the menu on phones. */
export function AccountButton({ className }: { className?: string }) {
  const { t, language } = useLanguage();
  const signedIn = useSignedIn();
  if (!isSupabaseConfigured()) return null;
  const label = signedIn ? t("header.account.mine") : t("header.account.signIn");
  return (
    <Link
      href={`/${language}/account`}
      aria-label={label}
      title={label}
      data-signed-in={signedIn ? "" : undefined}
      className={cn(
        "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-[color,border-color,box-shadow,filter] duration-200",
        signedIn
          ? "bg-[linear-gradient(135deg,#E8C98A,#D4A853_55%,#B8883A)] text-[#1C1512] shadow-[0_2px_10px_rgba(184,136,58,0.35)] ring-2 ring-[#FDFBF7] hover:brightness-105"
          : "border border-[#C4A97A]/70 text-[#5C4530] hover:border-[#B8883A] hover:text-[#B8883A]",
        className,
      )}
    >
      {signedIn ? <Initial /> : <UserRound aria-hidden size={19} />}
    </Link>
  );
}

/** Full-width line in the phone menu (dark background). */
export function AccountMenuLink({ onNavigate }: { onNavigate: () => void }) {
  const { t, language } = useLanguage();
  const signedIn = useSignedIn();
  if (!isSupabaseConfigured()) return null;
  return (
    <Link
      href={`/${language}/account`}
      onClick={onNavigate}
      className="flex min-h-12 w-full items-center justify-center gap-3 rounded-full border border-white/25 px-6 text-white/85 transition-colors hover:border-[#D4A853] hover:text-[#D4A853]"
    >
      {signedIn ? (
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[linear-gradient(135deg,#E8C98A,#D4A853_55%,#B8883A)] text-[#1C1512]">
          <Initial />
        </span>
      ) : (
        <UserRound aria-hidden size={18} />
      )}
      <span className="text-sm tracking-wide">{signedIn ? t("header.account.mine") : t("header.account.signIn")}</span>
    </Link>
  );
}
