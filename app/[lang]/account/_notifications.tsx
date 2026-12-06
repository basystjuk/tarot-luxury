"use client";

/**
 * The notifications card of the account page (owner, 2026-12-05): its own
 * card, only the settings of the Studio tools that are on, the general ones
 * first, each with a pop-up on what it sends and why. A tool the admin
 * switches on brings its settings back; the cron follows the same list
 * (lib/notifications/prefs.ts).
 *
 * Also the hour and the language of the messages (task C20, migration 0010)
 * and the time zone both are read in. Before 0010 is applied the database has
 * no hour or language: GET shows no such fields, and the two selects stay
 * hidden.
 */

import { useEffect, useId, useMemo, useState, useSyncExternalStore } from "react";
import { Bell, ChevronDown, Clock, Globe, Languages } from "lucide-react";
import { InfoTip } from "@/components/ui/InfoTip";
import { TOOL_LABELS, type ToolId } from "@/lib/tools-config";
import {
  NOTIF_PREF_KEYS, PREF_TOOL, hasTimingColumns, prefIsLive, prefsFromRow,
  type NotifPrefKey, type NotifPrefs,
} from "@/lib/notifications/prefs";
import { notifyHourOf } from "@/lib/notifications/schedule";
import { CabinetCard, Switch } from "./_ui";
import type { CabinetTexts, Lang } from "./_texts";

/** What the cron uses for someone who never picked a zone. */
const DEFAULT_ZONE = "Europe/Kyiv";

/** The device's zone and the clock exist only in the browser: null on the server. */
const noUpdates = () => () => {};
function deviceZone(): string | null {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch { return null; }
}
function everyHalfMinute(onChange: () => void) {
  const id = setInterval(onChange, 30_000);
  return () => clearInterval(id);
}
function timeIn(zone: string): string | null {
  try {
    return new Intl.DateTimeFormat("uk-UA", { timeZone: zone, hour: "2-digit", minute: "2-digit" }).format(new Date());
  } catch { return null; }
}

/** Only for browsers without Intl.supportedValuesOf. */
const FALLBACK_ZONES = [
  "Europe/Kyiv", "Europe/Warsaw", "Europe/Berlin", "Europe/Prague", "Europe/Vilnius",
  "Europe/Chisinau", "Europe/Bucharest", "Europe/London", "Europe/Lisbon", "Europe/Madrid",
  "Europe/Rome", "Europe/Amsterdam", "Europe/Stockholm", "Europe/Istanbul",
  "Asia/Tbilisi", "Asia/Yerevan", "Asia/Dubai", "Asia/Jerusalem", "Asia/Almaty",
  "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles",
  "America/Toronto", "America/Sao_Paulo", "Australia/Sydney",
];

export function NotificationsCard({
  t,
  lang,
  enabledTools,
  linked,
  blocked,
  initialTz,
}: {
  t: CabinetTexts;
  lang: Lang;
  /** Tools that are on, in the admin's order. */
  enabledTools: ToolId[];
  linked: boolean;
  blocked: boolean;
  initialTz: string | null;
}) {
  const [prefs, setPrefs] = useState<NotifPrefs | null>(null);
  /** Hour and language; null until loaded, or while migration 0010 is not applied. */
  const [timing, setTiming] = useState<Timing | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  useEffect(() => {
    let alive = true;
    fetch("/api/account/notification-prefs", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!alive) return;
        const row = data?.prefs;
        setPrefs(prefsFromRow(row));
        if (!hasTimingColumns(row)) return;
        const savedLang = LANGS.find((l) => l === row.notify_lang);
        setTiming({ hour: notifyHourOf(row.notify_hour), lang: savedLang ?? lang });
        // Nobody chose yet: the language this page is open in becomes the
        // language of the messages, as the owner asked (C20). Blocked
        // accounts cannot save, so they are left alone.
        if (!savedLang && !blocked) {
          fetch("/api/account/notification-prefs", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ notify_lang: lang }),
          }).catch(() => {});
        }
      })
      .catch(() => { if (alive) setPrefs(prefsFromRow(null)); });
    return () => { alive = false; };
  }, [lang, blocked]);

  const groups = useMemo(() => {
    const toolOn = (id: ToolId) => enabledTools.includes(id);
    const live = NOTIF_PREF_KEYS.filter((key) => prefIsLive(key, toolOn));
    const general = live.filter((key) => PREF_TOOL[key] === null);
    const byTool = enabledTools
      .map((tool) => ({ tool, keys: live.filter((key) => PREF_TOOL[key] === tool) }))
      .filter((g) => g.keys.length > 0);
    return [
      ...(general.length ? [{ title: t.group_general, keys: general }] : []),
      ...byTool.map((g) => ({ title: TOOL_LABELS[g.tool][lang], keys: g.keys })),
    ];
  }, [enabledTools, lang, t.group_general]);

  async function toggle(key: NotifPrefKey) {
    if (!prefs || blocked) return;
    const before = prefs;
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    setStatus("saving");
    try {
      const res = await fetch("/api/account/notification-prefs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [key]: next[key] }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setStatus("saved");
      setTimeout(() => setStatus((s) => (s === "saved" ? "idle" : s)), 1800);
    } catch {
      setPrefs(before);
      setStatus("error");
    }
  }

  return (
    <CabinetCard title={t.notif_title} icon={<Bell size={16} />} aside={
      // In the heading: a switch must not move while its row is saved.
      <span aria-live="polite">
        {status === "saving" && <span className="text-[#7A6A58]">{t.prefs_saving}</span>}
        {status === "saved" && <span className="text-[#3F6A35]">✓ {t.prefs_saved}</span>}
        {status === "error" && <span className="text-[#A8432F]">{t.prefs_err}</span>}
      </span>
    }>
      <div className="-mt-2 space-y-2">
        <p className="text-sm leading-relaxed text-[#7A6A58]">{t.notif_intro}</p>
        {!linked && <p className="text-sm text-[#9A6E28]">{t.notif_need_tg}</p>}
      </div>

      {prefs && groups.length === 0 && <p className="text-sm text-[#7A6A58]">{t.notif_none}</p>}

      {prefs && groups.map((group) => (
        <div key={group.title}>
          <p className="mb-1 text-xs uppercase tracking-widest text-[#9A6E28]">{group.title}</p>
          <ul className="divide-y divide-[#C4A97A]/15">
            {group.keys.map((key) => (
              <PrefRow key={key} prefKey={key} t={t} checked={prefs[key]} disabled={blocked} onToggle={() => toggle(key)} />
            ))}
          </ul>
        </div>
      ))}

      {timing && <SendTiming t={t} timing={timing} onChange={setTiming} blocked={blocked} />}

      <TimeZone t={t} initialTz={initialTz} blocked={blocked} />
    </CabinetCard>
  );
}

function PrefRow({ prefKey, t, checked, disabled, onToggle }: {
  prefKey: NotifPrefKey;
  t: CabinetTexts;
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const id = useId();
  const text = t.prefs[prefKey];
  return (
    <li className="flex items-center justify-between gap-3 py-2">
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <label id={`${id}-label`} htmlFor={`${id}-switch`} className="cursor-pointer text-[15px] text-[#1C1512]">
            {text.label}
          </label>
          <InfoTip label={t.tip_label(text.label)}>{text.tip}</InfoTip>
        </div>
        <p className="text-xs text-[#7A6A58]">{text.when}</p>
      </div>
      <Switch id={`${id}-switch`} labelledBy={`${id}-label`} checked={checked} disabled={disabled} onChange={onToggle} />
    </li>
  );
}

type Timing = { hour: number; lang: Lang };

const LANGS: readonly Lang[] = ["uk", "ru", "en"];
/** Each language in its own name: someone who cannot read the page still finds theirs. */
const LANG_NAMES: Record<Lang, string> = { uk: "Українська", ru: "Русский", en: "English" };
const HOURS = Array.from({ length: 24 }, (_, h) => h);
const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;

/** The hour and the language of the bot's messages, side by side on a wide screen. */
function SendTiming({ t, timing, onChange, blocked }: {
  t: CabinetTexts;
  timing: Timing;
  onChange: (next: Timing) => void;
  blocked: boolean;
}) {
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const hourId = useId();
  const langId = useId();

  async function save(next: Timing) {
    const before = timing;
    onChange(next);
    setStatus("saving");
    try {
      const res = await fetch("/api/account/notification-prefs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notify_hour: next.hour, notify_lang: next.lang }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setStatus("saved");
      setTimeout(() => setStatus((s) => (s === "saved" ? "idle" : s)), 1800);
    } catch {
      onChange(before);
      setStatus("error");
    }
  }

  const selectClass = "input-luxury min-h-11 cursor-pointer pr-10 disabled:cursor-not-allowed disabled:opacity-50";
  const chevron = <ChevronDown aria-hidden size={16} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#9A6E28]" />;

  return (
    // data-no-snow: on a divider inside a card snow reads as a grey bar
    <div data-no-snow className="border-t border-[#C4A97A]/15 pt-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <div className="mb-2 flex items-center gap-1.5">
            <Clock aria-hidden size={13} className="text-[#9A6E28]" />
            <label htmlFor={hourId} className="field-label mb-0">{t.send_hour_title}</label>
            <InfoTip label={t.tip_label(t.send_hour_title)}>{t.send_hour_tip}</InfoTip>
          </div>
          <div className="relative">
            <select id={hourId} value={timing.hour} disabled={blocked} className={selectClass}
                    onChange={(e) => save({ ...timing, hour: Number(e.target.value) })}>
              {HOURS.map((h) => <option key={h} value={h}>{hh(h)}</option>)}
            </select>
            {chevron}
          </div>
        </div>
        <div>
          <div className="mb-2 flex items-center gap-1.5">
            <Languages aria-hidden size={13} className="text-[#9A6E28]" />
            <label htmlFor={langId} className="field-label mb-0">{t.send_lang_title}</label>
            <InfoTip label={t.tip_label(t.send_lang_title)}>{t.send_lang_tip}</InfoTip>
          </div>
          <div className="relative">
            <select id={langId} value={timing.lang} disabled={blocked} className={selectClass}
                    onChange={(e) => save({ ...timing, lang: e.target.value as Lang })}>
              {LANGS.map((l) => <option key={l} value={l} lang={l}>{LANG_NAMES[l]}</option>)}
            </select>
            {chevron}
          </div>
        </div>
      </div>
      <p className="mt-1 min-h-4 text-xs" aria-live="polite">
        {status === "saving" && <span className="text-[#7A6A58]">{t.prefs_saving}</span>}
        {status === "saved" && <span className="text-[#3F6A35]">✓ {t.prefs_saved}</span>}
        {status === "error" && <span className="text-[#A8432F]">{t.prefs_err}</span>}
      </p>
    </div>
  );
}

function TimeZone({ t, initialTz, blocked }: { t: CabinetTexts; initialTz: string | null; blocked: boolean }) {
  const [tz, setTz] = useState<string | null>(initialTz);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const id = useId();

  const browserTz = useSyncExternalStore(noUpdates, deviceZone, () => null);
  const sample = useSyncExternalStore(everyHalfMinute, () => timeIn(tz ?? DEFAULT_ZONE), () => null);

  const options = useMemo(() => {
    const all = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone");
    const list = all?.length ? all : FALLBACK_ZONES;
    const extras = [tz, browserTz].filter((z): z is string => !!z && !list.includes(z));
    return [...extras, ...list];
  }, [tz, browserTz]);

  async function save(next: string) {
    const before = tz;
    setTz(next);
    setStatus("saving");
    try {
      const res = await fetch("/api/account/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tz: next }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setStatus("saved");
      setTimeout(() => setStatus((s) => (s === "saved" ? "idle" : s)), 1800);
    } catch {
      setTz(before);
      setStatus("error");
    }
  }

  return (
    // data-no-snow: on a divider inside a card snow reads as a grey bar
    <div data-no-snow className="border-t border-[#C4A97A]/15 pt-4">
      <div className="mb-2 flex items-center gap-1.5">
        <Globe aria-hidden size={13} className="text-[#9A6E28]" />
        <label htmlFor={id} className="field-label mb-0">{t.tz_title}</label>
        <InfoTip label={t.tip_label(t.tz_title)}>{t.tz_tip}</InfoTip>
        <span className="ml-auto text-xs" aria-live="polite">
          {status === "saving" && <span className="text-[#7A6A58]">{t.prefs_saving}</span>}
          {status === "saved" && <span className="text-[#3F6A35]">✓ {t.prefs_saved}</span>}
          {status === "error" && <span className="text-[#A8432F]">{t.prefs_err}</span>}
        </span>
      </div>
      <div className="relative">
        <select id={id} value={tz ?? ""} onChange={(e) => save(e.target.value)} disabled={blocked}
                className="input-luxury min-h-11 cursor-pointer pr-10 disabled:cursor-not-allowed disabled:opacity-50">
          {!tz && <option value="" disabled>{t.tz_default_note}</option>}
          {options.map((z) => <option key={z} value={z}>{z.replace(/_/g, " ")}</option>)}
        </select>
        <ChevronDown aria-hidden size={16} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#9A6E28]" />
      </div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3">
        {sample && <span className="text-xs text-[#7A6A58]">{t.tz_now}: <span className="text-[#5C4530]">{sample}</span></span>}
        {browserTz && browserTz !== tz && !blocked && (
          <button type="button" onClick={() => save(browserTz)}
                  className="min-h-11 text-xs text-[#9A6E28] underline underline-offset-2 hover:text-[#1C1512]">
            {t.tz_use_browser} ({browserTz.replace(/_/g, " ")})
          </button>
        )}
      </div>
    </div>
  );
}
