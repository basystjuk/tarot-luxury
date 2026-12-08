"use client";

/**
 * Tiny educational block under the daily card: where the card sits in the
 * deck (Major or Minor Arcana), its suit and element, and what the suit is
 * about. Shown collapsed by default to keep the result page clean; expand on
 * tap. The owner (2026-12-08) read the old «56 карт» as the size of the deck,
 * so the text names the whole deck first.
 */

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { TarotCard } from "@/lib/data/tarot-cards";

interface Props {
  card: TarotCard;
  language: string;
}

type Lang = "uk" | "ru" | "en";

const ELEMENT_INFO: Record<string, { glyph: string } & Record<Lang, { name: string; sphere: string }>> = {
  wands: {
    glyph: "🔥",
    uk: { name: "Жезли (Вогонь)", sphere: "дія, воля, проєкти, кар'єра, творча енергія, ентузіазм." },
    ru: { name: "Жезлы (Огонь)",  sphere: "действие, воля, проекты, карьера, творческая энергия, энтузиазм." },
    en: { name: "Wands (Fire)",   sphere: "action, willpower, projects, career, creative energy, enthusiasm." },
  },
  cups: {
    glyph: "💧",
    uk: { name: "Кубки (Вода)", sphere: "емоції, стосунки, інтуїція, любов, чуттєвість, внутрішній світ." },
    ru: { name: "Кубки (Вода)", sphere: "эмоции, отношения, интуиция, любовь, чувственность, внутренний мир." },
    en: { name: "Cups (Water)", sphere: "emotions, relationships, intuition, love, feeling, the inner world." },
  },
  swords: {
    glyph: "💨",
    uk: { name: "Мечі (Повітря)", sphere: "думки, рішення, комунікація, конфлікти, правда, інтелект." },
    ru: { name: "Мечи (Воздух)",  sphere: "мысли, решения, коммуникация, конфликты, правда, интеллект." },
    en: { name: "Swords (Air)",   sphere: "thoughts, decisions, communication, conflict, truth, intellect." },
  },
  pentacles: {
    glyph: "🌿",
    uk: { name: "Пентаклі (Земля)",  sphere: "матерія, гроші, тіло, робота, дім, здоров'я, ресурси." },
    ru: { name: "Пентакли (Земля)",  sphere: "материя, деньги, тело, работа, дом, здоровье, ресурсы." },
    en: { name: "Pentacles (Earth)", sphere: "matter, money, body, work, home, health, resources." },
  },
};

/** What the block is about, and the whole deck: 78 = 22 Major + 56 Minor (4 suits of 14). */
const DECK: Record<Lang, { label: string; deck: string }> = {
  uk: { label: "Місце в колоді", deck: "У колоді таро 78 карт: 22 Старші аркани та 56 Молодших." },
  ru: { label: "Место в колоде", deck: "В колоде таро 78 карт: 22 Старших аркана и 56 Младших." },
  en: { label: "Place in the deck", deck: "A tarot deck has 78 cards: 22 Major Arcana and 56 Minor Arcana." },
};

const ARCANA_INFO: Record<"major" | "minor", Record<Lang, { title: string; place: string; about: string }>> = {
  major: {
    uk: {
      title: "Старший аркан",
      place: "Ця карта — Старший аркан.",
      about: "Старші аркани — про великі теми життя: поворотні моменти й духовні уроки. Коли Старший аркан випадає картою дня, сьогодні відбувається щось важливе.",
    },
    ru: {
      title: "Старший аркан",
      place: "Эта карта — Старший аркан.",
      about: "Старшие арканы — о больших темах жизни: поворотные моменты и духовные уроки. Когда Старший аркан выпадает картой дня, сегодня происходит что-то важное.",
    },
    en: {
      title: "Major Arcana",
      place: "This card is one of the Major Arcana.",
      about: "The Major Arcana speak of life's big themes: turning points and spiritual lessons. When one of them comes up as the card of the day, something important is happening today.",
    },
  },
  minor: {
    uk: {
      title: "Молодший аркан",
      place: "Ця карта — Молодший аркан.",
      about: "Молодші аркани — про звичайні дні: події, рішення, почуття. Вони поділені на 4 масті по 14 карт, і в кожної масті своя стихія та сфера життя.",
    },
    ru: {
      title: "Младший аркан",
      place: "Эта карта — Младший аркан.",
      about: "Младшие арканы — о повседневном: события, решения, чувства. Они разделены на 4 масти по 14 карт, и у каждой масти своя стихия и сфера жизни.",
    },
    en: {
      title: "Minor Arcana",
      place: "This card is one of the Minor Arcana.",
      about: "The Minor Arcana speak of everyday life: events, decisions, feelings. They come in 4 suits of 14 cards, and each suit has its own element and area of life.",
    },
  },
};

/** «Молодший аркан · Жезли (Вогонь)» or «Старший аркан»: the closed block and the saved picture. */
export function arcanaLine(card: TarotCard, language: string): string {
  const lang: Lang = language === "ru" ? "ru" : language === "en" ? "en" : "uk";
  const isMajor = card.suit === "major";
  const title = ARCANA_INFO[isMajor ? "major" : "minor"][lang].title;
  const element = isMajor ? null : ELEMENT_INFO[card.suit];
  return element ? `${title} · ${element[lang].name}` : title;
}

export function ArcanaInfo({ card, language }: Props) {
  const [open, setOpen] = useState(false);
  const lang: Lang = language === "ru" ? "ru" : language === "en" ? "en" : "uk";
  const isMajor = card.suit === "major";
  const arcana = ARCANA_INFO[isMajor ? "major" : "minor"][lang];
  const element = !isMajor ? ELEMENT_INFO[card.suit] : null;

  return (
    <div className="w-full max-w-xl mx-auto">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[rgba(196,169,122,0.08)] border border-[rgba(196,169,122,0.2)] hover:bg-[rgba(196,169,122,0.12)] transition-colors text-left"
      >
        <div className="flex items-center gap-3 flex-1">
          <span className="text-lg">{isMajor ? "✦" : element?.glyph}</span>
          <div>
            <p className="text-[10px] text-[#C4A97A] tracking-widest uppercase">
              {DECK[lang].label}
            </p>
            <p className="text-sm text-[#5C4530]" style={{ fontFamily: "var(--font-cormorant)", fontWeight: 500 }}>
              {arcanaLine(card, language)}
            </p>
          </div>
        </div>
        <ChevronDown
          size={16}
          className={`text-[#C4A97A] transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="mt-2 p-4 rounded-xl bg-white/60 border border-[rgba(196,169,122,0.15)] text-sm text-[#5C4530] leading-relaxed space-y-2">
          <p>{DECK[lang].deck} {arcana.place}</p>
          <p>{arcana.about}</p>
          {element && (
            <p className="italic">
              <strong className="not-italic text-[#B8883A]">{element[lang].name}:</strong>{" "}
              {element[lang].sphere}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
