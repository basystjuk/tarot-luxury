"use client";

/**
 * «Не рахувати цей браузер» — на обох екранах статистики (запит власника 2026-12-05).
 * Як це працює: lib/analytics/stats-exclusions.ts. Список зберігається в документі
 * контенту одразу після натискання, якщо інших незбережених змін немає.
 */

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { EyeOff, Undo2 } from "lucide-react";
import { STATS_EXCLUDED_KEY, browserLabel, parseExcluded, type ExcludedBrowser } from "@/lib/analytics/stats-exclusions";
import { postHogIdHere, setStatsOffHere, statsOffHere } from "@/lib/analytics/stats-off";
import { useAdminContent } from "./content-context";
import { formatDateTime } from "./format";
import { Button, useToast } from "./ui";

// Прапорець у localStorage: читаємо як зовнішнє сховище, щоб не було розбіжності з сервером.
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
};
const notify = () => listeners.forEach((fn) => fn());

export function ExcludeBrowser({ onChange }: { onChange?: () => void }) {
  const toast = useToast();
  const { doc, set, save, dirty, status } = useAdminContent();
  const off = useSyncExternalStore(subscribe, statsOffHere, () => false);
  const list = parseExcluded(doc?.[STATS_EXCLUDED_KEY]);
  const hereId = useSyncExternalStore(subscribe, postHogIdHere, () => null);
  const saveNext = useRef(false);
  const [open, setOpen] = useState(false);

  // Зберігаємо, коли новий список уже в документі: save() читає стан після цього рендера.
  const raw = doc?.[STATS_EXCLUDED_KEY];
  useEffect(() => {
    if (!saveNext.current) return;
    saveNext.current = false;
    // Без скасування: батьківський екран може перемалюватись раніше, а зберегти треба один раз.
    setTimeout(() => {
      void save().then((ok) => ok && onChange?.());
    }, 0);
  }, [raw, save, onChange]);

  const store = (next: ExcludedBrowser[]) => {
    const others = dirty;
    set(STATS_EXCLUDED_KEY, next);
    if (others) {
      toast({ tone: "info", title: "Натисніть «Зберегти»", description: "На інших сторінках адмінки є незбережені зміни, тож список збережеться разом із ними." });
    } else {
      saveNext.current = true;
    }
  };

  const exclude = () => {
    setStatsOffHere(true);
    notify();
    if (hereId && !list.some((b) => b.id === hereId)) {
      store([...list, { id: hereId, label: browserLabel(navigator.userAgent), at: new Date().toISOString() }]);
    } else {
      toast({ title: "Цей браузер більше не рахується", description: "Він ще не заходив на сайт, тож прибирати з минулої статистики нічого." });
    }
  };

  const include = (id: string | null) => {
    if (id === null || id === hereId) {
      setStatsOffHere(false);
      notify();
    }
    const next = list.filter((b) => b.id !== id);
    if (id && next.length !== list.length) store(next);
    else toast({ title: "Цей браузер знову рахується" });
  };

  const ready = status === "ready";
  const hereListed = hereId !== null && list.some((b) => b.id === hereId);

  return (
    <div className="mb-6 rounded-2xl border border-[var(--sand-200)] bg-white px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="leading-snug text-[var(--warm-600)]">
          {off ? (
            <>
              <EyeOff size={15} className="mr-1.5 inline -translate-y-px text-[var(--gold-500)]" aria-hidden />
              Цей браузер не рахується в статистиці{hereListed ? "" : " (лише нові відвідування)"}.
            </>
          ) : (
            "Ваші власні відвідування з цього браузера зараз рахуються."
          )}
        </p>
        {off ? (
          <Button variant="ghost" size="sm" onClick={() => include(hereId)} disabled={!ready}>
            <Undo2 size={15} aria-hidden /> Рахувати знову
          </Button>
        ) : (
          <Button variant="secondary" size="sm" onClick={exclude} disabled={!ready}>
            <EyeOff size={15} aria-hidden /> Не рахувати цей браузер
          </Button>
        )}
      </div>

      {list.length > 0 && (
        <div className="mt-2 border-t border-[var(--sand-100)] pt-2">
          <button
            type="button"
            className="text-xs text-[var(--muted)] underline-offset-2 hover:underline"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            Не рахуються браузерів: {list.length} {open ? "▴" : "▾"}
          </button>
          {open && (
            <ul className="mt-2 space-y-1">
              {list.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center justify-between gap-x-3 text-xs">
                  <span className="text-[var(--warm-600)]">
                    {b.label}
                    {b.id === hereId && <span className="font-medium text-[var(--warm-900)]"> — цей</span>}
                    {b.at && <span className="text-[var(--muted)]"> · з {formatDateTime(b.at)}</span>}
                  </span>
                  <Button variant="ghost" size="sm" onClick={() => include(b.id)} disabled={!ready}>
                    Повернути
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
        Натисніть один раз у кожному своєму браузері (компʼютер, телефон). Після очищення даних браузера чи в приватному вікні
        він рахується як новий — натисніть ще раз.
      </p>
    </div>
  );
}
