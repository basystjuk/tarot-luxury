"use client";

/**
 * Banana Tarot — жартівливе таро 18+ (без AI).
 *
 * Потік: твоє імʼя + імʼя й вік обранця → вік < 18: «ще рано знати його секрети»
 *   → тасування 3–4 с → переворот карти → банан у реальному масштабі, опис (за віком: звичайний /
 *   65–89 / 90+), довжина й повнота насолоди → друга карта за бажанням (обрізаний чи ні)
 *   → «Спробувати удачу ще раз» (до 3 разів на обранця; повтор карти чи архетипу — «доля»,
 *   три різні архетипи — вибір серцем) → ще на одного / подрузі / зберегти.
 *   3-й різний обранець — «богиня», з 7-го — «Ненаситна» і колекція (пропозиція зберегти).
 *
 * Тасування: реалістичні шанси × особистий відбиток обранця (до ±30% на архетип: імʼя 10%, вік 5%,
 * країна 60%, система 25%) → криптовипадковість. Регіон для другої карти — за країною/часовим поясом.
 * Логіка — lib/banana-tarot (база base.json правиться вручну), памʼять — localStorage + копія в cookie
 * від сервера (/api/banana-keep, 400 днів: Safari стирає localStorage після 7 днів без візиту).
 * Колода й сорочка — спільні з «Картою дня» (lib/tarot/deck.ts, components/tarot; W34): памʼять
 * тримає лише номери карт, тож збережені обранці показуються вже новою колодою.
 * Імена й вік не йдуть ні на сервер, ні в аналітику.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Download, Gem, RotateCcw, Sparkles, UserPlus, Users, Volume2, VolumeX } from "lucide-react";
import Image from "next/image";
import AnimatedSection from "@/components/ui/AnimatedSection";
import GoldDivider from "@/components/ui/GoldDivider";
import { useLanguage } from "@/hooks/useLanguage";
import { useProfile } from "@/hooks/useProfile";
import { firstNameOf } from "@/lib/account/profile-fields";
import { INSTAGRAM_HANDLE, InstagramIcon, SOCIAL_LINKS, TelegramIcon, TikTokIcon, YouTubeIcon } from "@/components/ui/SocialIcons";
import { TAROT_CARDS, getCardName } from "@/lib/data/tarot-cards";
import { cardFace } from "@/lib/tarot/deck";
import { CardFace } from "@/components/tarot/CardFace";
import { CoverPicker } from "@/components/tarot/CoverPicker";
import { useDeckCover } from "@/hooks/useDeckCover";
import { track } from "@/lib/analytics/posthog";
import {
  BANANA_BASE,
  ageTier,
  drawCard2,
  drawRetryCard,
  drawSizeCard,
  fateKind,
  needsHeartChoice,
  personalTilt,
  secureRandom,
} from "@/lib/banana-tarot";
import type { AgeTier, BananaCard, FateKind, ImprintInput } from "@/lib/banana-tarot/types";
import { card2Copy, cardCopy, fill, formatCm, getBananaTexts, type BananaTexts, type Lang } from "@/lib/banana-tarot/texts";
import { frameWidthCm, photoSizeCm, photoSrc } from "@/lib/banana-tarot/photos";
import { detectRegion } from "@/lib/banana-tarot/geo";
import {
  COLLECTION_AT,
  MAX_ATTEMPTS,
  STORAGE_KEY,
  collection,
  currentCard,
  decodeBackup,
  encodeBackup,
  getGuy,
  girlKey,
  guyKey,
  guysCount,
  mergeStores,
  normalizeName,
  parseStore,
  recordCard2,
  recordChoice,
  recordDraw,
  serializeStore,
  type BananaStore,
  type Card2Pick,
} from "@/lib/banana-tarot/session";
import { BananaSpecimen, CelebrationOverlay, ShuffleDeck, TarotFlipCard, Upright } from "./_ui";
import { playUnderageJingle } from "./_jingle";
import { renderCollection, renderStory, type StoryInput } from "./_story";
import { saveImage } from "@/lib/share/save-image";

const TOOL = "banana-tarot";
const SHUFFLE_MS = 3400;
const SHUFFLE_MS_REDUCED = 1400;
const CARD2_SHUFFLE_MS = 1600;
const FLIP_MS = 800;
const SCALE_CM = 5;
const COLLECTION_ROWS = 12;
const MUTE_KEY = "ellen-soul:banana-tarot:mute";

const FRAME_CM = frameWidthCm(BANANA_BASE.cards);
const CARD_BY_INDEX = new Map(BANANA_BASE.cards.map((c) => [c.index, c]));
const TYPE_NAME_UK = new Map(BANANA_BASE.types.map((t) => [t.code, t.nameUk]));
const ARCHETYPE_LABEL_UK = new Map(BANANA_BASE.archetypes.map((a) => [a.key, a.labelUk]));

type Step = "form" | "underage" | "shuffle" | "result";
type Card2State = "ask" | "shuffling" | "shown" | "declined";
type SaveState = "idle" | "saving" | "done" | "error";
type Overlay = null | "goddess" | "insatiable";
type FieldError = "" | "girl" | "guy" | "age";

/** Що зараз на екрані результату. */
interface View {
  girl: string;
  guy: string;
  girlName: string;
  guyName: string;
  guyAge: number;
  /** Карти обранця за спробами. */
  draws: number[];
  /** Обрана серцем (після трьох різних); інакше поточна — остання. */
  chosen: number | null;
  /** Дані для відбитка: імʼя, вік і країна обранця (система додає нову випадкову частку на кожну спробу). */
  imprint: ImprintInput;
  card2: Card2Pick | null;
  /** Дівчина знову ввела того самого обранця — показуємо збережене. */
  repeat: boolean;
  /** Різних обранців у дівчини. */
  guys: number;
}

function loadStore(): BananaStore {
  try {
    return parseStore(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return parseStore(null);
  }
}

function writeLocal(store: BananaStore): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, serializeStore(store));
  } catch {
    /* приватний режим / переповнено — гра працює й без памʼяті */
  }
}

function saveStore(store: BananaStore): void {
  writeLocal(store);
  backupSoon(store);
}

// ── Копія памʼяті в cookie (≥ 6 міс навіть на iPhone; див. app/api/banana-keep/route.ts) ──
const BACKUP_URL = "/api/banana-keep";
let backupTimer: number | null = null;

/** Надіслати стислу копію: сервер поверне її в cookie на 400 днів (кожне збереження продовжує строк). */
function backupSoon(store: BananaStore): void {
  if (backupTimer !== null) window.clearTimeout(backupTimer);
  backupTimer = window.setTimeout(() => {
    backupTimer = null;
    fetch(BACKUP_URL, {
      method: "POST",
      body: encodeBackup(store),
      headers: { "Content-Type": "text/plain" },
      credentials: "same-origin",
    }).catch(() => {});
  }, 400);
}

/** Під час відкриття: дістати копію з cookie й обʼєднати з localStorage (Safari міг його стерти). */
async function restoreBackup(): Promise<void> {
  try {
    const res = await fetch(BACKUP_URL, { cache: "no-store", credentials: "same-origin" });
    if (!res.ok) return;
    const { backup } = (await res.json()) as { backup?: string | null };
    const local = loadStore();
    const merged = backup ? mergeStores(local, decodeBackup(backup)) : local;
    if (Object.keys(merged.girls).length === 0) return;
    if (serializeStore(merged) !== serializeStore(local)) writeLocal(merged);
    backupSoon(merged);
  } catch {
    /* без мережі — працюємо з тим, що є в браузері */
  }
}

/** Підвантажити картинку заздалегідь (під час тасування), щоб переворот показав її одразу. */
function preload(src: string): void {
  const img = new window.Image();
  img.decoding = "async";
  img.src = src;
}

/** Імʼя для показу: як ввели, але з великої літери («андрій» → «Андрій»). */
function displayName(name: string): string {
  const t = name.trim().replace(/\s+/g, " ");
  const [first = "", ...rest] = Array.from(t);
  return first.toLocaleUpperCase("uk") + rest.join("");
}

/** «Архетип · вид» мовою сторінки (назви — у texts/<мова>.json; запасні — українські з бази). */
function typeLine(card: BananaCard, texts: BananaTexts): string {
  const arch = texts.archetypes?.[card.archetype] ?? ARCHETYPE_LABEL_UK.get(card.archetype);
  const type = texts.types?.[card.type] ?? TYPE_NAME_UK.get(card.type);
  return [arch, type].filter(Boolean).join(" · ");
}

function currentRegion(geoCountry: string | null) {
  let tz: string | null = null;
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;
  } catch {
    tz = null;
  }
  return detectRegion(geoCountry, tz, BANANA_BASE.card2.defaultRegion);
}

/** Країна для відбитка: код за IP, інакше регіон за часовим поясом, інакше Україна. */
function countryForImprint(geoCountry: string | null): string {
  return (geoCountry?.trim().toUpperCase() || currentRegion(geoCountry).region).slice(0, 4);
}

function imprintFor(name: string, age: number, geoCountry: string | null): ImprintInput {
  return { name: normalizeName(name), age, country: countryForImprint(geoCountry) };
}

const viewCard = (v: View) => currentCard(v);

function storyInput(view: View, texts: BananaTexts, lang: Lang): StoryInput | null {
  const index = viewCard(view);
  const card = CARD_BY_INDEX.get(index);
  const tarot = TAROT_CARDS[index];
  const size = card ? photoSizeCm(card) : null;
  if (!card || !tarot || !size) return null;
  const ui = texts.ui;
  return {
    tag: `${ui.title} · 18+`,
    title: ui.storyTitle,
    tarotSrc: cardFace(index),
    cardName: getCardName(tarot, lang),
    typeLine: typeLine(card, texts),
    photoSrc: photoSrc(card.photo),
    photoCm: size,
    frameCm: FRAME_CM,
    scaleCm: SCALE_CM,
    scaleLabel: fill(ui.scaleLabel, { n: SCALE_CM }),
    lengthLabel: ui.lengthLabel,
    lengthValue: `${formatCm(card.lengthCm, lang)} ${ui.cm}`,
    thicknessLabel: ui.thicknessLabel,
    thicknessValue: `${formatCm(card.thicknessCm, lang)} ${ui.cm}`,
    description: cardCopy(card, texts, undefined, ageTier(view.guyAge)).description,
    card2Line: view.card2 ? `✦ ${ui.card2Labels[view.card2.status]} ✦` : null,
    instagram: INSTAGRAM_HANDLE,
  };
}

type StoryCache = { key: string; blob: Promise<Blob> } | null;

/**
 * Картинка результату з кешем: та сама карта (і друга карта) → той самий файл.
 * Рендеримо наперед, бо iOS дозволяє системне меню «Поділитися» лише одразу після тапу.
 */
function storyBlob(cache: { current: StoryCache }, view: View, lang: Lang): Promise<Blob> | null {
  const key = `${viewCard(view)}:${view.card2?.status ?? "-"}:${ageTier(view.guyAge)}:${lang}`;
  if (cache.current?.key === key) return cache.current.blob;
  const input = storyInput(view, getBananaTexts(lang), lang);
  if (!input) return null;
  const blob = renderStory(input);
  cache.current = { key, blob };
  blob.catch(() => {
    if (cache.current?.blob === blob) cache.current = null;
  });
  return blob;
}

function collectionBlob(girl: string, texts: BananaTexts, lang: Lang): Promise<Blob> {
  const ui = texts.ui;
  const rows = collection(loadStore(), girl);
  const sum = rows.reduce((acc, r) => acc + (CARD_BY_INDEX.get(r.card)?.lengthCm ?? 0), 0);
  const shown = rows.slice(-COLLECTION_ROWS);
  return renderCollection({
    tag: `${ui.title} · 18+`,
    title: `${ui.insatiableTitle} 🔥`,
    subtitle: ui.collectionTitle,
    frameCm: FRAME_CM,
    rows: shown.map((r) => {
      const card = CARD_BY_INDEX.get(r.card);
      const tarot = TAROT_CARDS[r.card];
      return {
        who: `${r.masked}, ${r.age}`,
        card: tarot ? getCardName(tarot, lang) : "",
        size: card ? `${formatCm(card.lengthCm, lang)} × ${formatCm(card.thicknessCm, lang)} ${ui.cm}` : "",
        photoSrc: card ? photoSrc(card.photo) : "",
        photoCm: (card && photoSizeCm(card)) || { wCm: 0, hCm: 0 },
      };
    }),
    more: rows.length > shown.length ? fill(ui.collectionMore, { n: rows.length - shown.length }) : null,
    total: fill(ui.collectionTotal, { cm: formatCm(sum, lang) }),
    joke: ui.collectionJoke,
    instagram: INSTAGRAM_HANDLE,
  });
}

export default function BananaTarot({ geoCountry }: { geoCountry: string | null }) {
  const { language } = useLanguage();
  const lang: Lang = language === "ru" ? "ru" : language === "en" ? "en" : "uk";
  const texts = getBananaTexts(lang);
  const ui = texts.ui;
  const reduced = useReducedMotion() ?? false;
  const [cover] = useDeckCover();

  const [step, setStep] = useState<Step>("form");
  const [girlName, setGirlName] = useState("");
  const [guyName, setGuyName] = useState("");
  const [guyAge, setGuyAge] = useState("");
  const [error, setError] = useState<FieldError>("");

  // «Твоє імʼя» from the account (owner, 2026-12-05): once, and only into an
  // empty field. «Для подруги» clears it, and it stays clear.
  const { profile } = useProfile();
  const [nameFilled, setNameFilled] = useState(false);
  if (!nameFilled && profile) {
    setNameFilled(true); // set while rendering: React's pattern for state that follows a prop
    const first = firstNameOf(profile).slice(0, 40);
    if (first) setGirlName(v => v || first);
  }
  const [view, setView] = useState<View | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [card2State, setCard2State] = useState<Card2State>("ask");
  const [card2Flipped, setCard2Flipped] = useState(false);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [save, setSave] = useState<SaveState>("idle");
  const [muted, setMuted] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      return false;
    }
  });

  const timers = useRef<number[]>([]);
  const topRef = useRef<HTMLDivElement>(null);
  const girlRef = useRef<HTMLInputElement>(null);
  const guyRef = useRef<HTMLInputElement>(null);
  const ageRef = useRef<HTMLInputElement>(null);
  const storyRef = useRef<StoryCache>(null);

  useEffect(() => {
    void restoreBackup();
    const list = timers.current;
    return () => list.forEach((id) => window.clearTimeout(id));
  }, []);

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  const scrollTop = useCallback(() => {
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" }));
  }, [reduced]);

  const closeOverlay = useCallback(() => setOverlay(null), []);

  // Коли результат на екрані — готуємо картинку у фоні.
  useEffect(() => {
    if (step !== "result" || !flipped || card2State === "shuffling" || !view) return;
    const id = window.setTimeout(() => {
      storyBlob(storyRef, view, lang);
    }, 1200);
    return () => window.clearTimeout(id);
  }, [step, flipped, card2State, view, lang]);

  // ── Дії ─────────────────────────────────────────────────────────────────
  function showDraw(store: BananaStore, base: Omit<View, "draws" | "guys" | "repeat" | "chosen">, card: BananaCard, tier: AgeTier) {
    const r = recordDraw(store, base.girl, base.guy, { name: base.guyName, age: base.guyAge }, card.index, Date.now());
    saveStore(r.store);
    preload(cardFace(card.index));
    preload(photoSrc(card.photo));
    storyRef.current = null;
    setView({ ...base, draws: r.draws, chosen: null, guys: r.guys, repeat: false });
    setFlipped(false);
    setCard2State(base.card2 ? "shown" : "ask");
    setCard2Flipped(Boolean(base.card2));
    setSave("idle");
    setStep("shuffle");
    scrollTop();
    const { region, source } = currentRegion(geoCountry);
    track("banana_drawn", {
      card: card.index,
      archetype: card.archetype,
      type: card.type,
      attempt: r.attempt,
      guys: r.guys,
      age_tier: tier,
      region,
      region_source: source,
      cover,
    });
    const fate = fateKind(r.draws);
    if (fate) track("banana_fate", { kind: fate, attempt: r.attempt });
    const shuffleMs = reduced ? SHUFFLE_MS_REDUCED : SHUFFLE_MS;
    later(() => setStep("result"), shuffleMs);
    later(() => setFlipped(true), shuffleMs + 150);
    const celebrate: Overlay = r.insatiableNow ? "insatiable" : r.goddessNow ? "goddess" : null;
    if (celebrate) {
      later(() => {
        setOverlay(celebrate);
        track(`banana_${celebrate}`, { guys: r.guys });
      }, shuffleMs + FLIP_MS + 1600);
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const gName = displayName(girlName);
    const yName = displayName(guyName);
    if (!gName) {
      setError("girl");
      girlRef.current?.focus();
      return;
    }
    if (!yName) {
      setError("guy");
      guyRef.current?.focus();
      return;
    }
    const age = /^\d{1,3}$/.test(guyAge) ? Number.parseInt(guyAge, 10) : NaN;
    const tier = ageTier(age);
    if (tier === "invalid") {
      setError("age");
      ageRef.current?.focus();
      return;
    }
    setError("");
    if (tier === "underage") {
      setStep("underage");
      if (!muted) playUnderageJingle();
      track("banana_underage");
      scrollTop();
      return;
    }
    const girl = girlKey(gName);
    const guy = guyKey(yName, age);
    const store = loadStore();
    const known = getGuy(store, girl, guy);
    if (known) {
      // Та сама дівчина знову питає про того самого обранця — показуємо, що карти вже сказали.
      storyRef.current = null;
      setView({
        girl,
        guy,
        girlName: gName,
        guyName: yName,
        guyAge: age,
        draws: known.draws,
        chosen: known.chosen,
        imprint: imprintFor(yName, age, geoCountry),
        card2: known.card2,
        repeat: true,
        guys: guysCount(store, girl),
      });
      setFlipped(true);
      setCard2State(known.card2 ? "shown" : "ask");
      setCard2Flipped(Boolean(known.card2));
      setSave("idle");
      setStep("result");
      track("banana_repeat_guy", { attempt: known.draws.length });
      scrollTop();
      return;
    }
    // Реалістичні шанси × відбиток (імʼя 10% + вік 5% + країна 60% + система 25%) → випадковість.
    const imprint = imprintFor(yName, age, geoCountry);
    const card = drawSizeCard(new Set(), secureRandom, BANANA_BASE, personalTilt(imprint));
    if (!card) return;
    showDraw(store, { girl, guy, imprint, girlName: gName, guyName: yName, guyAge: age, card2: null }, card, tier);
  }

  function retryLuck() {
    if (!view || view.draws.length >= MAX_ATTEMPTS) return;
    // Повтор частіше, ніж при звичайному тасуванні — щоб «доля» траплялась (base.draw.retry).
    const card = drawRetryCard(view.draws, secureRandom, BANANA_BASE, personalTilt(view.imprint));
    if (!card) return;
    track("banana_retry", { attempt: view.draws.length + 1 });
    const { girl, guy, imprint, girlName: gName, guyName: yName, guyAge: age, card2 } = view;
    showDraw(loadStore(), { girl, guy, imprint, girlName: gName, guyName: yName, guyAge: age, card2 }, card, ageTier(age));
  }

  function openCard2() {
    if (!view) return;
    const current = viewCard(view);
    let pick = view.card2;
    if (!pick) {
      const drawn = drawCard2(currentRegion(geoCountry).region, current, secureRandom);
      if (!drawn) return;
      pick = { status: drawn.status, card: drawn.card.index };
      saveStore(recordCard2(loadStore(), view.girl, view.guy, pick, Date.now()));
    }
    preload(cardFace(pick.card));
    storyRef.current = null;
    setView({ ...view, card2: pick });
    setCard2Flipped(false);
    setCard2State("shuffling");
    track("banana_card2", { status: pick.status, region: currentRegion(geoCountry).region });
    const ms = reduced ? 700 : CARD2_SHUFFLE_MS;
    later(() => setCard2State("shown"), ms);
    later(() => setCard2Flipped(true), ms + 150);
  }

  function chooseByHeart(index: number) {
    if (!view) return;
    const store = loadStore();
    // Вибір не змінює порядок у колекції — лишаємо попередню мітку активності.
    const at = getGuy(store, view.girl, view.guy)?.at ?? 0;
    saveStore(recordChoice(store, view.girl, view.guy, index, at));
    storyRef.current = null;
    setView({ ...view, chosen: index });
    track("banana_heart_choice", { card: index });
    scrollTop();
  }

  function declineCard2() {
    setCard2State("declined");
    track("banana_card2_declined");
  }

  function resetResult() {
    storyRef.current = null;
    setError("");
    setView(null);
    setFlipped(false);
    setSave("idle");
    setStep("form");
    scrollTop();
  }

  function nextGuy() {
    track("banana_next_guy");
    setGuyName("");
    setGuyAge("");
    resetResult();
    later(() => guyRef.current?.focus({ preventScroll: true }), 500);
  }

  function forFriend() {
    track("banana_friend");
    setGirlName("");
    setGuyName("");
    setGuyAge("");
    resetResult();
    later(() => girlRef.current?.focus({ preventScroll: true }), 500);
  }

  function backToAge() {
    setGuyAge("");
    setStep("form");
    later(() => ageRef.current?.focus(), 50);
  }

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    try {
      window.localStorage.setItem(MUTE_KEY, next ? "1" : "0");
    } catch {
      /* */
    }
    if (!next) playUnderageJingle();
  }

  async function saveBlob(pending: Promise<Blob>, filename: string, kind: "result" | "collection") {
    setSave("saving");
    try {
      const blob = await pending;
      const url = `${window.location.origin}/${lang}/studio/${TOOL}`;
      const res = await saveImage(blob, filename, `${ui.shareText} ${url}`);
      track("banana_save", { kind, result: res });
      if (res === "cancelled") {
        setSave("idle");
        return;
      }
      setSave("done");
    } catch (err) {
      console.error("banana save:", err);
      setSave("error");
    }
    later(() => setSave("idle"), 3600);
  }

  function onSave() {
    const pending = view ? storyBlob(storyRef, view, lang) : null;
    if (pending) void saveBlob(pending, "banana-tarot.png", "result");
  }

  function onSaveCollection() {
    if (!view) return;
    void saveBlob(collectionBlob(view.girl, texts, lang), "banana-tarot-collection.png", "collection");
  }

  // ── Похідні дані для показу ─────────────────────────────────────────────
  const currentIndex = view ? viewCard(view) : null;
  const card = currentIndex !== null ? (CARD_BY_INDEX.get(currentIndex) ?? null) : null;
  const tarot = currentIndex !== null ? TAROT_CARDS[currentIndex] : null;
  const cardName = tarot ? getCardName(tarot, lang) : "";
  const tier: AgeTier = view ? ageTier(view.guyAge) : "adult";
  const copy = card ? cardCopy(card, texts, undefined, tier) : null;
  const card2Tarot = view?.card2 ? TAROT_CARDS[view.card2.card] : null;
  const [retryBefore, retryAfter = ""] = ui.retryLuck.split("{guy}");
  const fate: FateKind | null = view ? fateKind(view.draws) : null;
  const choosing = Boolean(view && view.chosen === null && view.draws.length >= MAX_ATTEMPTS && needsHeartChoice(view.draws));
  const fateText = fate === "triple" ? ui.fateTriple : fate === "same" ? ui.fateSame : fate === "similar" ? ui.fateSimilar : "";
  const attemptsLeft = view ? MAX_ATTEMPTS - view.draws.length : 0;
  const ageNote = tier === "legend" ? ui.legendNote : tier === "mature" ? ui.matureNote : "";
  const saveMsg = save === "saving" ? ui.saving : save === "done" ? ui.saveDone : save === "error" ? ui.saveError : "";
  const label = "field-label";

  return (
    <>
      <section className="relative overflow-hidden bg-[#FDFBF7] pb-16 pt-36">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_50%_0%,rgba(196,169,122,0.1),transparent)]" />
        <div className="relative mx-auto max-w-3xl px-6 text-center">
          <AnimatedSection>
            <span className="tag mb-6 inline-block">{ui.tag}</span>
            <h1 className="mb-4 text-[clamp(2.75rem,8vw,4.5rem)] leading-[1.06] text-[#1C1512] [font-family:var(--font-cormorant)]">
              {ui.title}
            </h1>
            <p className="mx-auto max-w-xl text-lg tracking-wide text-[#C4A97A]">{ui.subtitle}</p>
          </AnimatedSection>
        </div>
      </section>

      <GoldDivider />

      <section className="section-padding bg-[#FDFBF7]">
        <div ref={topRef} className="mx-auto flex max-w-3xl scroll-mt-28 flex-col items-center gap-8 px-6">
          {/* ── Форма ── */}
          {step === "form" && (
            <motion.form
              key="form"
              onSubmit={onSubmit}
              noValidate
              className="card-luxury ph-no-capture w-full max-w-xl space-y-5"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <p className="text-center text-base italic tracking-wide text-[#7A6A58]">
                <Upright text={ui.intro} />
              </p>
              <div>
                <label htmlFor="bt-girl" className={label}>
                  {ui.girlNameLabel}
                </label>
                <input
                  id="bt-girl"
                  ref={girlRef}
                  value={girlName}
                  onChange={(e) => {
                    setGirlName(e.target.value.slice(0, 40));
                    if (error === "girl") setError("");
                  }}
                  placeholder={ui.girlNamePlaceholder}
                  autoComplete="off"
                  autoCapitalize="words"
                  spellCheck={false}
                  enterKeyHint="next"
                  maxLength={40}
                  aria-invalid={error === "girl"}
                  aria-describedby={error === "girl" ? "bt-error" : undefined}
                  className="input-luxury text-base!"
                />
              </div>
              <div className="grid gap-5 sm:grid-cols-[1fr_9rem]">
                <div>
                  <label htmlFor="bt-guy" className={label}>
                    {ui.guyNameLabel}
                  </label>
                  <input
                    id="bt-guy"
                    ref={guyRef}
                    value={guyName}
                    onChange={(e) => {
                      setGuyName(e.target.value.slice(0, 40));
                      if (error === "guy") setError("");
                    }}
                    placeholder={ui.guyNamePlaceholder}
                    autoComplete="off"
                    autoCapitalize="words"
                    spellCheck={false}
                    enterKeyHint="next"
                    maxLength={40}
                    aria-invalid={error === "guy"}
                    aria-describedby={error === "guy" ? "bt-error" : undefined}
                    className="input-luxury text-base!"
                  />
                </div>
                <div>
                  <label htmlFor="bt-age" className={label}>
                    {ui.guyAgeLabel}
                  </label>
                  <input
                    id="bt-age"
                    ref={ageRef}
                    value={guyAge}
                    onChange={(e) => {
                      setGuyAge(e.target.value.replace(/\D/g, "").slice(0, 3));
                      if (error === "age") setError("");
                    }}
                    placeholder={ui.guyAgePlaceholder}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="off"
                    enterKeyHint="go"
                    maxLength={3}
                    aria-invalid={error === "age"}
                    aria-describedby={error === "age" ? "bt-error" : undefined}
                    className="input-luxury text-base!"
                  />
                </div>
              </div>
              {error && (
                <p id="bt-error" role="alert" className="field-error">
                  {error === "girl" ? ui.errGirlName : error === "guy" ? ui.errGuyName : ui.errGuyAge}
                </p>
              )}
              <CoverPicker />
              <div className="flex justify-center pt-1">
                <button type="submit" className="btn-primary w-full sm:w-auto">
                  <Sparkles size={16} />
                  {ui.reveal}
                </button>
              </div>
            </motion.form>
          )}

          {/* ── Вік обранця < 18: «ще рано» ── */}
          {step === "underage" && (
            <motion.div
              key={step}
              className="card-luxury relative w-full max-w-xl text-center"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? ui.soundOn : ui.soundOff}
                aria-pressed={!muted}
                className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full text-[#B8883A] transition-colors hover:bg-[rgba(196,169,122,0.12)]"
              >
                {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
              {/* Звʼязка молодих бананів (фото від власника, 2026-12-01) + 🤫 значком у куті. */}
              <motion.div
                className="relative mx-auto mb-8 mt-10 w-full max-w-[300px] sm:mt-4"
                initial={{ scale: 0.92, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.6, ease: "easeOut" }}
              >
                <Image
                  src="/banana-tarot/baby-bananas.webp"
                  alt={ui.underageImageAlt}
                  width={720}
                  height={605}
                  unoptimized
                  loading="eager"
                  className="h-auto w-full rounded-2xl border border-[rgba(196,169,122,0.35)] shadow-[0_12px_30px_rgba(28,21,18,0.12)]"
                />
                <motion.span
                  aria-hidden
                  className="absolute -bottom-5 -right-3 flex h-16 w-16 items-center justify-center rounded-full border border-[rgba(196,169,122,0.45)] bg-[#FDFBF7] text-4xl shadow-[0_6px_18px_rgba(28,21,18,0.15)]"
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={reduced ? { scale: 1, opacity: 1 } : { scale: 1, opacity: 1, rotate: [0, -12, 12, -8, 8, 0] }}
                  transition={{ duration: 1.3, delay: 0.3, ease: "easeInOut" }}
                >
                  🤫
                </motion.span>
              </motion.div>
              <h2 className="mb-3 text-[2rem] text-[#1C1512]">{ui.underageTitle}</h2>
              <p className="mb-7 leading-relaxed text-[#7A6A58]">
                <Upright text={ui.underageText} />
              </p>
              <button type="button" onClick={backToAge} className="btn-primary w-full sm:w-auto">
                {ui.ageBack}
              </button>
            </motion.div>
          )}

          {/* ── Тасування ── */}
          {step === "shuffle" && (
            // Назва тула над колодою й висота на весь екран: під час тасування не видно порожнечі й футера.
            <div className="flex min-h-[calc(100svh-9rem)] w-full flex-col items-center justify-center gap-6 pb-6">
              <div className="text-center">
                <span className="tag mb-3 inline-block">{ui.tag}</span>
                <p className="text-[clamp(2.25rem,7vw,3.25rem)] leading-tight text-[#1C1512] [font-family:var(--font-cormorant)]">
                  {ui.title}
                </p>
              </div>
              <ShuffleDeck lines={ui.shuffle} durationMs={reduced ? SHUFFLE_MS_REDUCED : SHUFFLE_MS} reduced={reduced} />
            </div>
          )}

          {/* ── Результат ── */}
          {step === "result" && view && card && copy && tarot && (
            <div className="ph-no-capture flex w-full flex-col items-center gap-7">
              <p className="text-center text-xl italic text-[#7A6A58] [font-family:var(--font-cormorant)]">
                <Upright
                  text={fill(view.repeat ? ui.repeatGuy : ui.resultFor, { girl: view.girlName, guy: view.guyName })}
                />
              </p>

              <TarotFlipCard index={currentIndex ?? 0} flipped={flipped} reduced={reduced} alt={cardName} />

              <motion.div
                className="flex w-full flex-col items-center gap-7"
                initial={{ opacity: 0, y: 14 }}
                animate={flipped ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
                transition={{ delay: reduced || view.repeat ? 0 : 0.6, duration: 0.6 }}
              >
                <div className="flex flex-col items-center gap-2 text-center">
                  <div className="flex items-center gap-3 rounded-full border-[1.5px] border-[#C4A97A] px-6 py-2.5">
                    <span className="text-xs text-[#C4A97A]">✦</span>
                    <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#1C1512]">{cardName}</p>
                    <span className="text-xs text-[#C4A97A]">✦</span>
                  </div>
                  <p className="text-sm tracking-wide text-[#7A6A58]">{typeLine(card, texts)}</p>
                  {ageNote && (
                    <p className="mt-1 text-lg italic text-[#9A6E28] [font-family:var(--font-cormorant)]">
                      <Upright text={ageNote} />
                    </p>
                  )}
                </div>

                {view.chosen !== null && (
                  <div className="w-full max-w-xl rounded-2xl border border-[rgba(212,168,83,0.45)] bg-[rgba(212,168,83,0.1)] px-6 py-5 text-center">
                    <p className="text-[1.35rem] italic leading-snug text-[#1C1512] [font-family:var(--font-cormorant)]">
                      <Upright text={ui.chosenNote} />
                    </p>
                  </div>
                )}

                {choosing && (
                  <div className="w-full max-w-xl rounded-2xl border border-[rgba(212,168,83,0.45)] bg-[rgba(212,168,83,0.08)] px-4 py-6 text-center sm:px-6">
                    <p className="text-[1.6rem] leading-snug text-[#1C1512] [font-family:var(--font-cormorant)]">{ui.chooseTitle}</p>
                    <p className="mx-auto mt-2 max-w-md text-[1.1rem] italic leading-relaxed text-[#5C4530] [font-family:var(--font-cormorant)]">
                      <Upright text={ui.chooseText} />
                    </p>
                    <div className="mt-5 grid grid-cols-3 gap-3">
                      {view.draws.map((index) => {
                        const c = CARD_BY_INDEX.get(index);
                        const t = TAROT_CARDS[index];
                        if (!c || !t) return null;
                        return (
                          <button
                            key={index}
                            type="button"
                            onClick={() => chooseByHeart(index)}
                            className="group flex flex-col items-center gap-2 rounded-xl p-1.5 transition-colors hover:bg-[rgba(212,168,83,0.12)] focus-visible:bg-[rgba(212,168,83,0.12)]"
                          >
                            <CardFace
                              index={index}
                              alt={getCardName(t, lang)}
                              variant="framed"
                              className="w-full max-w-[96px] rounded-lg shadow-[0_8px_20px_rgba(28,21,18,0.18)] transition-transform group-hover:-translate-y-1"
                            />
                            {/* Мініатюра банана цієї карти — усі три в одному масштабі (частка кадру колоди). */}
                            {(() => {
                              const size = photoSizeCm(c);
                              return size ? (
                                <span className="flex h-12 w-full max-w-[110px] items-center justify-center">
                                  <Image
                                    src={photoSrc(c.photo)}
                                    alt=""
                                    width={Math.round(size.wCm * 40)}
                                    height={Math.round(size.hCm * 40)}
                                    unoptimized
                                    className="h-auto max-h-12 object-contain drop-shadow-[0_3px_4px_rgba(28,21,18,0.18)]"
                                    style={{ width: `${Math.min(100, (size.wCm / FRAME_CM) * 100)}%` }}
                                  />
                                </span>
                              ) : null;
                            })()}
                            <span className="text-[11px] font-medium uppercase leading-tight tracking-[0.1em] text-[#1C1512]">
                              {getCardName(t, lang)}
                            </span>
                            <span className="text-xs text-[#7A6A58]">
                              {formatCm(c.lengthCm, lang)} × {formatCm(c.thicknessCm, lang)} {ui.cm}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {fateText && (
                  <div className="w-full max-w-xl rounded-2xl border border-[rgba(212,168,83,0.45)] bg-[rgba(212,168,83,0.1)] px-6 py-5 text-center">
                    <p className="text-[1.35rem] italic leading-snug text-[#1C1512] [font-family:var(--font-cormorant)]">
                      <Upright text={fateText} />
                    </p>
                  </div>
                )}

                {/* Поки дівчина обирає серцем — великий банан, опис і заміри ховаємо: вибір лише між картами. */}
                {!choosing && (
                <>
                <BananaSpecimen
                  card={card}
                  frameCm={FRAME_CM}
                  scaleCm={SCALE_CM}
                  scaleLabel={fill(ui.scaleLabel, { n: SCALE_CM })}
                  alt={`${typeLine(card, texts)} — ${formatCm(card.lengthCm, lang)} × ${formatCm(card.thicknessCm, lang)} ${ui.cm}`}
                />

                <p className="max-w-xl text-center text-[1.25rem] italic leading-relaxed text-[#5C4530] [font-family:var(--font-cormorant)]">
                  <Upright text={copy.description} />
                </p>

                <div className="grid w-full gap-4 sm:grid-cols-2">
                  {(
                    [
                      [ui.lengthLabel, card.lengthCm, copy.lengthLine],
                      [ui.thicknessLabel, card.thicknessCm, copy.thicknessLine],
                    ] as const
                  ).map(([title, value, line]) => (
                    <div
                      key={title}
                      className="rounded-2xl border border-[rgba(196,169,122,0.18)] bg-[rgba(196,169,122,0.06)] p-5 text-center"
                    >
                      <p className="text-[11px] uppercase tracking-[0.2em] text-[#B8883A]">{title}</p>
                      <p className="mt-1 text-[2.5rem] leading-none text-[#1C1512] [font-family:var(--font-cormorant)]">
                        {formatCm(value, lang)} <span className="text-2xl text-[#7A6A58]">{ui.cm}</span>
                      </p>
                      <p className="mt-3 text-[0.95rem] leading-relaxed text-[#5C4530]">
                        <Upright text={line} />
                      </p>
                    </div>
                  ))}
                </div>
                </>
                )}
              </motion.div>

              {/* Друга карта — за бажанням */}
              {flipped && card2State !== "declined" && (
                <motion.div
                  className="w-full max-w-xl"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: reduced || view.repeat ? 0 : 1.1, duration: 0.5 }}
                >
                  {card2State === "ask" && (
                    <div className="card-luxury text-center">
                      <p className="mb-5 text-[1.6rem] leading-snug text-[#1C1512] [font-family:var(--font-cormorant)]">
                        {ui.card2Title}
                      </p>
                      <div className="flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
                        <button type="button" onClick={openCard2} className="btn-primary">
                          <Sparkles size={16} />
                          {ui.card2Open}
                        </button>
                        <button type="button" onClick={declineCard2} className="btn-outline">
                          {ui.card2No}
                        </button>
                      </div>
                    </div>
                  )}
                  {card2State === "shuffling" && (
                    <ShuffleDeck
                      compact
                      lines={[ui.shuffle[1] ?? ui.shuffle[0]]}
                      durationMs={reduced ? 700 : CARD2_SHUFFLE_MS}
                      reduced={reduced}
                    />
                  )}
                  {card2State === "shown" && view.card2 && card2Tarot && (
                    <div className="flex flex-col items-center gap-5 text-center">
                      <p className="text-[11px] uppercase tracking-[0.22em] text-[#B8883A]">{ui.card2Title}</p>
                      <TarotFlipCard
                        size="sm"
                        index={view.card2.card}
                        flipped={card2Flipped}
                        reduced={reduced}
                        alt={getCardName(card2Tarot, lang)}
                      />
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={card2Flipped ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
                        transition={{ delay: reduced ? 0 : 0.55, duration: 0.5 }}
                      >
                        <p className="text-xs uppercase tracking-[0.18em] text-[#7A6A58]">{getCardName(card2Tarot, lang)}</p>
                        <p className="mt-1 text-[2.25rem] leading-tight text-[#1C1512] [font-family:var(--font-cormorant)]">
                          {ui.card2Labels[view.card2.status]}
                        </p>
                        <p className="mx-auto mt-3 max-w-md leading-relaxed text-[#5C4530]">
                          <Upright text={card2Copy(view.card2.card, view.card2.status, texts)} />
                        </p>
                      </motion.div>
                    </div>
                  )}
                </motion.div>
              )}

              {/* Дії */}
              {flipped && (
                <motion.div
                  className="flex w-full max-w-xl flex-col items-center gap-4"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: reduced || view.repeat ? 0 : 1.3, duration: 0.5 }}
                >
                  {attemptsLeft > 0 && (
                    <div className="flex w-full flex-col items-center gap-2">
                      <button
                        type="button"
                        onClick={retryLuck}
                        className="btn-primary w-full whitespace-normal! px-5! py-4! text-base! sm:w-auto"
                      >
                        {/* Іконка — частина першого рядка, імʼя не розривається: перенос (якщо є) охайний. */}
                        <span className="text-center leading-snug">
                          <RotateCcw size={18} aria-hidden className="mr-2 inline-block align-[-3px]" />
                          {retryBefore}
                          <span className="whitespace-nowrap">
                            {view.guyName}
                            {retryAfter}
                          </span>
                        </span>
                      </button>
                      <p className="text-xs tracking-wide text-[#7A6A58]">{fill(ui.attemptsLeft, { n: attemptsLeft })}</p>
                    </div>
                  )}
                  <div className="flex w-full flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:justify-center">
                    <button type="button" onClick={nextGuy} className="btn-outline">
                      <UserPlus size={16} />
                      {ui.nextGuy}
                    </button>
                    <button type="button" onClick={forFriend} className="btn-outline">
                      <Users size={16} />
                      {ui.friend}
                    </button>
                    <button type="button" onClick={onSave} disabled={save === "saving"} className="btn-outline disabled:opacity-60">
                      <Download size={16} />
                      {ui.save}
                    </button>
                  </div>
                  {view.guys >= COLLECTION_AT && (
                    <button
                      type="button"
                      onClick={onSaveCollection}
                      disabled={save === "saving"}
                      className="inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full border border-[#D4A853] bg-[#1C1512] px-7 py-3.5 text-[0.95rem] font-medium tracking-wide text-[#E8C98A] shadow-[0_8px_28px_rgba(28,21,18,0.28)] transition-all hover:-translate-y-0.5 hover:shadow-[0_12px_34px_rgba(180,140,60,0.35)] disabled:opacity-60 sm:w-auto"
                    >
                      <Gem size={18} />
                      {fill(ui.collectionButton, { n: view.guys })}
                    </button>
                  )}
                  <p aria-live="polite" className="min-h-6 text-center text-sm text-[#9A6E28]">
                    {saveMsg}
                  </p>

                  <div className="mt-2 w-full rounded-2xl border border-[rgba(196,169,122,0.3)] bg-[rgba(196,169,122,0.08)] p-6 text-center">
                    <p className="mb-5 text-xl leading-snug text-[#1C1512] [font-family:var(--font-cormorant)]">{ui.socialTitle}</p>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {(
                        [
                          ["instagram", ui.socialInstagram, <InstagramIcon key="i" size={18} />],
                          ["tiktok", ui.socialTiktok, <TikTokIcon key="t" size={18} />],
                          ["youtube", ui.socialYoutube, <YouTubeIcon key="y" size={18} />],
                          ["telegram", ui.socialTelegram, <TelegramIcon key="g" size={18} />],
                        ] as const
                      ).map(([net, label, icon]) => (
                        <a
                          key={net}
                          href={SOCIAL_LINKS[net]}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => track("banana_social_click", { network: net })}
                          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border-[1.5px] border-[#C4A97A] px-4 text-sm font-medium text-[#1C1512] transition-colors hover:border-[#B8883A] hover:bg-[rgba(212,168,83,0.08)] hover:text-[#B8883A]"
                        >
                          {icon}
                          {label}
                        </a>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </div>
          )}

          <p className="max-w-xl pt-4 text-center text-xs leading-relaxed text-[#7A6A58]">{ui.disclaimer}</p>
        </div>
      </section>

      <CelebrationOverlay
        open={overlay === "goddess"}
        glyph="👑"
        title={ui.goddessTitle}
        text={ui.goddessText}
        actions={[{ label: ui.goddessOk, onClick: closeOverlay }]}
        reduced={reduced}
        onClose={closeOverlay}
      />
      <CelebrationOverlay
        open={overlay === "insatiable"}
        glyph="🔥"
        title={ui.insatiableTitle}
        text={fill(ui.insatiableText, { n: view?.guys ?? COLLECTION_AT })}
        note={ui.insatiableNote}
        actions={[
          {
            label: ui.insatiableSave,
            onClick: () => {
              closeOverlay();
              onSaveCollection();
            },
          },
          { label: ui.insatiableOk, onClick: closeOverlay },
        ]}
        reduced={reduced}
        onClose={closeOverlay}
      />
    </>
  );
}
