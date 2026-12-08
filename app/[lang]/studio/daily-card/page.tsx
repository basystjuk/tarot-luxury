"use client";

/**
 * Daily Card — full Phase A overhaul.
 *
 * What changed from the previous version:
 *   1. Cryptographically-secure draw (`drawCard()` via crypto.getRandomValues).
 *   2. Reversed cards — 50% probability when the toggle is on (default).
 *   3. Optional "What troubles you?" question, woven into the AI reading.
 *   4. Canonical RWS meanings drive both the AI context and the text shown
 *      whenever there is no personal reading: daily limit, AI down, network
 *      error. They exist in uk/ru/en (lib/data/tarot-canon), so a drawn card
 *      always has a description.
 *   5. "Already opened today" state shows the full reading as a festive
 *      moment, not an error.
 *   6. "Ask for clarification" — second AI pass on the same card (separate
 *      daily quota). Replaces a "new card" button which would have broken
 *      the one-card-per-day ritual.
 *   7. Arcana / suit-element explanation block under the card.
 *   8. Local journal of the last 30 days with prune warning + per-day PNG.
 *   9. Card of the Week block (Monday 00:00 Kyiv).
 *  10. PNG share of today's reading.
 */

import { useState, useRef, useEffect, useLayoutEffect, useCallback } from "react";
import Image from "next/image";
import { Sparkles, Share2, HelpCircle } from "lucide-react";
import AnimatedSection from "@/components/ui/AnimatedSection";
import GoldDivider from "@/components/ui/GoldDivider";
import { useLanguage } from "@/hooks/useLanguage";
import { TAROT_CARDS, getCardName, drawCard } from "@/lib/data/tarot-cards";
import { TODAY_HINT_STYLE_ID } from "./_today-hint";
import { canonReading } from "@/lib/data/tarot-canon";
import { useCanon } from "@/hooks/useCanon";
import { ArcanaInfo } from "./_arcana-info";
import { HistoryView } from "./_history-view";
import { WeeklyCard } from "./_weekly-card";
import {
  getKyivDay, getEntry, saveEntry, validReading, type HistoryEntry, type HistoryReading,
} from "./_history";
import { saveToAccount, syncAccountJournal } from "./_account-journal";
import { shareElementAsPng } from "@/lib/share/png-share";
import { track } from "@/lib/analytics/posthog";

type Step = "form" | "breathing" | "reading" | "result";

const RITUAL_MS = 3000;
const CARD_W  = 200;
const CARD_H  = 352;
const FLIP_MS = 800;
/** How long the card lies face up before the page moves on to its text. */
const REVEAL_HOLD_MS = 1200;

/** The server gives up after 25 s; a little more for the road. */
const READING_TIMEOUT_MS = 30_000;

/**
 * Why there is no personal reading and the classic meaning is shown instead:
 * opened — restored from today's journal · limit — today's readings of the network are used up ·
 * down — the AI did not answer · network — the request did not get through.
 */
type ClassicReason = "opened" | "limit" | "down" | "network";

/** What came back for the card: a personal reading, or why the classic meaning is shown. */
type Outcome = { kind: "ai"; text: HistoryReading } | { kind: Exclude<ClassicReason, "opened"> };

/** Track separately whether we've consumed today's clarify quota client-side. */
function clarifyKey(day: string): string {
  return `ellen-soul:tarot-clarify:${day}`;
}

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

/** The person asked for less motion: the card does not turn and the page does not glide. */
function prefersCalm(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

/** Where content stops under the fixed header and, in the snow days, the garland (globals.css). */
function underHeaderPx(): number {
  const root = document.documentElement;
  const raw = getComputedStyle(root).getPropertyValue("--under-header").trim();
  const value = parseFloat(raw);
  if (!Number.isFinite(value)) return 80;
  return raw.endsWith("rem") ? value * parseFloat(getComputedStyle(root).fontSize) : value;
}

/**
 * Scrolls at once, past the page-wide `scroll-behavior: smooth` of globals.css. Switching that
 * off on <html> for the call works in every browser, also in those that reject `behavior: "instant"`.
 */
function scrollAtOnce(scroll: () => void): void {
  const root = document.documentElement;
  const before = root.style.scrollBehavior;
  root.style.scrollBehavior = "auto";
  scroll();
  root.style.scrollBehavior = before;
}

/** Calls `done` once the page has stopped scrolling, or after 2.5 s. Returns a cancel. */
function afterScrollSettles(done: () => void): () => void {
  let quiet = 0;
  let limit = 0;
  const cancel = () => {
    window.removeEventListener("scroll", onScroll);
    window.clearTimeout(quiet);
    window.clearTimeout(limit);
  };
  const finish = () => { cancel(); done(); };
  function onScroll() {
    window.clearTimeout(quiet);
    quiet = window.setTimeout(finish, 160);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  quiet = window.setTimeout(finish, 160);
  limit = window.setTimeout(finish, 2500);
  return cancel;
}

export default function DailyCardPage() {
  const { language } = useLanguage();
  const isRu = language === "ru";
  const isEn = language === "en";
  const lang: "uk" | "ru" | "en" = isRu ? "ru" : isEn ? "en" : "uk";

  // ── Form state ───────────────────────────────────────────────────────────
  const [step, setStep]               = useState<Step>("form");
  const [flipped, setFlipped]         = useState(false);
  const canon = useCanon(language);
  const [reading, setReading]         = useState<HistoryReading | null>(null);
  const [classic, setClassic]         = useState<ClassicReason | null>(null);
  const [question, setQuestion]       = useState("");
  const [withReversed, setWithReversed] = useState(true);
  const [reversed, setReversed]       = useState(false);
  /** The card lies face up and still: now its name may show. */
  const [revealed, setRevealed]       = useState(false);
  /** Turn the card without the animation: a restored card, or less motion asked for. */
  const [noTurn, setNoTurn]           = useState(false);
  /**
   * Height of the ritual space that takes the form's place above the card, px; null = no
   * space. It keeps the form's height until the page has moved on to the text, so nothing
   * above the card changes size while it turns (BACKLOG W9).
   */
  const [ritualH, setRitualH]         = useState<number | null>(null);
  /** The card has turned and its text is still on the way. */
  const [waiting, setWaiting]         = useState(false);
  const [retrying, setRetrying]       = useState(false);

  // Today's card lives in a ref so the closure inside the flip animation
  // doesn't lose it between renders.
  const chosenCardRef = useRef<typeof TAROT_CARDS[0] | null>(null);
  /** Kyiv day of the card on the page: the day a retried reading belongs to. */
  const drawDayRef = useRef<string | null>(null);
  const calmRef = useRef(false);

  const formRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const breathRef = useRef<HTMLDivElement>(null);
  /**
   * Where the card stood on screen before a change above it. The layout effect below puts
   * it back by scrolling, so the card stays still in every browser: Safari had no scroll
   * anchoring before 2026, and Chrome's depends on where the page happens to be scrolled.
   */
  const holdRef = useRef<number | null>(null);
  /** A scroll to make once the coming render is on screen. */
  const scrollRef = useRef<"ritual" | "result" | null>(null);
  const cancelSettleRef = useRef<(() => void) | null>(null);

  // ── Clarify state ────────────────────────────────────────────────────────
  const [clarifyOpen, setClarifyOpen]       = useState(false);
  const [clarifyText, setClarifyText]       = useState("");
  const [clarifyResult, setClarifyResult]   = useState("");
  const [clarifyLoading, setClarifyLoading] = useState(false);
  const [clarifyError, setClarifyError]     = useState("");
  const [clarifyUsed, setClarifyUsed]       = useState(false);

  // History refresh counter — bump after a new save so the HistoryView reloads.
  const [historyRefresh, setHistoryRefresh] = useState(0);

  // Result ref — used both for scroll-to-result and PNG share.
  const resultRef = useRef<HTMLDivElement>(null);

  // ── Mount: restore today's entry if any ──────────────────────────────────
  // `hold`: keep the card where it stands on screen. Not needed before the first paint.
  const restoreEntry = useCallback((entry: HistoryEntry, hold = true) => {
    chosenCardRef.current = TAROT_CARDS[entry.cardIndex];
    drawDayRef.current = entry.day;
    setReversed(entry.reversed);
    setQuestion(entry.question ?? "");
    if (entry.reading) setReading(entry.reading);
    else setClassic("opened");
    // Today's card is already known: it lies face up at once, without turning again.
    if (hold) holdRef.current = cardRef.current?.getBoundingClientRect().top ?? null;
    setNoTurn(true);
    setFlipped(true);
    setRevealed(true);
    setStep("result");
  }, []);

  // Before the first paint: today's card lies on the table at once, and the style of the
  // head script (_today-hint.ts) goes away in the same pass. The form never shows (W24).
  useLayoutEffect(() => {
    const day = getKyivDay();
    const entry = getEntry(day);
    if (entry) restoreEntry(entry, false);
    document.getElementById(TODAY_HINT_STYLE_ID)?.remove();
    // Clarify quota — restore from per-day key
    try {
      setClarifyUsed(window.localStorage.getItem(clarifyKey(day)) === "1");
    } catch { /* */ }

    // Signed in: the journal of the account, from every device. Today's card
    // drawn on another device shows here as well, unless a draw has begun.
    let alive = true;
    syncAccountJournal().then((list) => {
      if (!alive || !list) return;
      setHistoryRefresh(n => n + 1);
      if (chosenCardRef.current) return;
      const today = list.find(e => e.day === getKyivDay());
      if (today) restoreEntry(today);
    });
    return () => { alive = false; };
  }, [restoreEntry]);

  // ── i18n helper ──────────────────────────────────────────────────────────
  function t(key: string): string {
    const dict: Record<string, [string, string, string]> = {
      tag:        ["Таро", "Таро", "Tarot"],
      title:      ["Карта дня", "Карта дня", "Card of the Day"],
      subtitle:   ["Персональне передбачення", "Персональное предсказание", "Your Personal Reading"],
      hint:       ["Зосередься на питанні, зроби вдих — і відкрий карту",
                   "Сосредоточься на вопросе, сделай вдох — и открой карту",
                   "Focus on your question, breathe — and reveal the card"],
      breath:     ["Зроби глибокий вдих… Подумай про своє питання…",
                   "Сделай глубокий вдох… Подумай о своём вопросе…",
                   "Take a deep breath… Hold your question in your heart…"],
      reveal:     ["Відкрити карту дня", "Открыть карту дня", "Reveal my card"],
      loading:    ["Зірки читають твою карту…", "Звёзды читают твою карту…", "The stars are reading your card…"],
      meanLbl:    ["Значення", "Значение", "Meaning"],
      adviceLbl:  ["Порада", "Совет", "Advice"],
      affLbl:     ["Афірмація", "Аффирмация", "Affirmation"],
      tomorrow:   ["Нова карта відкриється для тебе вже завтра ✨",
                   "Новая карта откроется для тебя уже завтра ✨",
                   "A new card opens for you tomorrow ✨"],
      why_opened: ["Твоя карта на сьогодні вже відкрита.", "Твоя карта на сегодня уже открыта.", "Your card for today is already open."],
      why_limit:  ["Особисті тлумачення для твоєї мережі на сьогодні закінчились. Тож ось класичне значення твоєї карти.",
                   "Личные толкования для твоей сети на сегодня закончились. Поэтому вот классическое значение твоей карты.",
                   "Today's personal readings for your network have run out. So here is the classic meaning of your card."],
      why_down:   ["Особисте тлумачення зараз не відкривається. Ось класичне значення твоєї карти.",
                   "Личное толкование сейчас не открывается. Вот классическое значение твоей карты.",
                   "The personal reading is not opening right now. Here is the classic meaning of your card."],
      why_network:["Зʼєднання перервалось. Ось класичне значення твоєї карти, а особисте тлумачення можна спробувати відкрити ще раз.",
                   "Соединение прервалось. Вот классическое значение твоей карты, а личное толкование можно попробовать открыть ещё раз.",
                   "The connection was interrupted. Here is the classic meaning of your card; you can try to open the personal reading again."],
      retry:      ["Спробувати ще раз", "Попробовать ещё раз", "Try again"],
      qLabel:     ["Що тебе турбує? (опційно)", "Что тебя беспокоит? (опционально)", "What troubles you? (optional)"],
      qPh:        ["Сформулюй питання — або залиш порожнім для загального читання",
                   "Сформулируй вопрос — или оставь пустым для общего чтения",
                   "Frame the question — or leave blank for a general reading"],
      reversedLbl:["Враховувати перевернуті карти", "Учитывать перевёрнутые карты", "Include reversed cards"],
      reversedHint:["У класичному RWS 50% карт випадає перевернутими — це інша грань значення.",
                    "В классическом RWS 50% карт выпадает перевёрнутыми — это другая грань значения.",
                    "In classical RWS 50% of cards land reversed — that's another facet of meaning."],
      reversedTag:["перевернута", "перевёрнута", "reversed"],
      clarify:    ["Запитати уточнення", "Спросить уточнение", "Ask for clarification"],
      clarifyPh:  ["Що саме хочеш зрозуміти глибше?",
                   "Что именно хочешь понять глубже?",
                   "What do you want to understand more deeply?"],
      clarifySend:["Отримати відповідь", "Получить ответ", "Get the answer"],
      clarifyUsed:["Сьогодні ти вже отримав/-ла уточнення. Повертайся завтра ✨",
                   "Сегодня ты уже получил/-а уточнение. Возвращайся завтра ✨",
                   "You've already asked for a clarification today. Come back tomorrow ✨"],
      clarifyErr: ["Не вдалось отримати уточнення. Спробуй пізніше.",
                   "Не удалось получить уточнение. Попробуй позже.",
                   "Could not get the clarification. Try again later."],
      sharePng:   ["Зберегти як зображення", "Сохранить как изображение", "Save as image"],
      shareDone:  ["Готово ✨", "Готово ✨", "Done ✨"],
      shareErr:   ["Не вдалось зберегти", "Не удалось сохранить", "Could not save"],
      yourQ:      ["Твоє питання", "Твой вопрос", "Your question"],
    };
    const row = dict[key] ?? ["", "", ""];
    return isRu ? row[1] : isEn ? row[2] : row[0];
  }

  // ── Keeping the card still, and the scrolls of the ritual ───────────────
  // Runs after every render, before the browser paints it.
  useLayoutEffect(() => {
    const before = holdRef.current;
    holdRef.current = null;
    if (before !== null && cardRef.current) {
      const moved = cardRef.current.getBoundingClientRect().top - before;
      if (Math.abs(moved) >= 1) scrollAtOnce(() => window.scrollTo(window.scrollX, window.scrollY + moved));
    }

    const next = scrollRef.current;
    scrollRef.current = null;
    if (next === "ritual") {
      // The breathing and the whole card come into view, under the header and the garland.
      const breath = breathRef.current;
      const cardEl = cardRef.current;
      if (!breath || !cardEl) return;
      const top = breath.getBoundingClientRect().top;
      const bottom = cardEl.getBoundingClientRect().bottom;
      const roomTop = underHeaderPx() + 12;
      const roomBottom = window.innerHeight - 12;
      let by = 0;
      if (bottom - top > roomBottom - roomTop) by = bottom - roomBottom; // too tall: the card first
      else if (top < roomTop) by = top - roomTop;
      else if (bottom > roomBottom) by = bottom - roomBottom;
      if (Math.abs(by) < 1) return;
      if (calmRef.current) scrollAtOnce(() => window.scrollTo(window.scrollX, window.scrollY + by));
      else window.scrollTo({ top: window.scrollY + by, behavior: "smooth" });
    } else if (next === "result") {
      const target = resultRef.current;
      if (!target) return;
      if (calmRef.current) scrollAtOnce(() => target.scrollIntoView({ block: "start" }));
      else target.scrollIntoView({ behavior: "smooth", block: "start" });
      // Once the page stands still, the ritual space is above the screen: fold it, and the
      // layout effect keeps the view where it is.
      cancelSettleRef.current?.();
      cancelSettleRef.current = afterScrollSettles(() => {
        cancelSettleRef.current = null;
        holdRef.current = cardRef.current?.getBoundingClientRect().top ?? null;
        setRitualH(null);
      });
    }
  });

  // While the ritual space is there, the browser's own scroll anchoring stays off, so that
  // it and the layout effect above never move the page twice.
  const ritualOn = ritualH !== null;
  useEffect(() => {
    if (!ritualOn) return;
    const root = document.documentElement;
    const before = root.style.overflowAnchor;
    root.style.overflowAnchor = "none";
    return () => { root.style.overflowAnchor = before; };
  }, [ritualOn]);

  useEffect(() => () => cancelSettleRef.current?.(), []);

  // ── Reading: request, journal, outcome ──────────────────────────────────
  async function requestReading(card: typeof TAROT_CARDS[0], cardReversed: boolean, userQuestion: string): Promise<Outcome> {
    const arcanaType = card.suit === "major" ? "major" : "minor";
    const suitElement =
      card.suit === "wands" ? "Fire" :
      card.suit === "cups" ? "Water" :
      card.suit === "swords" ? "Air" :
      card.suit === "pentacles" ? "Earth" : "";
    try {
      const res = await fetch("/api/tarot-reading", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cardName: card.nameEn,
          language,
          arcanaType,
          suitElement,
          reversed: cardReversed,
          userQuestion,
        }),
        // Safari before 16 has no AbortSignal.timeout.
        signal: typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(READING_TIMEOUT_MS) : undefined,
      });
      const data = await res.json().catch(() => null);
      const text = res.ok && data?.source !== "canon" ? validReading(data) : null;
      if (text) return { kind: "ai", text };
      return { kind: res.status === 429 ? "limit" : "down" };
    } catch {
      return { kind: "network" };
    }
  }

  function rememberDay(day: string, card: typeof TAROT_CARDS[0], cardReversed: boolean, userQuestion: string, text: HistoryReading | null) {
    const entry: HistoryEntry = {
      day, cardIndex: card.index, reversed: cardReversed,
      question: userQuestion || undefined, reading: text, drawnAt: new Date().toISOString(),
    };
    saveEntry(entry);
    void saveToAccount(entry);
  }

  function applyOutcome(outcome: Outcome, day: string, card: typeof TAROT_CARDS[0], cardReversed: boolean, userQuestion: string) {
    if (outcome.kind === "ai") {
      setReading(outcome.text);
      setClassic(null);
      rememberDay(day, card, cardReversed, userQuestion, outcome.text);
    } else {
      setClassic(outcome.kind);
    }
    track("daily_card_reading", { source: outcome.kind, lang });
    setHistoryRefresh(n => n + 1);
  }

  // ── Main draw: breathing, turn, text ────────────────────────────────────
  async function handleReveal() {
    // One card a day: a second tap, or a card already restored, changes nothing.
    if (chosenCardRef.current) return;
    const day = getKyivDay();
    drawDayRef.current = day;
    const calm = prefersCalm();
    calmRef.current = calm;

    const drawn = drawCard(withReversed);
    const card = drawn.card;
    const cardReversed = drawn.reversed;
    chosenCardRef.current = card;
    setReversed(cardReversed);
    setClassic(null);
    track("daily_card_drawn", {
      arcana: card.suit === "major" ? "major" : "minor",
      suit: card.suit,
      reversed: cardReversed,
      has_question: question.trim().length > 0,
    });

    // The card belongs to this day from the moment it is drawn: reloading the
    // page or losing the connection must not deal another one. The journal on
    // the page refreshes only after the flip, so it does not give the card away.
    const trimmedQ = question.trim();
    rememberDay(day, card, cardReversed, trimmedQ, null);

    // The ritual takes the form's place at the form's height: nothing above the card moves.
    holdRef.current = cardRef.current?.getBoundingClientRect().top ?? null;
    setRitualH(formRef.current?.offsetHeight ?? 0);
    setNoTurn(calm);
    setStep("breathing");
    scrollRef.current = "ritual";

    // Asked right away: the reading often arrives while the person is still breathing.
    const pending = requestReading(card, cardReversed, trimmedQ);
    let arrived = false;
    void pending.then(() => { arrived = true; });

    await sleep(RITUAL_MS);
    setFlipped(true);
    if (!calm) await sleep(FLIP_MS + 60);
    setRevealed(true);
    const faceUpAt = Date.now();
    setWaiting(!arrived);
    setStep("reading");

    const outcome = await pending;
    // The card lies face up for a moment before the page moves on to its text.
    const rest = REVEAL_HOLD_MS - (Date.now() - faceUpAt);
    if (rest > 0) await sleep(rest);
    applyOutcome(outcome, day, card, cardReversed, trimmedQ);
    setWaiting(false);
    setStep("result");
    scrollRef.current = "result";
  }

  /** The connection broke: one more try for the personal reading of the same card. */
  async function handleRetry() {
    const card = chosenCardRef.current;
    const day = drawDayRef.current;
    if (!card || !day || retrying) return;
    setRetrying(true);
    const trimmedQ = question.trim();
    applyOutcome(await requestReading(card, reversed, trimmedQ), day, card, reversed, trimmedQ);
    setRetrying(false);
  }

  // ── Clarification flow ───────────────────────────────────────────────────
  async function handleClarify() {
    const card = chosenCardRef.current;
    if (!card || !reading) return;
    if (!clarifyText.trim()) return;
    setClarifyLoading(true);
    setClarifyError("");
    try {
      const res = await fetch("/api/tarot-clarify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cardName: card.nameEn,
          language,
          reversed,
          previousReading: `${reading.meaning}\n\n${reading.advice}\n\n${reading.affirmation}`.trim(),
          userQuestion: clarifyText.trim(),
        }),
      });
      if (res.status === 401) {
        // Anonymous → Phase В gate. Redirect through sign-in with `next` so
        // we land back on this card after authenticating.
        const next = encodeURIComponent(`/${language}/studio/daily-card`);
        window.location.href = `/${language}/account/sign-in?next=${next}`;
        return;
      }
      if (res.status === 429) {
        setClarifyUsed(true);
        setClarifyError(t("clarifyUsed"));
      } else if (!res.ok) {
        setClarifyError(t("clarifyErr"));
      } else {
        const data = await res.json();
        if (data.error) {
          setClarifyError(t("clarifyErr"));
        } else {
          setClarifyResult(data.clarification ?? "");
          setClarifyUsed(true);
          try { window.localStorage.setItem(clarifyKey(getKyivDay()), "1"); } catch { /* */ }
          if (card) {
            track("daily_card_clarify_used", {
              arcana: card.suit === "major" ? "major" : "minor",
              suit: card.suit,
              reversed,
            });
          }
        }
      }
    } catch {
      setClarifyError(t("clarifyErr"));
    } finally {
      setClarifyLoading(false);
    }
  }

  // ── PNG share ────────────────────────────────────────────────────────────
  const [shareStatus, setShareStatus] = useState<"idle" | "saving" | "done" | "error">("idle");
  async function handleShare() {
    if (!resultRef.current) return;
    setShareStatus("saving");
    try {
      const day = getKyivDay();
      await shareElementAsPng(resultRef.current, { filename: `ellen-soul-card-${day}`, scale: 2 });
      setShareStatus("done");
      track("daily_card_pdf_shared", { from: "current" });
      setTimeout(() => setShareStatus("idle"), 2400);
    } catch (e) {
      console.error("share error:", e);
      setShareStatus("error");
      setTimeout(() => setShareStatus("idle"), 2400);
    }
  }

  /** Per-history-entry download — used by HistoryView. */
  const handleHistoryDownload = useCallback(async (entry: HistoryEntry) => {
    // Escape any value that flows into innerHTML below. The frame is appended
    // to the DOM (for html2canvas), so an `<img onerror>` in a stored question
    // or AI reading would otherwise execute. Self-only, but cheap to close.
    const esc = (s: string) =>
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
       .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    // Render a temporary off-screen capture frame for the chosen entry.
    const card = TAROT_CARDS[entry.cardIndex];
    const classicText = entry.reading ? null : canon?.(card.nameEn, entry.reversed) ?? null;
    const text = entry.reading ?? (classicText ? canonReading(classicText) : null);
    const frame = document.createElement("div");
    frame.style.cssText = "position:fixed; left:-9999px; top:0; width:480px; padding:32px; background:#FDFBF7; font-family:var(--font-cormorant), serif; color:#1C1512;";
    frame.innerHTML = `
      <div style="text-align:center">
        <p style="font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#C4A97A">${esc(entry.day)}</p>
        <h2 style="font-size:28px;margin:8px 0 16px;color:#1C1512;font-weight:500">${esc(getCardName(card, language))}${entry.reversed ? ` <span style='font-size:14px;color:#7A6A58;font-style:italic'>(${esc(t("reversedTag"))})</span>` : ""}</h2>
        ${entry.question ? `<p style="font-style:italic;color:#7A6A58;font-size:14px;margin-bottom:12px">"${esc(entry.question)}"</p>` : ""}
      </div>
      ${text ? `
        <div style="margin-top:16px;padding:16px;border:1px solid rgba(196,169,122,0.3);border-radius:12px;background:rgba(196,169,122,0.06)">
          <p style="color:#5C4530;font-size:14px;line-height:1.6;font-family:system-ui,sans-serif">${esc(text.meaning)}</p>
          ${text.advice ? `<p style="color:#5C4530;font-size:14px;line-height:1.6;margin-top:12px;font-family:system-ui,sans-serif">${esc(text.advice)}</p>` : ""}
          ${text.affirmation ? `<p style="color:#B8883A;font-size:16px;line-height:1.6;margin-top:14px;font-style:italic">"${esc(text.affirmation)}"</p>` : ""}
        </div>
      ` : ""}
      <p style="text-align:center;margin-top:18px;color:#C4A97A;font-size:10px;letter-spacing:0.2em;text-transform:uppercase">Ellen Soul · ellen-soul.com</p>
    `;
    document.body.appendChild(frame);
    try {
      await shareElementAsPng(frame, { filename: `ellen-soul-card-${entry.day}`, scale: 2 });
    } catch (e) { console.error("history download error:", e); }
    document.body.removeChild(frame);
  }, [language, canon]);

  // ── Render helpers ───────────────────────────────────────────────────────
  const card = chosenCardRef.current;
  const classicText = card ? canon?.(card.nameEn, reversed) ?? null : null;

  const flipCard = (
    <div ref={cardRef} className="daily-card-flip" style={{ perspective: "1200px", width: CARD_W, flexShrink: 0 }}>
      <div
        style={{
          position: "relative",
          width: CARD_W, height: CARD_H,
          transformStyle: "preserve-3d",
          transition: noTurn ? "none" : `transform ${FLIP_MS}ms cubic-bezier(0.4,0,0.2,1)`,
          transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
        }}
      >
        {/* Back face */}
        <div
          style={{
            position: "absolute", inset: 0,
            borderRadius: 16, overflow: "hidden",
            border: "4px solid #C4A97A",
            boxShadow: "0 20px 60px rgba(0,0,0,0.28), 0 0 0 1px rgba(196,169,122,0.18)",
            backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden",
          }}
        >
          <div style={{
            width: "100%", height: "100%",
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between",
            padding: "24px 16px",
            background: "linear-gradient(160deg,#4A2E08 0%,#7A5018 20%,#C4A250 50%,#7A5018 80%,#4A2E08 100%)",
          }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, width: "100%" }}>
              <div style={{ width: "76%", borderTop: "2px solid rgba(255,238,180,0.65)" }} />
              <div style={{ width: "52%", borderTop: "1px solid rgba(255,238,180,0.4)" }} />
            </div>
            <div style={{ textAlign: "center" }}>
              <div style={{
                width: 64, height: 64, borderRadius: "50%",
                background: "rgba(0,0,0,0.18)", border: "2px solid rgba(255,238,180,0.55)",
                display: "flex", alignItems: "center", justifyContent: "center",
                margin: "0 auto 14px",
              }}>
                <span style={{ color: "#FFF8E7", fontSize: 30 }}>✦</span>
              </div>
              <p style={{ color: "rgba(255,240,190,0.88)", fontSize: 9, letterSpacing: "0.32em", textTransform: "uppercase", fontWeight: 500 }}>
                Ellen Soul
              </p>
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, width: "100%" }}>
              <div style={{ width: "52%", borderBottom: "1px solid rgba(255,238,180,0.4)" }} />
              <div style={{ width: "76%", borderBottom: "2px solid rgba(255,238,180,0.65)" }} />
            </div>
          </div>
        </div>

        {/* Front face — rotated 180° if drawn reversed */}
        {card && (
          <div
            style={{
              position: "absolute", inset: 0,
              borderRadius: 16, overflow: "hidden",
              border: "4px solid #C4A97A",
              boxShadow: "0 20px 60px rgba(0,0,0,0.32)",
              backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden",
              transform: "rotateY(180deg)",
              background: "#F5F0E8",
            }}
          >
            <div style={{
              position: "relative",
              width: "100%", height: "100%",
              transform: reversed ? "rotate(180deg)" : "none",
              transition: "transform 600ms ease",
            }}>
              <Image src={card.image} alt={card.nameEn} fill className="object-contain" sizes="200px" priority />
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <section className="pt-36 pb-16 bg-[#FDFBF7] relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_50%_0%,rgba(196,169,122,0.1),transparent)]" />
        <div className="relative max-w-3xl mx-auto px-6 text-center">
          <AnimatedSection>
            <span className="tag mb-6 inline-block">{t("tag")}</span>
            <h1
              className="text-[clamp(2.5rem,5vw,4.5rem)] text-[#1C1512] mb-4 leading-[1.06]"
              style={{ fontFamily: "var(--font-cormorant)", fontWeight: 400 }}
            >
              {t("title")}
            </h1>
            <p className="text-[#C4A97A] tracking-wide text-lg">{t("subtitle")}</p>
          </AnimatedSection>
        </div>
      </section>

      <GoldDivider />

      <section className="section-padding bg-[#FDFBF7]">
        <div className="max-w-3xl mx-auto px-6">
          <div className="flex flex-col items-center gap-8">

            {/* ── Form (pre-flip) ── */}
            {step === "form" && (
              <AnimatedSection className="daily-card-form">
                <div ref={formRef} className="card-luxury w-full max-w-xl mx-auto space-y-5">
                  <p className="text-[#7A6A58] text-sm text-center tracking-wide italic">{t("hint")}</p>

                  <div>
                    <label htmlFor="dc-question" className="field-label">
                      {t("qLabel")}
                    </label>
                    <textarea
                      id="dc-question"
                      value={question}
                      onChange={e => setQuestion(e.target.value.slice(0, 240))}
                      placeholder={t("qPh")}
                      rows={3}
                      // The Ukrainian hint takes 4 lines on 320px screens: 4 rows there.
                      className="input-luxury w-full resize-none max-[339px]:min-h-[8.75rem]"
                      maxLength={240}
                    />
                  </div>

                  <div className="flex items-start justify-between gap-3 pt-1">
                    <div className="flex-1 min-w-0">
                      <label htmlFor="withReversed" className="text-sm text-[#5C4530] cursor-pointer block">
                        {t("reversedLbl")}
                      </label>
                      <p className="field-hint mt-1">{t("reversedHint")}</p>
                    </div>
                    <button
                      type="button"
                      id="withReversed"
                      onClick={() => setWithReversed(v => !v)}
                      aria-pressed={withReversed}
                      className={`relative w-11 h-6 rounded-full transition-colors flex-shrink-0 ${withReversed ? "bg-[#B8883A]" : "bg-[rgba(196,169,122,0.3)]"}`}
                    >
                      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${withReversed ? "translate-x-5" : ""}`} />
                    </button>
                  </div>
                </div>
              </AnimatedSection>
            )}

            {/* ── Ritual space: the form's place and height, from the tap until the page is at the text ── */}
            {ritualH !== null && (
              <div className="w-full flex flex-col items-center justify-end" style={{ minHeight: ritualH }}>
                {step === "breathing" && (
                  <div ref={breathRef} className="flex flex-col items-center gap-5 px-4 text-center daily-card-breath">
                    <div className="daily-card-breath-orb" aria-hidden="true">
                      <span className="daily-card-breath-orb-glyph">✦</span>
                    </div>
                    <p
                      className="text-[#7A6A58] italic max-w-sm tracking-wide"
                      style={{ fontFamily: "var(--font-cormorant)", fontSize: "1.15rem", lineHeight: 1.55 }}
                    >
                      {t("breath")}
                    </p>
                  </div>
                )}
                {waiting && (
                  <div role="status" className="flex items-center gap-3 px-4 text-[#B8883A] daily-card-breath">
                    <svg className="motion-safe:animate-spin w-5 h-5 flex-shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 00-8 8h4z" />
                    </svg>
                    <p className="text-sm italic">{t("loading")}</p>
                  </div>
                )}
              </div>
            )}

            {/* ── Card visual ── */}
            {flipCard}

            {/* ── Card name + reversed tag: only once the card has turned ── */}
            {card && revealed && (
              <div className="flex flex-col items-center gap-2 daily-card-fade">
                <div className="flex items-center gap-3 px-6 py-2.5 rounded-full" style={{ border: "1.5px solid #C4A97A" }}>
                  <span className="text-[#C4A97A] text-xs">✦</span>
                  <p className="text-[#1C1512] text-xs tracking-[0.18em] uppercase font-medium">{getCardName(card, language)}</p>
                  <span className="text-[#C4A97A] text-xs">✦</span>
                </div>
                {reversed && (
                  <p className="text-[10px] text-[#B8883A] italic tracking-[0.2em] uppercase">
                    ({t("reversedTag")})
                  </p>
                )}
              </div>
            )}

            {/* ── Reveal button ── */}
            {step === "form" && (
              <button type="button" onClick={handleReveal} className="btn-primary justify-center daily-card-reveal">
                <Sparkles size={16} />
                {t("reveal")}
              </button>
            )}

            {/* ── Result ── */}
            {step === "result" && card && (
              <div ref={resultRef} className="w-full flex flex-col items-center gap-6 scroll-mt-[calc(var(--under-header)_+_1rem)]">
                <ArcanaInfo card={card} language={language} />

                {/* User's question, echoed back as part of the moment */}
                {question.trim() && (
                  <div className="w-full max-w-xl mx-auto p-4 rounded-xl bg-[rgba(196,169,122,0.06)] border border-[rgba(196,169,122,0.18)] text-center">
                    <p className="text-[10px] text-[#C4A97A] tracking-widest uppercase mb-1">{t("yourQ")}</p>
                    <p className="text-sm italic text-[#5C4530] leading-relaxed" style={{ fontFamily: "var(--font-cormorant)" }}>
                      &ldquo;{question.trim()}&rdquo;
                    </p>
                  </div>
                )}

                {reading ? (
                  <>
                    <div className="w-full grid grid-cols-1 md:grid-cols-3 gap-5">
                      <div className="p-6 rounded-2xl bg-[rgba(196,169,122,0.08)] border border-[rgba(196,169,122,0.15)]">
                        <p className="text-[11px] text-[#C4A97A] tracking-widest uppercase mb-4 text-center underline underline-offset-4">{t("meanLbl")}</p>
                        <p className="text-[#5C4530] text-sm leading-relaxed">{reading.meaning}</p>
                      </div>
                      {reading.advice && (
                        <div className="p-6 rounded-2xl bg-[rgba(196,169,122,0.05)] border border-[rgba(196,169,122,0.12)]">
                          <p className="text-[11px] text-[#C4A97A] tracking-widest uppercase mb-4 text-center underline underline-offset-4">{t("adviceLbl")}</p>
                          <p className="text-[#5C4530] text-sm leading-relaxed">{reading.advice}</p>
                        </div>
                      )}
                      {reading.affirmation && (
                        <div className="p-6 rounded-2xl border" style={{ background: "linear-gradient(135deg, #F2DCD0 0%, #E8C7B9 100%)", borderColor: "rgba(196,150,135,0.4)" }}>
                          <p className="text-[11px] tracking-widest uppercase mb-4 text-center underline underline-offset-4" style={{ color: "#7A4636" }}>{t("affLbl")}</p>
                          <p className="italic" style={{ fontFamily: "var(--font-cormorant)", fontSize: "1.05rem", lineHeight: 1.6, color: "#3A2418" }}>
                            &ldquo;{reading.affirmation}&rdquo;
                          </p>
                        </div>
                      )}
                    </div>
                  </>
                ) : classic ? (
                  // No personal reading: the classic RWS meaning in the page
                  // language, as a real moment rather than an error.
                  <div className="w-full max-w-xl mx-auto space-y-4">
                    <div className="p-4 rounded-2xl bg-[rgba(196,169,122,0.08)] border border-[rgba(196,169,122,0.2)] text-center">
                      <p className="text-sm text-[#7A6A58] italic">{t(`why_${classic}`)}</p>
                      {classic === "network" && (retrying ? (
                        <div role="status" className="mt-4 flex items-center justify-center gap-3 text-[#B8883A]">
                          <svg className="motion-safe:animate-spin w-5 h-5 flex-shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 00-8 8h4z" />
                          </svg>
                          <p className="text-sm italic">{t("loading")}</p>
                        </div>
                      ) : (
                        <button type="button" onClick={handleRetry} className="btn-outline mt-4 justify-center">
                          <Sparkles size={16} />
                          {t("retry")}
                        </button>
                      ))}
                    </div>
                    {classicText && (
                      <>
                        <div className="p-6 rounded-2xl bg-[rgba(196,169,122,0.06)] border border-[rgba(196,169,122,0.15)]">
                          <p className="text-[11px] text-[#C4A97A] tracking-widest uppercase mb-3">{t("meanLbl")}</p>
                          <p className="text-[#5C4530] leading-relaxed italic" style={{ fontFamily: "var(--font-cormorant)", fontSize: "1.15rem" }}>
                            {classicText.core}
                          </p>
                          <p className="text-[#5C4530] text-sm leading-relaxed mt-3">
                            {classicText.psychology}
                          </p>
                        </div>
                        <div className="p-6 rounded-2xl bg-[rgba(196,169,122,0.05)] border border-[rgba(196,169,122,0.12)]">
                          <p className="text-[11px] text-[#C4A97A] tracking-widest uppercase mb-3">{t("adviceLbl")}</p>
                          <p className="text-[#5C4530] text-sm leading-relaxed">{classicText.advice}</p>
                        </div>
                      </>
                    )}
                  </div>
                ) : null}

                {/* Share + clarify actions — only when we have content worth acting on */}
                {(reading || (classic && classicText)) && (
                  <div className="w-full max-w-xl mx-auto flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleShare}
                      disabled={shareStatus === "saving"}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[rgba(196,169,122,0.4)] text-sm text-[#5C4530] hover:bg-[rgba(196,169,122,0.08)] transition-colors"
                    >
                      {shareStatus === "saving" ? (
                        <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 00-8 8h4z" /></svg>
                      ) : shareStatus === "done" ? (
                        <span>✨</span>
                      ) : (
                        <Share2 size={14} />
                      )}
                      {shareStatus === "done" ? t("shareDone") : shareStatus === "error" ? t("shareErr") : t("sharePng")}
                    </button>

                    {reading && (
                      <button
                        type="button"
                        onClick={() => setClarifyOpen(o => !o)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[rgba(196,169,122,0.4)] text-sm text-[#5C4530] hover:bg-[rgba(196,169,122,0.08)] transition-colors"
                      >
                        <HelpCircle size={14} />
                        {t("clarify")}
                      </button>
                    )}
                  </div>
                )}

                {/* Clarify panel — collapsible */}
                {clarifyOpen && reading && (
                  <div className="w-full max-w-xl mx-auto card-luxury space-y-4">
                    {clarifyUsed && !clarifyResult ? (
                      <p className="text-sm text-[#7A6A58] italic text-center">{t("clarifyUsed")}</p>
                    ) : !clarifyResult ? (
                      <>
                        <textarea
                          value={clarifyText}
                          onChange={e => setClarifyText(e.target.value.slice(0, 240))}
                          placeholder={t("clarifyPh")}
                          rows={2}
                          // The English hint takes 3 lines on 320px screens: 3 rows there.
                          className="input-luxury w-full resize-none max-[339px]:min-h-[7.1rem]"
                          maxLength={240}
                        />
                        <button
                          type="button"
                          onClick={handleClarify}
                          disabled={clarifyLoading || !clarifyText.trim()}
                          className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {clarifyLoading ? (isRu ? "Думаю…" : isEn ? "Thinking…" : "Думаю…") : t("clarifySend")}
                        </button>
                        {clarifyError && <p role="alert" className="field-error text-center">{clarifyError}</p>}
                      </>
                    ) : (
                      <div className="space-y-3">
                        <p className="text-[10px] text-[#C4A97A] tracking-widest uppercase">
                          {isRu ? "Уточнение" : isEn ? "Clarification" : "Уточнення"}
                        </p>
                        <p className="text-sm text-[#5C4530] leading-relaxed whitespace-pre-wrap">{clarifyResult}</p>
                      </div>
                    )}
                  </div>
                )}

                {(reading || classicText) && <p className="text-[#C4A97A] text-sm text-center tracking-wide">{t("tomorrow")}</p>}
              </div>
            )}

            {/* ── Weekly card block ── */}
            <div className="w-full mt-8">
              <WeeklyCard language={language} />
            </div>

            {/* ── History journal ── */}
            <div className="w-full mt-4">
              <HistoryView
                language={language}
                refreshToken={historyRefresh}
                onDownload={handleHistoryDownload}
              />
            </div>

          </div>
        </div>
      </section>
    </>
  );
}
