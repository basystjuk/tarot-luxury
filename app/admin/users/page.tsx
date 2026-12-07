"use client";

/**
 * Admin users: list with search + pagination, per-user detail (profile,
 * notification prefs, card pulls, notifications sent), a personal Telegram
 * message to one user, and access: block with a reason the admin types,
 * unblock, delete (owner, 2026-12-05).
 */

import { useCallback, useEffect, useState } from "react";
import { Ban, ChevronLeft, Search, Send, Trash2, Users } from "lucide-react";
import { adminFetch, responseError } from "@/components/admin/admin-fetch";
import { formatDateTime } from "@/components/admin/format";
import { Badge, Button, Card, EmptyState, Notice, PageHeader, Skeleton, TextAreaField, useConfirm, useToast } from "@/components/admin/ui";
import { BLOCK_REASON_MAX, blockNoticePlain, cleanBlockReason } from "@/lib/account/block-notice";
import type { NotifPrefKey } from "@/lib/notifications/prefs";
import { CABINET_TEXTS } from "@/app/[lang]/account/_texts";
import { cn } from "@/lib/utils";
import { isTelegramLoginEmail, shownEmail } from "@/lib/auth/telegram-login-shared";

interface UserRow {
  id: string;
  email: string | null;
  display_name: string | null;
  full_name: string | null;
  birth_date: string | null;
  birth_time: string | null;
  /** «Точний час не знаю» (migration 0009): birth_time then holds 12:00. */
  birth_time_unknown?: boolean | null;
  birth_place: string | null;
  /** Migration 0009: set while the admin keeps the account blocked. */
  blocked_at?: string | null;
  blocked_reason?: string | null;
  telegram_username: string | null;
  telegram_chat_id: number | null;
  subscribed_to_channel: boolean;
  natal_moon_lon: number | null;
  created_at: string;
  updated_at: string;
  stats?: { cards: number; notifications: number };
}
interface UserDetail {
  profile: UserRow;
  prefs: Record<string, boolean | string> | null;
  tarot_history: { id: string; day: string; card_index: number; reversed: boolean; question: string | null; reading: { meaning: string; advice?: string; affirmation?: string } | null }[];
  notifications: { id: string; kind: string; key: string; sent_at: string }[];
}

const PAGE = 50;
const MSG_MAX = 4000;
const SIGNS = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"];
const moonSign = (lon: number | null) =>
  lon == null ? "—" : `${SIGNS[Math.floor((((lon % 360) + 360) % 360) / 30)]} ${Math.floor((((lon % 30) + 30) % 30))}°`;
/** An account made by signing in with Telegram has a placeholder address: Telegram instead. */
const loginOf = (u: UserRow): string | null =>
  isTelegramLoginEmail(u.email) ? (u.telegram_username ? `Telegram · @${u.telegram_username}` : "Вхід через Telegram") : u.email;
const nameOf = (u: UserRow) =>
  u.display_name || u.full_name || shownEmail(u.email) || (u.telegram_username ? `@${u.telegram_username}` : "Без імені");
/** Settings by the names the person sees on the account page. */
const PREFS = CABINET_TEXTS.uk.prefs;
const prefLabel = (key: string) => (key in PREFS ? PREFS[key as NotifPrefKey].label : key);
/** The send log's kinds: the cron names them after the settings. */
const KIND_LABELS: Record<string, string> = {
  ellen_manual: "Особисте повідомлення",
  account_blocked: "Причина блокування",
  eclipse: PREFS.eclipse_alerts.label,
  moon_phase_peak: PREFS.moon_phase_peaks.label,
};
const kindLabel = (kind: string) => KIND_LABELS[kind] ?? prefLabel(kind);
const birthTimeOf = (u: UserRow) =>
  u.birth_time_unknown ? "невідомий (карти — на 12:00)" : u.birth_time ? u.birth_time.slice(0, 5) : "—";

/**
 * Blocking, unblocking, deleting. A block keeps the account and its data:
 * the person can sign in, read the reason and delete the profile, but not
 * change anything or get notifications (lib/account/blocked.ts). Deleting
 * removes everything; the same email can sign up again as a new account.
 */
function AccessCard({ user, onChanged, onDeleted }: { user: UserRow; onChanged: () => void; onDeleted: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<"block" | "unblock" | "delete" | null>(null);
  const blocked = Boolean(user.blocked_at);
  const linked = Boolean(user.telegram_chat_id);
  const clean = cleanBlockReason(reason);

  const block = async () => {
    if (!clean) return;
    const ok = await confirm({
      title: "Заблокувати акаунт?",
      description: (
        <div className="space-y-3">
          <p>
            {nameOf(user)} не зможе змінювати дані в кабінеті й не отримуватиме сповіщень. Причину побачить у кабінеті;
            переглянути свої дані й видалити профіль зможе.
          </p>
          {linked ? (
            <>
              <p>У Telegram прийде повідомлення:</p>
              <p className="whitespace-pre-wrap rounded-xl bg-[var(--cream-100)] p-3 text-[var(--warm-700)]">{blockNoticePlain(clean)}</p>
            </>
          ) : (
            <p>Telegram не підключено: причину людина побачить лише в кабінеті.</p>
          )}
        </div>
      ),
      confirmLabel: "Заблокувати",
      tone: "danger",
    });
    if (!ok) return;
    setBusy("block");
    try {
      const res = await adminFetch(`/api/admin/users/${user.id}/block`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: clean }),
      });
      if (!res.ok) throw new Error(await responseError(res));
      const j: { telegram?: "sent" | "failed" | "not_linked" | "not_configured" } = await res.json();
      setReason("");
      if (j.telegram === "failed" || j.telegram === "not_configured") {
        toast({ tone: "danger", title: "Заблоковано, але Telegram не доставив причину", description: "Людина побачить її в кабінеті. Можна написати їй нижче, у «Персональне повідомлення»." });
      } else {
        toast({ title: "Акаунт заблоковано", description: j.telegram === "sent" ? "Причину надіслано в Telegram." : "Причину видно в кабінеті." });
      }
      onChanged();
    } catch (e) {
      toast({ tone: "danger", title: "Не заблоковано", description: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  };

  const unblock = async () => {
    const ok = await confirm({
      title: "Розблокувати акаунт?",
      description: `${nameOf(user)} знову зможе змінювати дані й отримувати сповіщення. Повідомлення не надсилається: за потреби напишіть у «Персональне повідомлення».`,
      confirmLabel: "Розблокувати",
      tone: "primary",
    });
    if (!ok) return;
    setBusy("unblock");
    try {
      const res = await adminFetch(`/api/admin/users/${user.id}/block`, { method: "DELETE" });
      if (!res.ok) throw new Error(await responseError(res));
      toast({ title: "Акаунт розблоковано" });
      onChanged();
    } catch (e) {
      toast({ tone: "danger", title: "Не розблоковано", description: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: "Видалити акаунт назавжди?",
      description: (
        <div className="space-y-2">
          <p>
            Буде видалено: вхід{loginOf(user) ? ` (${loginOf(user)})` : ""}, профіль і натальні дані, журнал карт дня, налаштування
            й журнал сповіщень. Бот більше не писатиме.
          </p>
          <p>Скасувати не можна. Людині нічого не надсилається.</p>
          <p>З тим самим email можна зареєструватися знову — як новий порожній акаунт. Щоб закрити доступ, але зберегти дані, — заблокуйте.</p>
        </div>
      ),
      confirmLabel: "Видалити назавжди",
      tone: "danger",
    });
    if (!ok) return;
    setBusy("delete");
    try {
      const res = await adminFetch(`/api/admin/users/${user.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(await responseError(res));
      toast({ title: "Акаунт видалено" });
      onDeleted();
    } catch (e) {
      toast({ tone: "danger", title: "Не видалено", description: e instanceof Error ? e.message : String(e) });
      setBusy(null);
    }
  };

  return (
    <Card title="Доступ до акаунта">
      {blocked ? (
        <div className="space-y-3">
          <p className="text-sm">
            <Badge tone="danger">Заблоковано</Badge>
            <span className="ml-2 text-[var(--muted)]">з {formatDateTime(user.blocked_at!)}</span>
          </p>
          {user.blocked_reason && (
            <div>
              <p className="text-xs text-[var(--muted)]">Причина</p>
              <p className="mt-1 whitespace-pre-wrap rounded-xl bg-[var(--cream-100)] p-3 text-sm">{user.blocked_reason}</p>
            </div>
          )}
          <Button variant="secondary" onClick={() => void unblock()} loading={busy === "unblock"} disabled={busy !== null}>
            Розблокувати
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <TextAreaField
            label="Причина блокування"
            value={reason}
            onChange={(v) => setReason(v.slice(0, BLOCK_REASON_MAX))}
            placeholder="Наприклад: образливі повідомлення"
            rows={3}
            maxLength={BLOCK_REASON_MAX}
            hint={
              linked
                ? "Людина побачить її в кабінеті й отримає в Telegram. Текст повідомлення покажемо перед підтвердженням."
                : "Людина побачить її в кабінеті. Telegram не підключено."
            }
          />
          <Button variant="danger" onClick={() => void block()} loading={busy === "block"} disabled={!clean || busy !== null}>
            {busy !== "block" && <Ban size={16} aria-hidden />} Заблокувати
          </Button>
        </div>
      )}

      <div className="mt-5 border-t border-[var(--sand-100)] pt-4">
        <p className="text-sm text-[var(--muted)]">Видалення стирає акаунт і всі його дані назавжди.</p>
        <Button variant="ghost" className="mt-2 text-[var(--danger)] hover:text-[var(--danger)]" onClick={() => void remove()}
                loading={busy === "delete"} disabled={busy !== null}>
          {busy !== "delete" && <Trash2 size={16} aria-hidden />} Видалити акаунт
        </Button>
      </div>
    </Card>
  );
}

function SendMessage({ user }: { user: UserRow }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  if (!user.telegram_chat_id) {
    return <p className="text-sm text-[var(--muted)]">Користувач не підключив Telegram-бота — написати не можна.</p>;
  }

  const send = async () => {
    const ok = await confirm({
      title: "Надіслати повідомлення?",
      description: `${nameOf(user)} отримає його в Telegram від «✦ Ellen». Скасувати після відправки не можна.`,
      confirmLabel: "Надіслати",
      tone: "primary",
    });
    if (!ok) return;
    setSending(true);
    try {
      const res = await adminFetch(`/api/admin/users/${user.id}/send-message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.trim() }),
      });
      const j = res.ok ? await res.json() : null;
      if (!res.ok || !j?.sent) throw new Error(res.ok ? "Telegram не прийняв повідомлення" : await responseError(res));
      setText("");
      toast({ title: "Повідомлення надіслано" });
    } catch (e) {
      toast({ tone: "danger", title: "Не надіслано", description: e instanceof Error ? e.message : String(e) });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-3">
      <TextAreaField
        label="Текст повідомлення"
        value={text}
        onChange={(v) => setText(v.slice(0, MSG_MAX))}
        placeholder="Привіт! Хотіла нагадати про нашу зустріч…"
        rows={4}
        maxLength={MSG_MAX}
        hint="Звичайний текст. Повідомлення прийде з підписом «✦ Ellen»."
      />
      <Button onClick={() => void send()} loading={sending} disabled={!text.trim()}>
        {!sending && <Send size={16} aria-hidden />} Надіслати в Telegram
      </Button>
    </div>
  );
}

function Detail({ id, onBack, onChanged, onDeleted }: { id: string; onBack: () => void; onChanged: () => void; onDeleted: () => void }) {
  const [data, setData] = useState<UserDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Bumped after a block or unblock: reads the profile again.
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => {
    setVersion((v) => v + 1);
    onChanged();
  }, [onChanged]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await adminFetch(`/api/admin/users/${id}`);
        if (!res.ok) throw new Error(await responseError(res));
        const j = await res.json();
        if (!cancelled) setData(j);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, version]);

  const back = (
    <Button variant="ghost" size="sm" onClick={onBack} className="mb-3 lg:hidden">
      <ChevronLeft size={16} aria-hidden /> До списку
    </Button>
  );
  if (error) return <>{back}<Notice tone="danger" title="Не вдалося відкрити профіль">{error}</Notice></>;
  if (!data) return <>{back}<Skeleton className="h-64" /></>;

  const p = data.profile;
  return (
    <div className="space-y-4">
      {back}
      <Card title={nameOf(p)} description={loginOf(p) ?? undefined}
            actions={p.blocked_at ? <Badge tone="danger">Заблоковано</Badge> : undefined}>
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          {[
            ["Повне імʼя", p.full_name || "—"],
            ["Дата народження", p.birth_date || "—"],
            ["Час народження", birthTimeOf(p)],
            ["Місце народження", p.birth_place || "—"],
            ["Натальний Місяць", moonSign(p.natal_moon_lon)],
            ["Telegram", p.telegram_username ? `@${p.telegram_username}` : p.telegram_chat_id ? "підключено" : "—"],
            ["На каналі", p.subscribed_to_channel ? "так" : "ні"],
            ["Зареєстровано", formatDateTime(p.created_at)],
            ["Оновлено", formatDateTime(p.updated_at)],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs text-[var(--muted)]">{k}</dt>
              <dd className="mt-0.5">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <AccessCard key={`${p.id}-${p.blocked_at ?? ""}`} user={p} onChanged={refresh} onDeleted={onDeleted} />

      <Card title="Персональне повідомлення">
        <SendMessage user={p} />
      </Card>

      {data.prefs && (
        <Card title="Налаштування сповіщень">
          <ul className="grid gap-2 text-sm sm:grid-cols-2">
            {Object.entries(data.prefs)
              .filter(([k]) => k !== "user_id" && k !== "updated_at")
              .map(([k, v]) => (
                <li key={k} className="flex items-center justify-between gap-3 rounded-lg bg-[var(--cream-100)] px-3 py-2">
                  <span className="truncate text-[var(--warm-600)]">{prefLabel(k)}</span>
                  <Badge tone={v === true ? "success" : "muted"}>{v === true ? "увімк." : v === false ? "вимк." : String(v)}</Badge>
                </li>
              ))}
          </ul>
        </Card>
      )}

      <Card title={`Карти дня (${data.tarot_history.length})`}>
        {data.tarot_history.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">Ще жодної карти.</p>
        ) : (
          <ul className="divide-y divide-[var(--sand-100)] text-sm">
            {data.tarot_history.map((h) => (
              <li key={h.id} className="py-2">
                <span className="text-[var(--muted)]">{h.day}</span> · карта №{h.card_index}
                {h.reversed && <Badge tone="muted" className="ml-2">перевернута</Badge>}
                {h.question && <p className="mt-1 italic text-[var(--muted)]">«{h.question}»</p>}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title={`Надіслані сповіщення (${data.notifications.length})`}>
        {data.notifications.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">Ще нічого не надсилали.</p>
        ) : (
          <ul className="divide-y divide-[var(--sand-100)] text-sm">
            {data.notifications.map((n) => (
              <li key={n.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span><strong className="font-medium">{kindLabel(n.kind)}</strong> · <span className="text-[var(--muted)]">{n.key}</span></span>
                <span className="text-[var(--muted)]">{formatDateTime(n.sent_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export default function UsersPage() {
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [users, setUsers] = useState<UserRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const load = useCallback(async (q: string, from: number) => {
    try {
      const params = new URLSearchParams({ limit: String(PAGE), offset: String(from) });
      if (q.trim()) params.set("q", q.trim());
      const res = await adminFetch(`/api/admin/users?${params}`);
      if (!res.ok) throw new Error(await responseError(res));
      const j = await res.json();
      setUsers(j.users ?? []);
      setTotal(j.total ?? 0);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setUsers([]);
      setTotal(0);
    }
  }, []);

  // After a block, unblock or delete: the list shows the change.
  const reload = useCallback(() => void load(query, offset), [load, query, offset]);

  // Search as you type (after a short pause) and on page change.
  useEffect(() => {
    const t = setTimeout(() => void load(query, offset), query ? 400 : 0);
    return () => clearTimeout(t);
  }, [query, offset, load]);

  const from = total === 0 ? 0 : offset + 1;
  const to = Math.min(offset + PAGE, total);

  return (
    <>
      <PageHeader title="Користувачі" description={total ? `Усього зареєстровано: ${total}` : "Зареєстровані користувачі сайту."} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,360px)_1fr] lg:gap-6">
        <div className={cn(selected && "hidden lg:block")}>
          <Card className="p-3 sm:p-3">
            <label htmlFor="user-search" className="sr-only">Пошук користувачів</label>
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--sand-400)]" aria-hidden />
              <input
                id="user-search"
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setOffset(0);
                }}
                placeholder="Email, імʼя або @telegram"
                className="w-full rounded-xl border border-[var(--sand-200)] bg-white py-2.5 pl-9 pr-3 text-base focus:border-[var(--sand-400)] focus:outline-none focus:ring-2 focus:ring-[var(--gold-400)]/40 sm:text-sm"
              />
            </div>

            {error && <Notice tone="danger" className="mt-3">{error}</Notice>}

            {users === null ? (
              <div className="mt-3 space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14" />)}</div>
            ) : users.length === 0 && !error ? (
              <div className="mt-3">
                <EmptyState icon={<Users size={28} />} title={query ? `Нікого не знайдено за «${query}»` : "Користувачів ще немає"} />
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-[var(--sand-100)]">
                {users.map((u) => (
                  <li key={u.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(u.id)}
                      aria-current={selected === u.id ? "true" : undefined}
                      className={cn(
                        "flex min-h-14 w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-[var(--cream-100)]",
                        selected === u.id && "bg-[var(--sand-100)]",
                      )}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{nameOf(u)}</span>
                        <span className="block truncate text-xs text-[var(--muted)]">{loginOf(u)}</span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        {u.blocked_at && <Badge tone="danger">Блок</Badge>}
                        {u.telegram_chat_id && <Badge tone="success">TG</Badge>}
                        <span className="text-[11px] text-[var(--muted)]">{formatDateTime(u.created_at).split(",")[0]}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {total > PAGE && (
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--sand-100)] pt-3 text-sm">
                <Button variant="ghost" size="sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>
                  Назад
                </Button>
                <span className="text-[var(--muted)]">{from}–{to} з {total}</span>
                <Button variant="ghost" size="sm" disabled={offset + PAGE >= total} onClick={() => setOffset(offset + PAGE)}>
                  Далі
                </Button>
              </div>
            )}
          </Card>
        </div>

        <div className={cn("min-w-0", !selected && "hidden lg:block")}>
          {selected ? (
            <Detail key={selected} id={selected} onBack={() => setSelected(null)} onChanged={reload}
                    onDeleted={() => { setSelected(null); reload(); }} />
          ) : (
            <EmptyState icon={<Users size={32} />} title="Оберіть користувача">
              Деталі профілю, налаштування сповіщень, історія карт і персональне повідомлення.
            </EmptyState>
          )}
        </div>
      </div>
    </>
  );
}
