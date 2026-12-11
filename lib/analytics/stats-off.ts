/**
 * Частина «Не рахувати цей браузер», що працює лише в браузері (див. stats-exclusions.ts).
 */

import { ID, STATS_OFF_KEY } from "./stats-exclusions";

/** Чи вимкнено статистику в цьому браузері. */
export function statsOffHere(): boolean {
  try {
    return window.localStorage.getItem(STATS_OFF_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Фільтр PostHog `before_send`: подію з вимкненого браузера викидаємо. Потрібен для вкладок
 * сайту, відкритих ще до натискання кнопки: там PostHog уже працює й сам надсилає кліки
 * (autocapture) і виходи зі сторінки ($pageleave), повз `track()`. Прапорець читаємо щоразу,
 * тож вкладка замовкає одразу, без перезавантаження.
 */
export function dropWhenStatsOff<T>(event: T): T | null {
  return statsOffHere() ? null : event;
}

export function setStatsOffHere(off: boolean): void {
  try {
    if (off) window.localStorage.setItem(STATS_OFF_KEY, "1");
    else window.localStorage.removeItem(STATS_OFF_KEY);
  } catch {
    /* приватний режим без сховища — нічого не зробиш */
  }
}

/**
 * Анонімний ідентифікатор PostHog цього браузера, якщо він уже заходив на сайт.
 * PostHog зберігає його в localStorage `ph_<ключ>_posthog` (і в cookie з тією ж назвою).
 */
export function postHogIdHere(): string | null {
  const pick = (text: string | null | undefined): string | null => {
    if (!text) return null;
    try {
      const id = (JSON.parse(text) as { distinct_id?: unknown }).distinct_id;
      return typeof id === "string" && ID.test(id) ? id : null;
    } catch {
      return null;
    }
  };
  try {
    // Спершу запис ключа цього сайту; інші `ph_…` могли лишитись від старих ключів.
    const own = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    const mine = own ? pick(window.localStorage.getItem(`ph_${own}_posthog`)) : null;
    if (mine) return mine;
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && /^ph_.+_posthog$/.test(key)) {
        const id = pick(window.localStorage.getItem(key));
        if (id) return id;
      }
    }
  } catch {
    /* немає доступу до сховища */
  }
  for (const part of document.cookie.split("; ")) {
    const eq = part.indexOf("=");
    if (eq > 0 && /^ph_.+_posthog$/.test(part.slice(0, eq))) {
      const id = pick(decodeURIComponent(part.slice(eq + 1)));
      if (id) return id;
    }
  }
  return null;
}
