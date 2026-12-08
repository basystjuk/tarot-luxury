"use client";

/**
 * «Вхід на сайт» in the admin settings (owner 2026-12-07): whether each way to
 * sign in works, and the one fix the owner can make from here — telling
 * Telegram to pass the bot's «Увійти на сайт» button to the site.
 * The rest is set up in Supabase (docs: _os/2_STANDARDS/SECURITY.md).
 */

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { CircleCheck, CircleHelp, RefreshCw, TriangleAlert } from "lucide-react";
import { adminFetch, responseError } from "./admin-fetch";
import { Button, Card, Notice, Skeleton, useToast } from "./ui";

type Status = {
  telegram: { configured: boolean; table: boolean | null; buttons: boolean | null };
  google: boolean | null;
  email: boolean | null;
};

function Row({ ok, title, children, action }: { ok: boolean | null; title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <li className="flex items-start gap-3 py-3">
      {ok === true ? (
        <CircleCheck size={18} className="mt-0.5 shrink-0 text-[var(--success)]" aria-label="Працює" />
      ) : ok === false ? (
        <TriangleAlert size={18} className="mt-0.5 shrink-0 text-[var(--danger)]" aria-label="Не працює" />
      ) : (
        <CircleHelp size={18} className="mt-0.5 shrink-0 text-[var(--muted)]" aria-label="Не вдалося перевірити" />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{title}</p>
        <div className="text-xs text-[var(--muted)]">{children}</div>
        {action && <div className="mt-2">{action}</div>}
      </div>
    </li>
  );
}

export function SignInStatusCard() {
  const toast = useToast();
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fixing, setFixing] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await adminFetch("/api/admin/sign-in-status");
      if (!r.ok) throw new Error(await responseError(r));
      setStatus((await r.json()) as Status);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void load();
  }, [load]);

  const fixButtons = async () => {
    setFixing(true);
    try {
      const r = await adminFetch("/api/admin/setup-telegram-webhook", { method: "POST" });
      const j = (await r.json().catch(() => ({}))) as { configured?: boolean; error?: string };
      if (!r.ok || !j.configured) throw new Error(j.error ?? (await responseError(r)));
      toast({ title: "Бот оновлено", description: "Кнопка «Увійти на сайт» тепер доходить до сайту." });
      setStatus(null);
      await load();
    } catch (e) {
      toast({ tone: "danger", title: "Не вдалося оновити бота", description: e instanceof Error ? e.message : String(e) });
    } finally {
      setFixing(false);
    }
  };

  const tg = status?.telegram;
  return (
    <Card
      title="Вхід на сайт"
      description="Три способи входу в кабінет. Кнопка способу зʼявляється на сайті, лише коли він працює."
      actions={
        <Button size="sm" variant="secondary" onClick={() => { setStatus(null); void load(); }} loading={!status && !error}>
          {(status || error) && <RefreshCw size={14} aria-hidden />} Перевірити
        </Button>
      }
    >
      {error ? (
        <Notice tone="danger">Стан не отримано: {error}</Notice>
      ) : !status || !tg ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>
      ) : (
        <ul className="divide-y divide-[var(--sand-100)]">
          <Row ok={!tg.configured || tg.table === false || tg.buttons === false ? false : tg.table && tg.buttons ? true : null}
               title="Telegram"
               action={tg.configured && tg.buttons === false ? (
                 <Button size="sm" onClick={fixButtons} loading={fixing}>Оновити підключення бота</Button>
               ) : undefined}>
            {!tg.configured ? (
              <>Немає ключів бота на сервері (Vercel): TELEGRAM_BOT_TOKEN, TELEGRAM_BOT_USERNAME, TELEGRAM_WEBHOOK_SECRET.</>
            ) : tg.table === false ? (
              <>Не застосовано міграцію 0011 у Supabase — кнопки Telegram на сайті поки немає.</>
            ) : tg.buttons === false ? (
              <>Бот не передає сайту натискання кнопки «Увійти на сайт». Натисніть «Оновити підключення бота».</>
            ) : tg.table === null || tg.buttons === null ? (
              <>Не вдалося перевірити бота або базу. Спробуйте «Перевірити» ще раз.</>
            ) : (
              <>Працює: людина підтверджує вхід у боті одним дотиком.</>
            )}
          </Row>
          <Row ok={status.google} title="Google">
            {status.google === true
              ? "Увімкнено в Supabase."
              : status.google === false
                ? "Вимкнено в Supabase — кнопки Google на сайті немає."
                : "Не вдалося прочитати налаштування Supabase."}
          </Row>
          <Row ok={status.email} title="Пошта з кодом">
            {status.email === false
              ? "Вимкнено в Supabase — увійти поштою не можна."
              : status.email === true
                ? "Увімкнено: лист із кодом і посиланням надсилає Supabase."
                : "Не вдалося прочитати налаштування Supabase."}
          </Row>
        </ul>
      )}
    </Card>
  );
}
