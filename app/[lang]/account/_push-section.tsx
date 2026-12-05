"use client";

/**
 * Cabinet's "PWA push notifications" section (Phase M12).
 *
 * Independent of the Telegram block — these are browser-native
 * notifications that arrive even when the user isn't subscribed to
 * Telegram. Same daily-cron fans them out alongside the Telegram messages.
 *
 * UX:
 *   - If the browser doesn't support Web Push: show a polite explainer.
 *   - If permission is "default": show "Enable notifications" button.
 *   - If permission is "granted" and we have a subscription registered:
 *     show "Connected" state + "Send test" + "Disable".
 *   - If permission is "denied": tell the user to flip the OS-level toggle.
 */

import { useEffect, useState } from "react";
import { BellRing, Loader2, Check, AlertCircle, BellOff, Send } from "lucide-react";

interface Props { language: string }

type Status = "loading" | "unsupported" | "denied" | "off" | "on";

function urlBase64ToArrayBuffer(base64: string): ArrayBuffer {
  const padding = "=".repeat((4 - base64.length % 4) % 4);
  const base64Url = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64Url);
  const buf = new ArrayBuffer(raw.length);
  const view = new Uint8Array(buf);
  for (let i = 0; i < raw.length; i++) view[i] = raw.charCodeAt(i);
  return buf;
}

const T = {
  uk: {
    section: "Сповіщення в браузері",
    hint: "Сповіщення прямо на екран — навіть без Telegram: ранковий гороскоп, повний і новий Місяць, затемнення.",
    unsupported: "Цей браузер не показує сповіщень від сайтів. Спробуй Chrome, Edge або Safari; на iPhone (iOS 16.4 і новіше) спершу додай сайт на початковий екран.",
    denied: "Сповіщення вимкнено в налаштуваннях браузера. Увімкни їх у системних налаштуваннях, щоб отримувати ранковий гороскоп.",
    enable: "Увімкнути сповіщення",
    enabling: "Запитую дозвіл…",
    on_title: "Сповіщення увімкнено",
    on_hint: "Цей пристрій отримуватиме ранкові сповіщення.",
    test: "Надіслати тестове",
    sending: "Надсилаю…",
    disable: "Вимкнути на цьому пристрої",
    auth_required: "Увійди в кабінет, щоб увімкнути сповіщення.",
    error_generic: "Щось пішло не так. Спробуй ще раз.",
    delivered_ok: "Готово — перевір системні сповіщення.",
  },
  ru: {
    section: "Уведомления в браузере",
    hint: "Уведомления прямо на экран — даже без Telegram: утренний гороскоп, полная и новая Луна, затмения.",
    unsupported: "Этот браузер не показывает уведомлений от сайтов. Попробуй Chrome, Edge или Safari; на iPhone (iOS 16.4 и новее) сначала добавь сайт на экран «Домой».",
    denied: "Уведомления выключены в настройках браузера. Включи их в системных настройках, чтобы получать утренний гороскоп.",
    enable: "Включить уведомления",
    enabling: "Запрашиваю разрешение…",
    on_title: "Уведомления включены",
    on_hint: "Это устройство будет получать утренние уведомления.",
    test: "Отправить тест",
    sending: "Отправляю…",
    disable: "Выключить на этом устройстве",
    auth_required: "Войди в кабинет, чтобы включить уведомления.",
    error_generic: "Что-то пошло не так. Попробуй ещё раз.",
    delivered_ok: "Готово — проверь системные уведомления.",
  },
  en: {
    section: "Browser notifications",
    hint: "Notifications right on your screen — even without Telegram: morning horoscope, full and new Moon, eclipses.",
    unsupported: "This browser doesn't show notifications from websites. Try Chrome, Edge or Safari; on iPhone (iOS 16.4 or later) add the site to your Home Screen first.",
    denied: "Notifications are blocked in browser settings. Enable them in your system settings to receive the morning horoscope.",
    enable: "Enable notifications",
    enabling: "Asking permission…",
    on_title: "Notifications on",
    on_hint: "This device will receive the morning notifications.",
    test: "Send test",
    sending: "Sending…",
    disable: "Disable on this device",
    auth_required: "Sign in to enable notifications.",
    error_generic: "Something went wrong. Try again.",
    delivered_ok: "Done — check your system notifications.",
  },
} as const;

export function PushSection({ language }: Props) {
  const t = T[language as keyof typeof T] ?? T.uk;
  const [status, setStatus] = useState<Status>("loading");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setStatus("unsupported");
      return;
    }
    if (Notification.permission === "denied") {
      setStatus("denied");
      return;
    }
    (async () => {
      try {
        const reg = await navigator.serviceWorker.register("/sw.js");
        const sub = await reg.pushManager.getSubscription();
        setStatus(sub && Notification.permission === "granted" ? "on" : "off");
      } catch (e) {
        console.warn("SW register failed", e);
        setStatus("unsupported");
      }
    })();
  }, []);

  async function enable() {
    setBusy(true); setMsg(null);
    try {
      const reg = await navigator.serviceWorker.ready
        .catch(() => navigator.serviceWorker.register("/sw.js"));
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setStatus(perm === "denied" ? "denied" : "off");
        return;
      }
      const keyRes = await fetch("/api/push/vapid-public-key");
      if (!keyRes.ok) { setMsg(t.error_generic); return; }
      const { key } = await keyRes.json();

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToArrayBuffer(key),
      });

      const saveRes = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub.toJSON() }),
      });
      if (saveRes.status === 401) { setMsg(t.auth_required); await sub.unsubscribe(); return; }
      if (!saveRes.ok) { setMsg(t.error_generic); await sub.unsubscribe(); return; }
      setStatus("on");
    } catch (e) {
      console.error(e);
      setMsg(t.error_generic);
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true); setMsg(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/unsubscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setStatus("off");
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch("/api/push/test", { method: "POST" });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.delivered > 0) setMsg(t.delivered_ok);
      else setMsg(t.error_generic);
    } finally {
      setBusy(false);
    }
  }

  // Inside the profile form: every button here is type="button", or it would save the profile too.
  return (
    <div className="card-luxury space-y-4">
      <div>
        <p className="text-[10px] text-[#C4A97A] tracking-widest uppercase flex items-center gap-1.5">
          <BellRing size={11} /> {t.section}
        </p>
        <p className="text-xs text-[#7A6A58] mt-1 leading-snug">{t.hint}</p>
      </div>

      {status === "loading" && (
        <div className="text-sm text-[#9A8A78] flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
        </div>
      )}

      {status === "unsupported" && (
        <p className="text-sm text-[#5C4530] flex items-start gap-2 leading-snug">
          <AlertCircle className="h-4 w-4 text-[#B8883A] mt-0.5 shrink-0" />
          <span>{t.unsupported}</span>
        </p>
      )}

      {status === "denied" && (
        <p className="text-sm text-[#5C4530] flex items-start gap-2 leading-snug">
          <BellOff className="h-4 w-4 text-[#9A6E28] mt-0.5 shrink-0" />
          <span>{t.denied}</span>
        </p>
      )}

      {status === "off" && (
        <button type="button" onClick={enable} disabled={busy} className="btn-primary text-sm disabled:opacity-60">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellRing className="h-4 w-4" />}
          {busy ? t.enabling : t.enable}
        </button>
      )}

      {status === "on" && (
        <div className="p-4 rounded-xl bg-[rgba(122,170,108,0.10)] border border-[rgba(122,170,108,0.3)]">
          <div className="flex items-start gap-3">
            <Check size={18} className="text-[#3F6A35] flex-shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm text-[#3F6A35] font-medium">{t.on_title}</p>
              <p className="text-xs text-[#5C4530] mt-1">{t.on_hint}</p>
              <div className="mt-2 flex flex-wrap gap-x-5">
                <button type="button" onClick={sendTest} disabled={busy}
                        className="inline-flex items-center gap-2 min-h-[44px] text-xs text-[#B8883A] hover:text-[#7A6A58] disabled:opacity-60">
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  {busy ? t.sending : t.test}
                </button>
                <button type="button" onClick={disable} disabled={busy}
                        className="inline-flex items-center gap-2 min-h-[44px] text-xs text-[#7A6A58] hover:text-[#B8883A] disabled:opacity-60">
                  <BellOff className="h-3.5 w-3.5" />
                  {t.disable}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {msg && <p className="text-xs text-[#7A6A58]">{msg}</p>}
    </div>
  );
}
