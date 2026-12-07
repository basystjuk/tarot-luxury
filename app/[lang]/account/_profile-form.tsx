"use client";

/**
 * The profile card of the account page: who the person is and their birth
 * data, every field with a pop-up that says what it is for.
 *
 * Reuses the city search and time-zone lookup of the Moon Guide
 * (studio/moon-phase/_natal.ts), so a city picked here means the same thing
 * in every tool. On save it caches the natal Moon longitude (stamped with
 * EPHEMERIS_VERSION) and posts the patch to /api/account/profile.
 *
 * «Точний час не знаю» (owner, 2026-12-05): the time is then 12:00 and
 * birth_time_unknown is set, so the tools hide what needs the hour
 * (lib/account/profile-fields.ts).
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Loader2, Mail, MapPin, Send, Sparkles, UserRound } from "lucide-react";
import { searchCity, coordsToIana, computeNatalMoonLon, type GeoCandidate } from "@/app/[lang]/studio/moon-phase/_natal";
import { invalidateProfileCache, type Profile } from "@/hooks/useProfile";
import { EPHEMERIS_VERSION } from "@/lib/astro/version";
import { InfoTip } from "@/components/ui/InfoTip";
import { isTelegramLoginEmail } from "@/lib/auth/telegram-login-shared";
import { cn } from "@/lib/utils";
import { CabinetCard, FieldLabel } from "./_ui";
import type { CabinetTexts } from "./_texts";

const NOON = "12:00";

interface Values {
  displayName: string;
  fullName: string;
  birthDate: string;
  birthTime: string;
  timeUnknown: boolean;
  place: string;
}

function valuesOf(p: Profile | null): Values {
  return {
    displayName: p?.display_name ?? "",
    fullName: p?.full_name ?? "",
    birthDate: p?.birth_date ?? "",
    birthTime: p?.birth_time_unknown ? "" : (p?.birth_time?.slice(0, 5) ?? ""),
    timeUnknown: p?.birth_time_unknown === true,
    // A place counts only with its coordinates, as the form keeps it.
    place: p?.birth_lat != null && p?.birth_lon != null ? (p.birth_place ?? "") : "",
  };
}

export function ProfileForm({
  t,
  email,
  profile,
  language,
  blocked,
  onSaved,
}: {
  t: CabinetTexts;
  email: string;
  profile: Profile | null;
  language: string;
  blocked: boolean;
  onSaved: (next: Profile) => void;
}) {
  const [saved, setSaved] = useState<Values>(() => valuesOf(profile));
  const [displayName, setDisplayName] = useState(saved.displayName);
  const [fullName, setFullName] = useState(saved.fullName);
  const [birthDate, setBirthDate] = useState(saved.birthDate);
  const [birthTime, setBirthTime] = useState(saved.birthTime);
  const [timeUnknown, setTimeUnknown] = useState(saved.timeUnknown);
  const [placeQuery, setPlaceQuery] = useState(saved.place);
  const [picked, setPicked] = useState<GeoCandidate | null>(
    profile?.birth_lat != null && profile?.birth_lon != null
      ? { label: profile.birth_place ?? "", lat: profile.birth_lat, lon: profile.birth_lon, rawType: "saved" }
      : null,
  );
  // The zone of the picked city: the saved one while the saved city stays,
  // else looked up from the coordinates, once per city.
  const [lookedUp, setLookedUp] = useState<{ key: string; zone: string } | null>(null);
  const pickedKey = picked ? `${picked.lat},${picked.lon}` : "";
  const savedZone = picked?.rawType === "saved" ? (profile?.birth_tz ?? "") : "";
  const tz = !picked ? "" : savedZone || (lookedUp?.key === pickedKey ? lookedUp.zone : "");

  // ── City search ───────────────────────────────────────────────────────────
  const [suggestions, setSuggestions] = useState<GeoCandidate[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const placeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (picked && placeQuery === picked.label) return;
    if (placeQuery.trim().length < 2) return; // the input's onChange cleared the list
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    const id = setTimeout(async () => {
      setSearching(true);
      try {
        const list = await searchCity(placeQuery, language);
        if (!ac.signal.aborted) { setSuggestions(list); setOpen(list.length > 0); }
      } catch {
        if (!ac.signal.aborted) setSuggestions([]);
      } finally {
        if (!ac.signal.aborted) setSearching(false);
      }
    }, 350);
    return () => { clearTimeout(id); ac.abort(); };
  }, [placeQuery, language, picked]);

  useEffect(() => {
    if (!picked || savedZone) return;
    const key = `${picked.lat},${picked.lon}`;
    let cancelled = false;
    coordsToIana(picked.lat, picked.lon).then((zone) => { if (!cancelled) setLookedUp({ key, zone }); });
    return () => { cancelled = true; };
  }, [picked, savedZone]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (placeRef.current && !placeRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  // ── Save ──────────────────────────────────────────────────────────────────
  const current: Values = {
    displayName, fullName, birthDate,
    birthTime: timeUnknown ? "" : birthTime,
    timeUnknown,
    place: picked?.label ?? "",
  };
  const dirty = useMemo(
    () => JSON.stringify(current) !== JSON.stringify(saved),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [displayName, fullName, birthDate, birthTime, timeUnknown, picked, saved],
  );
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (blocked) { setError(t.save_blocked); return; }
    setSaving(true);
    setError(null);
    try {
      const time = timeUnknown ? NOON : birthTime;
      let natalMoonLon: number | null = null;
      if (birthDate && time && tz) {
        try { natalMoonLon = computeNatalMoonLon(birthDate, time, tz); } catch { natalMoonLon = null; }
      }
      const patch = {
        display_name: displayName || null,
        full_name: fullName || null,
        birth_date: birthDate || null,
        birth_time: time || null,
        birth_time_unknown: timeUnknown,
        birth_place: picked?.label ?? null,
        birth_lat: picked?.lat ?? null,
        birth_lon: picked?.lon ?? null,
        birth_tz: tz || null,
        natal_moon_lon: natalMoonLon,
        // Stamp the cache so a later formula change can spot and refresh it.
        natal_formula_version: natalMoonLon == null ? null : EPHEMERIS_VERSION,
      };
      const res = await fetch("/api/account/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        setError(res.status === 403 ? t.save_blocked : t.save_err);
        return;
      }
      const data = (await res.json()) as { profile?: Profile };
      invalidateProfileCache();
      // Before migration 0009 the answer has no birth_time_unknown: keep what was sent.
      const next = { ...(data.profile ?? profile ?? ({} as Profile)), birth_time_unknown: timeUnknown };
      onSaved(next);
      setSaved(current);
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2400);
    } catch {
      setError(t.save_err);
    } finally {
      setSaving(false);
    }
  }

  const tip = (what: string) => t.tip_label(what);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* ── About you ── */}
      <CabinetCard title={t.section_about} icon={<UserRound size={17} />}>
        {isTelegramLoginEmail(email) ? (
          // Signed up with Telegram: the account's address is a placeholder
          // that receives no mail (lib/auth/telegram-login-shared.ts).
          <div>
            <FieldLabel htmlFor="cab-email" tip={t.signin_tg_tip} tipLabel={tip(t.signin_tg)}>{t.signin_tg}</FieldLabel>
            <div className="relative">
              <Send aria-hidden size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#C4A97A]" />
              <input id="cab-email" type="text" readOnly
                     value={profile?.telegram_username ? `Telegram · @${profile.telegram_username}` : "Telegram"}
                     className="input-luxury pl-10 text-[#7A6A58] bg-[#F5F0E8]/60 cursor-default" />
            </div>
          </div>
        ) : (
          <div>
            <FieldLabel htmlFor="cab-email" tip={t.email_tip} tipLabel={tip(t.email)}>{t.email}</FieldLabel>
            <div className="relative">
              <Mail aria-hidden size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#C4A97A]" />
              <input id="cab-email" type="email" value={email} readOnly
                     className="input-luxury pl-10 text-[#7A6A58] bg-[#F5F0E8]/60 cursor-default" />
            </div>
          </div>
        )}

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="cab-display" tip={t.display_name_tip} tipLabel={tip(t.display_name)}>{t.display_name}</FieldLabel>
            <input id="cab-display" type="text" value={displayName} onChange={(e) => setDisplayName(e.target.value)}
                   placeholder={t.display_name_ph} className="input-luxury" maxLength={80} autoComplete="nickname" />
          </div>
          <div>
            <FieldLabel htmlFor="cab-full" tip={t.full_name_tip} tipLabel={tip(t.full_name)}>{t.full_name}</FieldLabel>
            <input id="cab-full" type="text" value={fullName} onChange={(e) => setFullName(e.target.value)}
                   placeholder={t.full_name_ph} className="input-luxury" maxLength={120} autoComplete="name" />
          </div>
        </div>
      </CabinetCard>

      {/* ── Birth data ── */}
      <CabinetCard title={t.section_birth} icon={<Sparkles size={17} />} tip={t.section_birth_tip} tipLabel={tip(t.section_birth)}>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="cab-date" tip={t.birth_date_tip} tipLabel={tip(t.birth_date)}>{t.birth_date}</FieldLabel>
            <input id="cab-date" type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)}
                   className="input-luxury min-h-[3.25rem]" min="1900-01-01" max={today} />
          </div>
          <div>
            <FieldLabel htmlFor="cab-time" tip={t.birth_time_tip} tipLabel={tip(t.birth_time)}>{t.birth_time}</FieldLabel>
            <input id="cab-time" type="time" value={timeUnknown ? NOON : birthTime}
                   onChange={(e) => setBirthTime(e.target.value)} disabled={timeUnknown}
                   aria-describedby={timeUnknown ? "cab-time-note" : undefined}
                   className="input-luxury min-h-[3.25rem] disabled:opacity-55 disabled:cursor-not-allowed" />
            {timeUnknown && (
              <p id="cab-time-note" className="field-hint">{t.time_unknown_note}</p>
            )}
            <div className="mt-2 flex items-center gap-1.5">
              <label className="-ml-1 inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-1 text-sm text-[#5C4530]">
                <input type="checkbox" checked={timeUnknown} onChange={(e) => setTimeUnknown(e.target.checked)}
                       className="h-5 w-5 shrink-0 cursor-pointer accent-[#B8883A]" />
                {t.time_unknown}
              </label>
              <InfoTip label={tip(t.time_unknown)}>
                <span className="mb-1.5 block font-medium text-[#E8C98A]">{t.time_unknown_tip_title}</span>
                <span className="block space-y-1.5">
                  {t.time_unknown_tip.map((line) => (
                    <span key={line} className="flex gap-2">
                      <span aria-hidden className="text-[#D4A853]">•</span>
                      <span>{line}</span>
                    </span>
                  ))}
                </span>
              </InfoTip>
            </div>
          </div>
        </div>

        <div ref={placeRef}>
          <FieldLabel htmlFor="cab-place" tip={t.birth_place_tip} tipLabel={tip(t.birth_place)}>{t.birth_place}</FieldLabel>
          <div className="relative">
            <MapPin aria-hidden size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#C4A97A]" />
            <input id="cab-place" type="text" value={placeQuery}
                   onChange={(e) => {
                     const q = e.target.value;
                     setPlaceQuery(q);
                     setPicked(null);
                     if (q.trim().length < 2) { setSuggestions([]); setOpen(false); }
                   }}
                   onFocus={() => suggestions.length > 0 && setOpen(true)}
                   placeholder={t.birth_place_ph} autoComplete="off"
                   role="combobox" aria-expanded={open} aria-controls="cab-place-list" aria-autocomplete="list"
                   className="input-luxury pl-10 pr-10" />
            {searching && <Loader2 aria-hidden size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 animate-spin text-[#C4A97A]" />}
            {!searching && picked && <Check aria-hidden size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#3F6A35]" />}
            {open && suggestions.length > 0 && (
              <ul id="cab-place-list" role="listbox"
                  className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border border-[#C4A97A]/30 bg-white py-1 shadow-[0_8px_30px_rgba(0,0,0,0.08)]">
                {suggestions.map((s, i) => (
                  <li key={`${s.lat}-${s.lon}-${i}`} role="option" aria-selected={false}>
                    <button type="button"
                            onClick={() => { setPicked(s); setPlaceQuery(s.label); setOpen(false); }}
                            className="flex min-h-11 w-full items-start gap-2 px-4 py-2.5 text-left text-sm hover:bg-[#C4A97A]/8">
                      <MapPin aria-hidden size={14} className="mt-0.5 shrink-0 text-[#C4A97A]" />
                      <span className="text-[#1C1512]">{s.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {!picked && placeQuery.trim().length >= 2 && !searching && (
            <p className="field-hint">{t.place_pick_hint}</p>
          )}
          {picked && tz && (
            <p className="field-hint">
              {t.tz_birth}: <span className="text-[#5C4530]">{tz.replace(/_/g, " ")}</span>
            </p>
          )}
        </div>
      </CabinetCard>

      {/* ── Save: follows the screen while there is something to save ── */}
      <div className={cn("z-30 transition-[transform,opacity]", dirty && "sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))]")}>
        <div className={cn(
          "flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3",
          dirty
            ? "border-[#D4A853]/50 bg-[#FDFBF7]/95 shadow-[0_8px_30px_rgba(28,21,18,0.12)]"
            : "border-transparent",
        )}>
          <p className="min-w-0 text-sm" aria-live="polite">
            {error ? <span className="text-[#A8432F]">{error}</span>
              : dirty ? <span className="text-[#5C4530]">{t.unsaved}</span>
              : justSaved ? <span className="inline-flex items-center gap-1.5 text-[#3F6A35]"><Check size={15} aria-hidden /> {t.saved}</span>
              : <span className="text-[#7A6A58]">{t.privacy}</span>}
          </p>
          <button type="submit" disabled={saving || !dirty || blocked} className="btn-primary min-w-[9rem] disabled:opacity-50">
            {saving ? <><Loader2 size={16} className="animate-spin" aria-hidden /> {t.saving}</> : t.save}
          </button>
        </div>
      </div>
    </form>
  );
}
