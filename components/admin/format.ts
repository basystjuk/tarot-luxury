/** Date/time for the admin UI, e.g. "8 жовт. 2026 р., 14:05". */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("uk-UA", { dateStyle: "medium", timeStyle: "short" }).format(d);
}

/** "щойно" / "5 хв тому" / "3 год тому" / full date. */
export function formatAgo(iso: string | null | undefined, now: number = Date.now()): string {
  if (!iso) return "—";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "—";
  const min = Math.round((now - t) / 60_000);
  if (min < 1) return "щойно";
  if (min < 60) return `${min} хв тому`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} год тому`;
  return formatDateTime(iso);
}

const DAY = new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const dayOf = (iso: string) => new Date(`${iso}T00:00:00Z`);

/** Calendar days (YYYY-MM-DD): "4 грудня 2026 р.", "5 листопада – 4 грудня 2026 р.". */
export function formatDays(from: string, to: string = from): string {
  return DAY.formatRange(dayOf(from), dayOf(to));
}

/** Ukrainian plural: plural(1,"помилка","помилки","помилок") → "1 помилка". */
export function plural(n: number, one: string, few: string, many: string): string {
  const m10 = n % 10;
  const m100 = n % 100;
  const word = m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many;
  return `${n} ${word}`;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} Б`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} КБ`;
  return `${(n / 1024 / 1024).toFixed(1)} МБ`;
}
