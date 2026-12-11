/**
 * Built-in defaults for the admin-editable site content (`site-content.json`).
 *
 * Shared by the public content API (fills keys the document doesn't have),
 * the admin content API and the admin editor itself — one source, so a field
 * missing from the stored document falls back to the same value everywhere.
 * Client-safe: plain data only.
 */

import { DEFAULT_SERVICES, DEFAULT_ORG } from "./data/services";
import { testimonials as DEFAULT_TESTIMONIALS } from "./data/testimonials";
import type { StudioToolOverride } from "./data/studio-tools";
import { ALL_TOOL_IDS, DEFAULT_TOOLS_ENABLED } from "./tools-config";
import { DEFAULT_CELEBRATION } from "./celebration";
import { DEFAULT_SNOW } from "./snow";
import { DEFAULT_NEWYEAR } from "./newyear";

export const DEFAULT_CONTACTS = {
  telegram_handle: "@ellen_rouge",
  telegram_url: "https://t.me/ellen_rouge",
  whatsapp_url: "https://wa.me/380502318988",
  instagram_handle: "@ellen_soul_taro",
  instagram_url: "https://instagram.com/ellen_soul_taro",
};

export function contentDefaults() {
  return {
    tools_enabled: DEFAULT_TOOLS_ENABLED,
    tools_order: ALL_TOOL_IDS,
    celebration: DEFAULT_CELEBRATION,
    snow: DEFAULT_SNOW,
    newyear: DEFAULT_NEWYEAR,
    services: DEFAULT_SERVICES,
    org: DEFAULT_ORG,
    testimonials: DEFAULT_TESTIMONIALS,
    blog: {
      title_ru: "Telegram-канал",
      desc_ru: "Там я регулярно публикую расклады, пишу о картах и делюсь мыслями.",
      btn_ru: "Перейти в канал",
      title_uk: "Telegram-канал",
      desc_uk: "Там я регулярно публікую розклади, пишу про карти та ділюся думками.",
      btn_uk: "Перейти в канал",
      link: "https://t.me/ellen_soul_taro",
    },
    contacts: { ...DEFAULT_CONTACTS },
    faq_uk: [
      { id: "1", category: "Процес", q: "Як відбувається онлайн-консультація?", a: "Консультація проходить через WhatsApp або Telegram-відеодзвінок." },
      { id: "2", category: "Розуміння таро", q: "Чи гарантуєте ви точність передбачень?", a: "Таро — це не передбачення, а інструмент усвідомлення. Карти показують тенденції та ресурси. Я ніколи не можу гарантувати конкретних подій. Пам'ятайте, що консультація — це інструмент для розуміння себе та своєї ситуації, але ваше життя та вибори знаходяться у ваших руках. Довіряйте собі та своєму внутрішньому голосу." },
      { id: "3", category: "Оплата та організація", q: "Як відбувається оплата?", a: "Оплата здійснюється до початку сесії. Приймаю картку, PayPal або Binance Pay." },
      { id: "4", category: "Конфіденційність", q: "Чи зберігатиметься запис нашої сесії?", a: "Я записую сесії лише за вашою згодою. Конфіденційність — основа моєї практики." },
    ],
    faq_ru: [
      { id: "1", category: "Процесс", q: "Как проходит онлайн-консультация?", a: "Консультация проходит через WhatsApp или Telegram-видеозвонок." },
      { id: "2", category: "Понимание таро", q: "Гарантируете ли вы точность предсказаний?", a: "Таро — это не предсказание, а инструмент осознания. Карты показывают тенденции и ресурсы. Я никогда не могу гарантировать конкретных событий. Помните, что консультация — это инструмент для понимания себя и своей ситуации, но ваша жизнь и выборы находятся в ваших руках. Доверяйте себе и своему внутреннему голосу." },
      { id: "3", category: "Оплата и организация", q: "Как происходит оплата?", a: "Оплата производится до начала сессии. Принимаю карту, PayPal или Binance Pay." },
      { id: "4", category: "Конфиденциальность", q: "Будет ли сохраняться запись нашей сессии?", a: "Я записываю сессии только с вашего согласия. Конфиденциальность — основа моей практики." },
    ],
    faq_en: [
      { id: "1", category: "Process", q: "How does an online consultation work?", a: "Consultations take place via WhatsApp or Telegram video call." },
      { id: "2", category: "Understanding Tarot", q: "Do you guarantee accuracy of predictions?", a: "Tarot is not fortune-telling — it's a tool for awareness. Cards show tendencies and resources. I can never guarantee specific events. Remember, a consultation is a tool for understanding yourself and your situation, but your life and choices are in your hands. Trust yourself and your inner voice." },
      { id: "3", category: "Payment & Organisation", q: "How does payment work?", a: "Payment is made before the session begins. I accept card, PayPal or Binance Pay." },
      { id: "4", category: "Confidentiality", q: "Will our session be recorded?", a: "I record sessions only with your consent. Confidentiality is the foundation of my practice." },
    ],
    home: {
      hero_tag_uk: "Таро провідник", hero_tag_ru: "Таро проводник", hero_tag_en: "Tarot Guide",
      hero_title_uk: "Коли слова не допомагають — карти розкажуть правду",
      hero_title_ru: "Когда слова не помогают — карты расскажут правду",
      hero_title_en: "When words fail — the cards will tell the truth",
      hero_sub_uk: "Емпат, відчуваю людей та їхні запити. Для мене Таро — це не «чарівна таблетка», а розмова з вами і вашою ситуацією. Головний напрямок роботи — любов і стосунки.",
      hero_sub_ru: "Эмпат, чувствую людей и их запросы. Для меня Таро — это не «волшебная пилюля», а разговор с вами и вашей ситуацией. Главное направление работы — любовь и отношения.",
      hero_sub_en: "Empath — I sense people and their requests. For me, Tarot is not a magic pill, it's a conversation with you and your situation. My main focus is love and relationships.",
    },
    about: {
      story_title_uk: "Від запитань без відповіді — до практики, яка змінює життя",
      story_title_ru: "От вопросов без ответа — к практике, которая меняет жизни",
      story_title_en: "From unanswered questions — to a practice that changes lives",
      story_text_uk: "Практикую Таро більше 5 років. Для мене Таро — це не «чарівна таблетка», а розмова. З вами, з вашою ситуацією, з тим, що ви в глибині вже знаєте — просто поки не дозволили собі почути. Головний напрям — любов і стосунки, але працюю з будь-яким запитом: вибір шляху, фінанси, робота, сім'я, внутрішній стан.",
      story_text_ru: "Практикую Таро больше 5 лет. Для меня Таро — это не «волшебная пилюля», а разговор. С вами, с вашей ситуацией, с тем, что вы в глубине уже знаете — просто пока не разрешили себе услышать. Главное направление — любовь и отношения, но работаю с любым запросом: выбор пути, финансы, работа, семья, внутреннее состояние.",
      story_text_en: "I have been practising Tarot for over 5 years. For me, Tarot is not a magic pill — it is a conversation. With you, with your situation, with what you already know deep down — you just haven't allowed yourself to hear it yet. My main focus is love and relationships, but I work with any request: life choices, finances, work, family, inner state.",
      quote_uk: "Таро розклади з душею.",
      quote_ru: "Таро расклады с душой.",
      quote_en: "Tarot readings with soul.",
    },
    // Only the owner's own texts; the built-in ones are in lib/data/studio-tools.ts.
    studio_tools: [] as StudioToolOverride[],
  };
}
