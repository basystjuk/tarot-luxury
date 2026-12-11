/**
 * Збирає знімок лімітів усіх сервісів сайту (лише сервер).
 *
 * Що виміряно наживо, а що — лише ліміт тарифу:
 *   Groq       — наживо: заголовки x-ratelimit-* однієї крихітної відповіді
 *                (запити за добу, токени за хвилину; docs: console.groq.com/docs/rate-limits).
 *   Supabase   — наживо: кількість акаунтів; розмір бази — функцією з міграції 0013.
 *   Vercel Blob — наживо: скільки місця займають файли.
 *   PostHog    — наживо: події з 1-го числа місяця (HogQL).
 *   Telegram   — наживо: стан вебхука (черга, остання помилка).
 *   Vercel, Resend, YouTube, Gemini, GitHub — без ключа до їхньої статистики:
 *                ліміт тарифу і посилання на кабінет, де видно використання.
 *
 * Ліміти тарифів звірено з сайтами сервісів 2026-12-11 (CATALOG_CHECKED_AT).
 * Тариф змінився — онови тут і дату. Жодних ключів і даних людей у знімку.
 */

import { list } from "@vercel/blob";
import vercelConfig from "@/vercel.json";
import { probeGroqLimits } from "@/lib/ai/complete";
import { hogql, statsConfig } from "@/lib/analytics/tool-stats";
import {
  ADMIN_LOGIN_ATTEMPTS,
  ADMIN_LOGIN_WINDOW_SECONDS,
  LEADS_PER_HOUR,
  TAROT_READINGS_PER_ADDRESS,
} from "@/lib/request-limits";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { levelOf, type LimitRow, type LimitsSnapshot, type LimitsTrigger, type ServiceLimits } from "./types";

export const CATALOG_CHECKED_AT = "2026-12-11";

/** Команда Vercel, у якій живе проєкт tarot-luxury (`vercel project ls`, 2026-12-11). */
const VERCEL_TEAM = "https://vercel.com/ellen-soul-s-projects";

const GB = 1024 ** 3;
const MB = 1024 ** 2;

export function formatCount(n: number): string {
  return Math.round(n).toLocaleString("uk-UA");
}

export function formatSize(bytes: number): string {
  if (bytes >= GB) return `${(bytes / GB).toFixed(2).replace(".", ",")} ГБ`;
  if (bytes >= MB) return `${(bytes / MB).toFixed(1).replace(".", ",")} МБ`;
  return `${Math.max(1, Math.round(bytes / 1024))} КБ`;
}

/** «файл / файли / файлів» для числа. */
function fileWord(n: number): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return "файл";
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "файли";
  return "файлів";
}

function measured(row: Omit<LimitRow, "level" | "usedText"> & { used: number; max: number; usedText?: string }): LimitRow {
  return { ...row, usedText: row.usedText ?? formatCount(row.used), level: levelOf(row.used, row.max) };
}

function info(row: Omit<LimitRow, "level">): LimitRow {
  return { ...row, level: "info" };
}

/** Коротко, без тіла запиту й без ключів. */
function errorText(e: unknown): string {
  const text = e instanceof Error ? e.message : String(e);
  return text.replace(/Bearer\s+\S+/gi, "Bearer …").slice(0, 200);
}

async function guarded(base: Omit<ServiceLimits, "state" | "rows">, fn: () => Promise<Pick<ServiceLimits, "rows"> & Partial<ServiceLimits>>): Promise<ServiceLimits> {
  try {
    return { ...base, state: "ok", ...(await fn()) };
  } catch (e) {
    return { ...base, state: "error", error: errorText(e), rows: [] };
  }
}

// ── AI: Groq ──────────────────────────────────────────────────────────────

async function groq(): Promise<ServiceLimits> {
  const base = {
    id: "groq",
    name: "Groq (AI)",
    plan: "—",
    role: "Пише тлумачення в усіх AI-інструментах Студії.",
    link: { href: "https://console.groq.com/settings/limits", label: "Ліміти в Groq" },
  };
  if (!process.env.GROQ_API_KEY?.trim()) return { ...base, state: "off", error: "На сервері немає ключа GROQ_API_KEY.", rows: [] };

  return guarded(base, async () => {
    const rows: LimitRow[] = [];
    for (const probe of await probeGroqLimits()) {
      const model = { id: probe.model };
      const res = { status: probe.status };
      const rpd = probe.requestsPerDay;
      const rpdLeft = probe.requestsLeft;
      const tpm = probe.tokensPerMinute;
      if (!(rpd > 0)) throw new Error(`Groq не дав заголовків лімітів (HTTP ${res.status})`);
      const used = Math.max(0, rpd - (Number.isFinite(rpdLeft) ? rpdLeft : rpd));
      rows.push(
        measured({
          id: `groq-rpd-${model.id}`,
          name: `Запити за добу · ${model.id}`,
          limit: `${formatCount(rpd)} на добу`,
          used,
          max: rpd,
          note:
            res.status === 429
              ? "Ліміт вичерпано просто зараз: сайт іде до запасної моделі."
              : "Рахується за останні 24 години. Коли скінчиться — сайт піде до запасної моделі, а потім попросить спробувати пізніше.",
        }),
      );
      if (tpm > 0) {
        rows.push(
          info({
            id: `groq-tpm-${model.id}`,
            name: `Токени за хвилину · ${model.id}`,
            limit: `${formatCount(tpm)} за хвилину`,
            usedText: "Скидається щохвилини",
            note: "Кілька довгих тлумачень за одну хвилину можуть упертися в цю межу; наступна хвилина вже вільна.",
          }),
        );
      }
    }
    rows.push(
      info({
        id: "groq-tpd",
        name: "Токени за добу (на кожну модель)",
        limit: "200 000 на добу",
        usedText: "Groq не показує",
        note: "Базовий ліміт із таблиці Groq; точне число для нашого акаунта — у кабінеті Groq.",
      }),
    );
    return { rows };
  });
}

function gemini(): ServiceLimits {
  const base = {
    id: "gemini",
    name: "Google Gemini (AI)",
    plan: "Платний проєкт Google",
    role: "Перша модель у черзі AI, якщо підключена; інакше відповідає Groq.",
    link: { href: "https://aistudio.google.com/usage", label: "Використання в AI Studio" },
  };
  if (!process.env.GEMINI_API_KEY?.trim()) {
    return { ...base, plan: "—", state: "off", error: "Не підключено: усі тлумачення пише Groq.", rows: [] };
  }
  return {
    ...base,
    state: "ok",
    rows: [
      info({
        id: "gemini-quota",
        name: "Запити й токени",
        limit: "За рівнем платного проєкту",
        usedText: "Дивіться в AI Studio",
        note: "Google не віддає залишок квоти через API. Перевищення — сайт іде до Groq.",
      }),
    ],
  };
}

// ── Vercel ────────────────────────────────────────────────────────────────

function vercel(): ServiceLimits {
  const crons = Array.isArray(vercelConfig.crons) ? vercelConfig.crons.length : 0;
  const usage = "Дивіться у Vercel → Usage";
  const over = "Перевищення на Hobby: функцію зупиняють до кінця 30-денного періоду, докупити не можна — лише перейти на Pro.";
  return {
    id: "vercel",
    name: "Vercel (хостинг)",
    plan: "Hobby (безкоштовний)",
    role: "Віддає сайт, виконує сервер і щоденні задачі.",
    link: { href: `${VERCEL_TEAM}/~/usage`, label: "Використання у Vercel" },
    state: "ok",
    rows: [
      info({ id: "vercel-requests", name: "Запити до сайту (Edge Requests)", limit: "1 000 000 на місяць", usedText: usage, note: over }),
      info({ id: "vercel-transfer", name: "Трафік до відвідувачів (Fast Data Transfer)", limit: "100 ГБ на місяць", usedText: usage, note: over }),
      info({ id: "vercel-origin", name: "Трафік від сервера (Fast Origin Transfer)", limit: "10 ГБ на місяць", usedText: usage, note: over }),
      info({ id: "vercel-invocations", name: "Виклики серверних функцій", limit: "1 000 000 на місяць", usedText: usage, note: over }),
      info({ id: "vercel-cpu", name: "Час процесора функцій (Active CPU)", limit: "4 години на місяць", usedText: usage, note: over }),
      info({ id: "vercel-memory", name: "Памʼять функцій (Provisioned Memory)", limit: "360 ГБ·год на місяць", usedText: usage, note: over }),
      info({ id: "vercel-images", name: "Оптимізація зображень", limit: "5 000 на місяць", usedText: usage, note: over }),
      info({ id: "vercel-deploys", name: "Деплоїв за добу", limit: "100 на добу", usedText: "Нас вистачає з запасом" }),
      measured({
        id: "vercel-crons",
        name: "Щоденні задачі (Cron)",
        limit: "100 задач, кожна не частіше разу на добу",
        used: crons,
        max: 100,
        note: "Задача на Hobby спрацьовує в межах години від заданого часу.",
      }),
      info({
        id: "vercel-terms",
        name: "Умови тарифу Hobby",
        limit: "Лише некомерційне використання",
        usedText: "Некомерційне (рішення власника 2026-12-11)",
        note: "Так у правилах Vercel. Якщо використання стане комерційним — потрібен платний тариф Pro.",
      }),
    ],
  };
}

async function blob(): Promise<ServiceLimits> {
  const base = {
    id: "blob",
    name: "Vercel Blob (файли)",
    plan: "Hobby (безкоштовний)",
    role: "Зберігає тексти адмінки, їхні копії та фото галереї.",
    link: { href: `${VERCEL_TEAM}/~/stores`, label: "Сховища у Vercel" },
  };
  if (!process.env.BLOB_READ_WRITE_TOKEN) return { ...base, state: "off", error: "На сервері немає BLOB_READ_WRITE_TOKEN.", rows: [] };
  return guarded(base, async () => {
    let bytes = 0;
    let files = 0;
    let cursor: string | undefined;
    // Кожна сторінка списку — одна «складна операція» з 2 000 на місяць; сторінок у нас 1–2.
    for (let page = 0; page < 20; page++) {
      const res = await list({ cursor, limit: 1000 });
      for (const b of res.blobs) {
        bytes += b.size;
        files += 1;
      }
      if (!res.hasMore || !res.cursor) break;
      cursor = res.cursor;
    }
    const usage = "Дивіться у Vercel → Usage";
    const over = "Перевищення: сховище недоступне до кінця 30-денного періоду (адмінка не збереже тексти).";
    return {
      rows: [
        measured({
          id: "blob-storage",
          name: "Місце для файлів",
          limit: "1 ГБ",
          used: bytes,
          max: GB,
          usedText: `${formatSize(bytes)} · ${formatCount(files)} ${fileWord(files)}`,
          note: over,
        }),
        info({ id: "blob-simple", name: "Прості операції (читання)", limit: "10 000 на місяць", usedText: usage, note: over }),
        info({ id: "blob-advanced", name: "Складні операції (запис, список)", limit: "2 000 на місяць", usedText: usage, note: over }),
        info({ id: "blob-transfer", name: "Трафік файлів", limit: "10 ГБ на місяць", usedText: usage, note: over }),
      ],
    };
  });
}

// ── Supabase + пошта ──────────────────────────────────────────────────────

/** Ідентифікатор проєкту з адреси бази (https://<ref>.supabase.co); «_» Supabase сам замінить на ваш проєкт. */
function supabaseRef(): string {
  const host = (() => {
    try {
      return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
    } catch {
      return "";
    }
  })();
  return /^[a-z0-9]+\.supabase\.co$/.test(host) ? host.split(".")[0] : "_";
}

async function supabase(): Promise<ServiceLimits> {
  const base = {
    id: "supabase",
    name: "Supabase (база й вхід)",
    plan: "Free (безкоштовний)",
    role: "Акаунти клієнтів, вхід, кабінет, журнал карт, сповіщення.",
    link: { href: `https://supabase.com/dashboard/project/${supabaseRef()}/settings/billing/usage`, label: "Використання в Supabase" },
  };
  const admin = getSupabaseAdmin();
  if (!admin) return { ...base, state: "off", error: "На сервері немає ключа бази.", rows: [] };
  return guarded(base, async () => {
    const rows: LimitRow[] = [];
    const users = await admin.auth.admin.listUsers({ page: 1, perPage: 1 });
    if (users.error) throw new Error(`Акаунти: ${users.error.message}`);
    // supabase-js fills `total` only when the answer carries pagination links (more than one page).
    const total = (users.data as { total?: number }).total || users.data.users.length;

    const size = await admin.rpc("admin_database_size");
    if (!size.error && Number(size.data) > 0) {
      rows.push(
        measured({
          id: "supabase-db",
          name: "Розмір бази даних",
          limit: "500 МБ",
          used: Number(size.data),
          max: 500 * MB,
          usedText: formatSize(Number(size.data)),
          note: "Перевищення: база переходить у режим «лише читання» — нові акаунти й записи не збережуться.",
        }),
      );
    } else {
      rows.push({
        id: "supabase-db",
        name: "Розмір бази даних",
        limit: "500 МБ",
        usedText: "Ще не вимірюється: потрібна міграція 0013",
        note: "Поки що розмір видно в Supabase → Usage.",
        level: "unknown",
      });
    }
    rows.push(
      measured({
        id: "supabase-mau",
        name: "Активні акаунти за місяць (MAU)",
        limit: "50 000 на місяць",
        used: total,
        max: 50_000,
        usedText: `не більше ${formatCount(total)}`,
        note: "Показуємо всі акаунти: активних за місяць не більше. Понад ліміт Supabase просить перейти на Pro.",
      }),
      info({
        id: "supabase-egress",
        name: "Трафік із бази",
        limit: "5 ГБ на місяць",
        usedText: "Дивіться в Supabase → Usage",
        note: "Понад ліміт Supabase може обмежити проєкт до переходу на Pro.",
      }),
      info({
        id: "supabase-email",
        name: "Листи з кодом входу",
        limit: "30 на годину",
        usedText: "Supabase не показує",
        note: "Ліміт Supabase для власної пошти (SMTP). Понад нього людина бачить «не вдалося надіслати листа» й пробує пізніше.",
      }),
      info({
        id: "supabase-pause",
        name: "Пауза неактивного проєкту",
        limit: "Після 7 днів без запитів",
        usedText: "Не загрожує: сайт звертається щодня",
      }),
    );
    return { rows };
  });
}

function resend(): ServiceLimits {
  const usage = "Дивіться в Resend";
  return {
    id: "resend",
    name: "Resend (пошта)",
    plan: "Free (безкоштовний)",
    role: "Надсилає листи з кодом входу (через Supabase).",
    link: { href: "https://resend.com/emails", label: "Листи в Resend" },
    state: "ok",
    rows: [
      info({ id: "resend-day", name: "Листів за добу", limit: "100 на добу", usedText: usage, note: "Понад ліміт листи з кодом не йдуть до наступної доби." }),
      info({ id: "resend-month", name: "Листів за місяць", limit: "3 000 на місяць", usedText: usage }),
    ],
  };
}

// ── PostHog ───────────────────────────────────────────────────────────────

async function posthog(): Promise<ServiceLimits> {
  const base = {
    id: "posthog",
    name: "PostHog (статистика)",
    plan: "Free (безкоштовний)",
    role: "Події відвідувань і інструментів для розділу «Статистика».",
  };
  const cfg = statsConfig();
  if (!cfg) return { ...base, state: "off", error: "Немає ключа для читання статистики (POSTHOG_PERSONAL_API_KEY).", rows: [] };
  return guarded({ ...base, link: { href: `${cfg.host}/organization/billing`, label: "Використання в PostHog" } }, async () => {
    const [row] = await hogql(cfg, "SELECT count() FROM events WHERE timestamp >= toStartOfMonth(now())");
    const events = Number((row as unknown[] | undefined)?.[0] ?? 0);
    const replay = process.env.NEXT_PUBLIC_POSTHOG_REPLAY === "1";
    return {
      rows: [
        measured({
          id: "posthog-events",
          name: "Події з 1-го числа",
          limit: "1 000 000 на місяць",
          used: events,
          max: 1_000_000,
          note: "PostHog рахує за своїм розрахунковим місяцем, тож число приблизне. Понад ліміт безкоштовного тарифу нові події перестають записуватись.",
        }),
        info({
          id: "posthog-replay",
          name: "Записи сесій",
          limit: "5 000 на місяць",
          usedText: replay ? "Увімкнено: дивіться в PostHog" : "Вимкнено на сайті — не витрачаються",
        }),
      ],
    };
  });
}

// ── Telegram ──────────────────────────────────────────────────────────────

async function telegram(): Promise<ServiceLimits> {
  const base = {
    id: "telegram",
    name: "Telegram-бот",
    plan: "Безкоштовний",
    role: "Вхід через Telegram, щоденні сповіщення, заявки Еллен.",
  };
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return { ...base, state: "off", error: "На сервері немає TELEGRAM_BOT_TOKEN.", rows: [] };
  return guarded(base, async () => {
    const res = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`, { signal: AbortSignal.timeout(8_000) });
    if (!res.ok) throw new Error(`Telegram відповів ${res.status}`);
    const data = (await res.json()) as { result?: { pending_update_count?: number; last_error_date?: number } };
    const pending = data.result?.pending_update_count ?? 0;
    const lastError = data.result?.last_error_date ? new Date(data.result.last_error_date * 1000) : null;
    const recentError = lastError !== null && Date.now() - lastError.getTime() < 24 * 3600_000;
    return {
      rows: [
        info({
          id: "tg-rate",
          name: "Повідомлень за секунду",
          limit: "≈30 різним людям, 1 в одну розмову",
          usedText: "Розсилка йде з паузами",
          note: "Межа Telegram для ботів. Понад неї Telegram на кілька секунд відповідає «зачекайте».",
        }),
        {
          id: "tg-queue",
          name: "Черга повідомлень боту",
          limit: "Має бути 0",
          used: pending,
          max: 100,
          usedText: recentError ? `${formatCount(pending)} · була помилка доставки за добу` : formatCount(pending),
          note: "Повідомлення, які Telegram ще не зміг передати сайту. Росте — бот не отримує відповідей (перевірте «Налаштування і стан» → «Вхід на сайт»).",
          level: pending > 20 || recentError ? "warn" : "ok",
        },
      ],
    };
  });
}

// ── YouTube, GitHub, власні обмеження сайту ───────────────────────────────

function youtube(): ServiceLimits {
  const base = {
    id: "youtube",
    name: "YouTube Data API",
    plan: "Безкоштовна квота Google",
    role: "Щоночі підтягує нові відео в «Щоденник таролога».",
    link: { href: "https://console.cloud.google.com/apis/api/youtube.googleapis.com/quotas", label: "Квоти в Google Cloud" },
  };
  if (!process.env.YOUTUBE_API_KEY || !process.env.YOUTUBE_CHANNEL_ID) {
    return { ...base, state: "off", error: "Немає YOUTUBE_API_KEY або YOUTUBE_CHANNEL_ID.", rows: [] };
  }
  return {
    ...base,
    state: "ok",
    rows: [
      info({
        id: "yt-units",
        name: "Одиниць квоти за добу",
        limit: "10 000 на добу",
        usedText: "≈2 на добу (оцінка)",
        note: "Синхронізація читає список завантажень і дані відео — по 1 одиниці за запит. Скидається опівночі за тихоокеанським часом.",
      }),
    ],
  };
}

function github(): ServiceLimits {
  return {
    id: "github",
    name: "GitHub Actions",
    plan: "Публічний репозиторій",
    role: "Запасний запуск сповіщень і оновлення цієї таблиці після деплою.",
    link: { href: "https://github.com/basystjuk/tarot-luxury/actions", label: "Запуски в GitHub" },
    state: "ok",
    rows: [
      info({ id: "gh-minutes", name: "Хвилини роботи", limit: "Без ліміту для публічних репозиторіїв", usedText: "—" }),
      info({
        id: "gh-schedule",
        name: "Задачі за розкладом",
        limit: "Вимикаються після 60 днів без комітів",
        usedText: "—",
        note: "GitHub може запускати їх із запізненням або пропускати.",
      }),
    ],
  };
}

function ownLimits(): ServiceLimits {
  const minutes = Math.round(ADMIN_LOGIN_WINDOW_SECONDS / 60);
  return {
    id: "own",
    name: "Обмеження самого сайту",
    plan: "Наші правила",
    role: "Щоб одна людина не витратила ліміти AI за всіх.",
    state: "ok",
    rows: [
      info({ id: "own-tarot", name: "Особисте тлумачення карти дня", limit: `${TAROT_READINGS_PER_ADDRESS} на добу з однієї адреси`, usedText: "—" }),
      info({ id: "own-tools", name: "Інші AI-інструменти", limit: "1 на добу для одного акаунта, кожен інструмент окремо", usedText: "—" }),
      info({ id: "own-leads", name: "Заявки з форми запису", limit: `${LEADS_PER_HOUR} на годину з однієї адреси`, usedText: "—" }),
      info({ id: "own-admin", name: "Спроби входу в адмінку", limit: `${ADMIN_LOGIN_ATTEMPTS} за ${minutes} хвилин`, usedText: "—" }),
    ],
  };
}

// ── Знімок ────────────────────────────────────────────────────────────────

export function currentDeployment(): string | null {
  return process.env.VERCEL_DEPLOYMENT_ID || null;
}

export async function collectLimits(trigger: LimitsTrigger): Promise<LimitsSnapshot> {
  const live = await Promise.all([groq(), supabase(), blob(), posthog(), telegram()]);
  const [groqLimits, supabaseLimits, blobLimits, posthogLimits, telegramLimits] = live;
  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    trigger,
    deployment: currentDeployment(),
    commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || null,
    catalogCheckedAt: CATALOG_CHECKED_AT,
    services: [
      groqLimits,
      gemini(),
      vercel(),
      blobLimits,
      supabaseLimits,
      resend(),
      posthogLimits,
      telegramLimits,
      youtube(),
      github(),
      ownLimits(),
    ],
  };
}
