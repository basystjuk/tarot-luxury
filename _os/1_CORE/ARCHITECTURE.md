# ARCHITECTURE — технічна архітектура
`v1.0 · 2026-07-06 · owner: Claude(CTO)`

## Стек (факти з репо)
- **Next.js 16** (App Router, `app/[lang]/…` i18n uk/ru/en через middleware) · React 19 · TypeScript strict · Tailwind v4.
- **Supabase:** auth + Postgres (RLS) — profiles, tarot_history, telegram (link-tokens, prefs, send log), notifications, youtube_videos, telegram_login_requests (вхід через бота, 0011; таблицю браузерних підписок прибрано в 0009); `merge_accounts` — злиття двох акаунтів однієї людини (0012). Вхід у кабінет: Telegram, Google, пошта з кодом (`lib/auth/`, ADR-010). Міграції: `supabase/migrations/000N_*.sql`.
- **Vercel:** хостинг + деплой з git + **crons** (`vercel.json`: notifications 05:00 і 06:00 UTC = 08:00 за Києвом улітку й узимку + запасний з GitHub Actions, youtube-sync 01:30; auth через `CRON_SECRET`).
- **AI** — всі інструменти: Gemini (якщо є ключ) → Groq, єдиний вхід `lib/ai/complete.ts` (ADR-009; промпти: `lib/ai-prompts.ts`).
- **Telegram Bot API** — `lib/telegram/bot.ts`; webhook `api/admin/setup-telegram-webhook` + `TELEGRAM_WEBHOOK_SECRET`; канал `t.me/ellen_soul_taro` (бот має бути адміном каналу; `TELEGRAM_CHANNEL_ID` — його числовий id).
- Браузерних пушів немає з 2026-12-05 (R1): `public/sw.js` лише знімає старі підписки. **PostHog (EU)** — аналітика (proxy `/ingest`). **Vercel Blob** — адмін-оверрайди контенту/промптів/галереї.
- Адмінка: `app/admin/*` + `api/admin/*` (users, content, gallery, videos, preview).

## Domain Map (хто від чого залежить)
```
SUPABASE (клієнти: profiles/telegram/history)
   ├─→ кабінет (app/[lang]/account) + інструменти й форма запису: поля профілю беруть з одного місця (lib/account/profile-fields.ts); журнал карти дня (api/account/tarot-history)
   ├─→ нотифікації (cron 04:00 → TG bot, лише налаштування увімкнених інструментів: lib/notifications/prefs.ts)
   └─→ адмінка (users, send-message)
AI (lib/ai/complete.ts + lib/ai-prompts.ts) ─→ усі AI-тули (dreams/moon/numerology/natal/compat)
TELEGRAM (bot.ts) ←→ webhook ←→ link-tokens (кабінет ↔ канал) · вхід через бота (lib/auth/telegram-login.ts) · один чат = один акаунт (lib/telegram/link.ts) · злиття з акаунтом, створеним через Telegram, — після «Так» у боті (lib/account/merge.ts)
BLOB ─→ адмін-оверрайди контенту/промптів
I18N (lib/i18n/translations.ts) ─→ ВЕСЬ UI (3 мови)
DESIGN: tailwind.config.ts + app globals.css (:root токени) ← ДВА джерела, синхронні (див. DESIGN_SYSTEM)
```

## Відомі обмеження / ризики
- **AI-постачальники (Gemini, Groq)** — зовнішня залежність усіх тулів: ліміти, збої, вимкнені моделі → запасні моделі й вбудовані тексти (ADR-009).
- **Supabase free tier** — ⚠ перевірити план і **бекапи БД** (клієнтська база = головний актив; без бекапу = ризик класу GrandKeram-E1).
- Дизайн-токени в 2 місцях (tailwind config + globals.css) → ризик дрейфу; правило синхрону в DESIGN_SYSTEM.
- Next 16 — свіжіший за тренувальні дані асистентів → читати `node_modules/next/dist/docs/` (AGENTS.md).

## Timeline (додавати рядок на зміну)
- 2026-1H: сайт + інструменти + кабінет + TG-інтеграція + пуші + адмінка (до-OS період).
- 2026-07-06: розгорнуто Operating System v1.0 (за образом GrandKeram).
- 2026-12-04: один порядок інструментів для Soul Studio й головної; статистика кожного інструмента (`/admin/stats`); AI через єдиний вхід із запасними моделями; сніг на всіх публічних сторінках (`components/snow/`).
- 2026-12-07: прямий захід на інструмент знову рахується в статистиці (PR #40); «Відвідування сайту» й «Інструменти» — один розділ адмінки «Статистика» з вкладками (`app/admin/stats/`); графік показує будь-яку колонку, а «Разом» таблиці дорівнює плиткам.
- 2026-12-07: вхід у кабінет трьома способами — Telegram (кнопка в боті), Google, пошта з кодом; без окремої реєстрації (ADR-010, міграція 0011, `app/[lang]/account/sign-in/`, `lib/auth/`); у адмінці — картка «Вхід на сайт».
- 2026-12-08: вкладка «Статистика → Заявки» (`/admin/stats/leads`, `lib/analytics/lead-stats.ts`): сайт шле `lead_sent` (заявка дійшла до Еллен) і `contact_click` (перехід до її месенджерів) без особистих даних (PR #46).
