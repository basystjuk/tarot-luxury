"use client";

/**
 * Статистика Banana Tarot (рішення власника 2026-12-01). Дані — агреговані числа з PostHog
 * (/api/admin/banana-stats); жодних імен, віку чи ідентифікаторів пристроїв.
 * Графіки — одна серія, один відтінок (золото адмінки), значення поруч і в підказці.
 */

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { adminFetch, responseError } from "@/components/admin/admin-fetch";
import { Button, Card, Notice, PageHeader, Skeleton, buttonVariants } from "@/components/admin/ui";
import type { BananaStats, Counts, StatsPeriod } from "@/lib/analytics/banana-stats";

const PERIODS: StatsPeriod[] = [7, 30, 90];

type State =
  | { kind: "loading" }
  | { kind: "not_configured" }
  | { kind: "error"; message: string }
  | { kind: "ok"; stats: BananaStats };

const LABELS: Record<string, Record<string, string>> = {
  lang: { uk: "Українська", ru: "Російська", en: "Англійська" },
  region: { UA: "Україна", EU: "Європа", AS: "Азія", AF: "Африка", NA: "Північна Америка", SA: "Південна Америка", "?": "Невідомо" },
  ageTier: { adult: "18–64", mature: "65–89", legend: "90+", "?": "Невідомо" },
  card2: { cut: "Обрізаний", uncut: "Необрізаний" },
  fate: { same: "Та сама карта", similar: "Той самий тип", triple: "Утретє той самий тип" },
  social: { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", telegram: "Telegram" },
};

const SAVE_LABEL = (key: string) =>
  key
    .replace("result", "Картинка")
    .replace("collection", "Колекція")
    .replace("shared", "поділилась")
    .replace("downloaded", "завантажила")
    .replace("cancelled", "скасувала");

const EVENT_ROWS: [string, string][] = [
  ["banana_retry", "«Спробувати удачу ще раз»"],
  ["banana_fate", "Випала «доля»"],
  ["banana_heart_choice", "Обрали серцем (три різні карти)"],
  ["banana_repeat_guy", "Повернулись до того самого обранця"],
  ["banana_card2", "Відкрили другу карту"],
  ["banana_card2_declined", "Відмовились від другої карти"],
  ["banana_underage", "Вік обранця < 18"],
  ["banana_goddess", "«Богиня» (3-й обранець)"],
  ["banana_insatiable", "«Ненаситна» (7-й обранець)"],
  ["banana_save", "Збереження картинки"],
  ["banana_next_guy", "«Подивитись ще на одного»"],
  ["banana_friend", "«Погадати подрузі»"],
  ["banana_social_click", "Переходи в соцмережі"],
];

const BUCKET_LABEL: Record<string, string> = {
  "1": "1 обранець",
  "2": "2 обранці",
  "3–4": "3–4 обранці",
  "5–6": "5–6 обранців",
  "7–10": "7–10 обранців",
  "11+": "11+ обранців",
};

const fmt = (n: number) => n.toLocaleString("uk-UA");
const pct = (n: number, total: number) => (total ? `${Math.round((n / total) * 100)}%` : "—");

/** Горизонтальні смуги: одна серія, значення праворуч, точне число й частка — у підказці. */
function Bars({ rows, total, label }: { rows: { key: string; value: number }[]; total: number; label?: (k: string) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (rows.length === 0) return <p className="text-sm text-[var(--muted)]">Ще немає даних за цей період.</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => {
        const name = label ? label(r.key) : r.key;
        return (
          <li key={r.key} className="grid grid-cols-[minmax(7rem,14rem)_1fr_auto] items-center gap-3 text-sm" title={`${name}: ${fmt(r.value)} (${pct(r.value, total)})`}>
            <span className="leading-snug text-[var(--warm-600)]">{name}</span>
            <span className="h-3 overflow-hidden rounded-[4px] bg-[var(--sand-100)]" aria-hidden>
              <span className="block h-full rounded-[4px] bg-[var(--gold-400)]" style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} />
            </span>
            <span className="min-w-[4.5rem] text-right tabular-nums text-[var(--warm-900)]">
              {fmt(r.value)} <span className="text-xs text-[var(--muted)]">{pct(r.value, total)}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function countsRows(c: Counts) {
  return Object.entries(c)
    .map(([key, value]) => ({ key, value }))
    .sort((a, b) => b.value - a.value);
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-[var(--sand-200)] bg-white p-4">
      <p className="text-xs uppercase tracking-[0.12em] text-[var(--muted)]">{label}</p>
      <p className="mt-1 text-3xl tabular-nums text-[var(--warm-900)]" style={{ fontFamily: "var(--font-cormorant)", fontWeight: 500 }}>
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-[var(--muted)]">{hint}</p>}
    </div>
  );
}

export default function BananaStatsPage() {
  const [period, setPeriod] = useState<StatsPeriod>(30);
  const [state, setState] = useState<State>({ kind: "loading" });

  const load = useCallback(async (days: StatsPeriod, fresh = false) => {
    setState({ kind: "loading" });
    try {
      const res = await adminFetch(`/api/admin/banana-stats?days=${days}${fresh ? "&fresh=1" : ""}`);
      const data = (await res.json().catch(() => ({}))) as { configured?: boolean; stats?: BananaStats; error?: string };
      if (data.configured === false) return setState({ kind: "not_configured" });
      if (!res.ok || !data.stats) return setState({ kind: "error", message: data.error ?? (await responseError(res)) });
      setState({ kind: "ok", stats: data.stats });
    } catch (e) {
      setState({ kind: "error", message: e instanceof Error ? e.message : String(e) });
    }
  }, []);

  useEffect(() => {
    // Завантаження даних при зміні періоду (зовнішній запит — це і є синхронізація з системою поза React).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(period);
  }, [period, load]);

  const s = state.kind === "ok" ? state.stats : null;
  const views = s?.views.devices ?? 0;

  return (
    <>
      <PageHeader
        title="Статистика Banana Tarot"
        description="Скільки людей користується тулом і як. Лише кількості — без імен і віку. «Пристрій» — це браузер: той самий телефон у двох браузерах рахується двічі."
        siteHref="/uk/studio/banana-tarot"
        actions={
          <>
            <div className="flex gap-1" role="group" aria-label="Період">
              {PERIODS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  aria-pressed={period === p}
                  className={buttonVariants({ variant: period === p ? "primary" : "secondary", size: "sm" })}
                >
                  {p} днів
                </button>
              ))}
            </div>
            <Button variant="ghost" size="sm" onClick={() => load(period, true)} aria-label="Оновити">
              <RefreshCw size={16} aria-hidden /> Оновити
            </Button>
          </>
        }
      />

      {state.kind === "not_configured" && (
        <Notice tone="warning" title="Потрібен ключ PostHog для читання статистики">
          <p>
            Події тул уже збирає. Щоб бачити їх тут, додайте у Vercel (Settings → Environment Variables, Production) дві
            змінні й перезапустіть деплой:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              <code>POSTHOG_PERSONAL_API_KEY</code> — PostHog → Settings → Personal API keys → новий ключ із правом{" "}
              <code>query:read</code> для цього проєкту.
            </li>
            <li>
              <code>POSTHOG_PROJECT_ID</code> — номер проєкту (PostHog → Settings → Project, поле «Project ID»).
            </li>
          </ul>
        </Notice>
      )}

      {state.kind === "error" && (
        <Notice tone="danger" title="Не вдалося отримати статистику" action={<Button variant="secondary" size="sm" onClick={() => load(period, true)}>Спробувати ще раз</Button>}>
          <p className="break-words">{state.message}</p>
        </Notice>
      )}

      {state.kind === "loading" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      )}

      {s && (
        <div className="space-y-4 sm:space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Tile label="Відкрили тул" value={fmt(views)} hint="пристроїв" />
            <Tile label="Зробили розклад" value={fmt(s.devices.total)} hint={`пристроїв · ${pct(s.devices.total, views)} від тих, хто відкрив`} />
            <Tile label="Обранців" value={fmt(s.devices.guys)} hint={`усіх витягувань з повторами — ${fmt(s.devices.draws)}`} />
            <Tile label="На один пристрій" value={String(s.devices.avgGuys).replace(".", ",")} hint={`у середньому · найбільше — ${fmt(s.devices.maxGuys)}`} />
            <Tile label="Збережено картинок" value={fmt(s.events.banana_save?.n ?? 0)} hint={`з ${fmt(s.events.banana_save?.devices ?? 0)} пристроїв`} />
            <Tile label="Друга карта" value={fmt(s.events.banana_card2?.n ?? 0)} hint={`відмовились — ${fmt(s.events.banana_card2_declined?.n ?? 0)}`} />
            <Tile label="«Ненаситна»" value={fmt(s.events.banana_insatiable?.n ?? 0)} hint="7+ обранців з пристрою" />
            <Tile label="У соцмережі" value={fmt(s.events.banana_social_click?.n ?? 0)} hint="переходів" />
          </div>

          <Card title="Скільки обранців з одного пристрою" description="Скільки пристроїв зробили 1, 2, 3–4… різних обранців за період.">
            <Bars rows={s.devices.buckets.map((b) => ({ key: b.label, value: b.devices }))} total={s.devices.total} label={(k) => BUCKET_LABEL[k] ?? k} />
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Що роблять">
              <Bars
                rows={EVENT_ROWS.map(([key]) => ({ key, value: s.events[key]?.n ?? 0 })).filter((r) => r.value > 0)}
                total={s.devices.guys}
                label={(k) => EVENT_ROWS.find(([key]) => key === k)?.[1] ?? k}
              />
              <p className="mt-3 text-xs text-[var(--muted)]">Відсоток — від кількості обранців.</p>
            </Card>
            <Card title="Мова · регіон · вік обранця">
              <div className="space-y-5">
                <Bars rows={countsRows(s.breakdown.lang)} total={s.devices.guys} label={(k) => LABELS.lang[k] ?? k} />
                <Bars rows={countsRows(s.breakdown.region)} total={s.devices.guys} label={(k) => LABELS.region[k] ?? k} />
                <Bars rows={countsRows(s.breakdown.ageTier)} total={s.devices.guys} label={(k) => LABELS.ageTier[k] ?? k} />
              </div>
            </Card>
            <Card title="Друга карта · «доля»">
              <div className="space-y-5">
                <Bars rows={countsRows(s.breakdown.card2)} total={s.events.banana_card2?.n ?? 0} label={(k) => LABELS.card2[k] ?? k} />
                <Bars rows={countsRows(s.breakdown.fate)} total={s.events.banana_fate?.n ?? 0} label={(k) => LABELS.fate[k] ?? k} />
              </div>
            </Card>
            <Card title="Збереження · соцмережі">
              <div className="space-y-5">
                <Bars rows={countsRows(s.breakdown.save)} total={s.events.banana_save?.n ?? 0} label={SAVE_LABEL} />
                <Bars rows={countsRows(s.breakdown.social)} total={s.events.banana_social_click?.n ?? 0} label={(k) => LABELS.social[k] ?? k} />
              </div>
            </Card>
          </div>

          <Card title="По днях" description="Обранці — нові розклади; витягування — разом із «ще раз».">
            {s.daily.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">Ще немає даних за цей період.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[28rem] text-sm">
                  <thead>
                    <tr className="border-b border-[var(--sand-200)] text-left text-xs uppercase tracking-[0.1em] text-[var(--muted)]">
                      <th className="py-2 pr-3 font-medium">Дата</th>
                      <th className="py-2 pr-3 font-medium">Обранців</th>
                      <th className="py-2 pr-3 text-right font-medium">Витягувань</th>
                      <th className="py-2 pr-3 text-right font-medium">Пристроїв</th>
                      <th className="py-2 text-right font-medium">Збережень</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...s.daily].reverse().map((d) => {
                      const max = Math.max(1, ...s.daily.map((x) => x.guys));
                      return (
                        <tr key={d.day} className="border-b border-[var(--sand-100)] last:border-0">
                          <td className="py-2 pr-3 tabular-nums text-[var(--warm-600)]">{d.day.split("-").reverse().slice(0, 2).join(".")}</td>
                          <td className="py-2 pr-3">
                            <span className="flex items-center gap-2" title={`${fmt(d.guys)} обранців`}>
                              <span className="h-2.5 w-24 overflow-hidden rounded-[4px] bg-[var(--sand-100)]" aria-hidden>
                                <span className="block h-full rounded-[4px] bg-[var(--gold-400)]" style={{ width: `${Math.max(2, (d.guys / max) * 100)}%` }} />
                              </span>
                              <span className="tabular-nums text-[var(--warm-900)]">{fmt(d.guys)}</span>
                            </span>
                          </td>
                          <td className="py-2 pr-3 text-right tabular-nums">{fmt(d.draws)}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">{fmt(d.devices)}</td>
                          <td className="py-2 text-right tabular-nums">{fmt(d.saves)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <p className="text-xs text-[var(--muted)]">
            Оновлено {new Date(s.generatedAt).toLocaleString("uk-UA")} · дані з PostHog кешуються на 5 хвилин. Лише живий сайт ellen-soul.com, без тестових переглядів розробки. Частина відвідувачів з блокувальниками
            реклами може не потрапляти в статистику.
          </p>
        </div>
      )}
    </>
  );
}
