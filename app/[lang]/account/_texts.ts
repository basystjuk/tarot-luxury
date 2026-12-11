/**
 * Texts of the account page, uk / ru / en.
 *
 * The pop-ups (InfoTip) answer «навіщо це» for every field and every
 * notification (owner, 2026-12-05). Keep them true to the code: what a field
 * feeds is listed in lib/account/profile-fields.ts and the tools that call
 * it; when a notification goes out is in app/api/cron/notifications.
 */

import type { NotifPrefKey } from "@/lib/notifications/prefs";

export type Lang = "uk" | "ru" | "en";

export function langOf(language: string): Lang {
  return language === "ru" ? "ru" : language === "en" ? "en" : "uk";
}

interface PrefText {
  label: string;
  /** How often, in a few words. */
  when: string;
  /** The pop-up: what it is and why. */
  tip: string;
}

export interface AddEmailTexts {
  title: string;
  tip: string;
  text: string;
  label: string;
  send: string;
  sending: string;
  sent_to: string;
  code_label: string;
  code_hint: string;
  confirm: string;
  confirming: string;
  resend: string;
  resend_in: (seconds: number) => string;
  resent: string;
  change: string;
  done_title: string;
  done_text: string;
  done_reloading: string;
  err_email: string;
  err_code: string;
  err_rate: string;
  err_send: string;
  err_not_ready: string;
  err_merge: string;
  contact: string;
}

export interface CabinetTexts {
  tag: string;
  title: string;
  sub: string;
  signs: string[];
  sign_tip: string;
  sign_tip_label: string;
  no_sign: string;
  tip_label: (what: string) => string;

  blocked_title: string;
  blocked_reason: string;
  blocked_text: string;
  blocked_contact: string;

  section_about: string;
  email: string;
  email_tip: string;
  /** In place of the email for an account made by signing in with Telegram. */
  signin_tg: string;
  signin_tg_tip: string;
  /** «Пошта для входу»: an address for an account made with Telegram (C24, C25). */
  add_email: AddEmailTexts;
  display_name: string;
  display_name_ph: string;
  display_name_tip: string;
  full_name: string;
  full_name_ph: string;
  full_name_tip: string;
  section_birth: string;
  section_birth_tip: string;
  birth_date: string;
  birth_date_tip: string;
  birth_time: string;
  birth_time_tip: string;
  time_unknown: string;
  time_unknown_tip_title: string;
  time_unknown_tip: string[];
  time_unknown_note: string;
  birth_place: string;
  birth_place_ph: string;
  birth_place_tip: string;
  place_pick_hint: string;
  tz_birth: string;
  unsaved: string;
  save: string;
  saving: string;
  saved: string;
  save_err: string;
  save_blocked: string;
  privacy: string;

  tg_title: string;
  tg_tip: string;
  tg_unavailable: string;
  tg_not_linked: string;
  tg_connect: string;
  tg_connecting: string;
  tg_waiting: string;
  tg_waiting_hint: string;
  tg_linked: string;
  test_send: string;
  test_sending: string;
  test_sent: string;
  test_err: string;
  channel_title: string;
  channel_tip: string;
  sub_yes: string;
  sub_no: string;
  sub_unknown: string;
  sub_open: string;
  sub_check: string;
  sub_checking: string;
  sub_check_failed: string;
  sub_link_first: string;

  notif_title: string;
  notif_intro: string;
  notif_need_tg: string;
  notif_none: string;
  group_general: string;
  prefs: Record<NotifPrefKey, PrefText>;
  prefs_saving: string;
  prefs_saved: string;
  prefs_err: string;
  tz_title: string;
  tz_tip: string;
  tz_default_note: string;
  tz_use_browser: string;
  tz_now: string;
  /** The hour and the language of the bot's messages (task C20). */
  send_hour_title: string;
  send_hour_tip: string;
  send_hour_fixed: string;
  send_lang_title: string;
  send_lang_tip: string;

  del_title: string;
  del_where: string;
  del_device: string;
  del_button: string;
  del_step1_title: string;
  del_step1_sub: string;
  del_step1_points: string[];
  del_next: string;
  del_back: string;
  del_cancel: string;
  del_tg_title: string;
  del_tg_question: string;
  del_tg_yes: string;
  del_tg_yes_desc: string;
  del_tg_no: string;
  del_tg_no_desc: string;
  del_ch_title: string;
  del_ch_question: string;
  del_ch_yes: string;
  del_ch_no: string;
  del_ch_manual_note: string;
  del_confirm_title: string;
  del_confirm_full: string;
  del_confirm_keep: string;
  del_confirm_channel: string;
  del_clear_device: string;
  del_do_full: string;
  del_do_keep: string;
  del_working: string;
  del_error: string;
  del_done_full: string;
  del_done_keep: string;
  del_done_keep_text: string;
  del_ch_removed: string;
  del_ch_not_member: string;
  del_ch_manual: string;
  del_open_channel: string;
  del_home: string;
  del_close: string;

  sign_out: string;
}

const uk: CabinetTexts = {
  tag: "Кабінет",
  title: "Твій кабінет",
  sub: "Заповни профіль один раз — інструменти Студії й форма запису підставлять усе самі.",
  signs: ["Овен", "Телець", "Близнюки", "Рак", "Лев", "Діва", "Терези", "Скорпіон", "Стрілець", "Козеріг", "Водолій", "Риби"],
  sign_tip: "Знак Сонця за датою твого народження. Його символ — на фоні кабінету.",
  sign_tip_label: "Що означає знак",
  no_sign: "Додай дату народження — і тут зʼявиться твій знак.",
  tip_label: (what) => `Навіщо це: ${what}`,

  blocked_title: "Акаунт заблоковано",
  blocked_reason: "Причина",
  blocked_text: "Поки акаунт заблоковано, змінювати дані й отримувати сповіщення не можна. Переглянути дані й видалити профіль — можна.",
  blocked_contact: "Якщо це помилка — напиши Ellen",

  section_about: "Про тебе",
  email: "Пошта",
  email_tip: "Пошта, з якою ти входиш. Її бачиш лише ти та Ellen; на сайті вона ніде не показується.",
  signin_tg: "Вхід",
  signin_tg_tip: "Ти входиш через Telegram: на сторінці входу натисни «Увійти через Telegram». Пошта для цього не потрібна.",
  add_email: {
    title: "Пошта для входу",
    tip: "З поштою можна входити й без Telegram: на сторінці входу — «Увійти поштою», і код прийде листом. Telegram лишиться підключеним.",
    text: "Зараз вхід лише через Telegram. Додай пошту, щоб входити й з нею. Якщо в тебе вже є кабінет із цією поштою, ми обʼєднаємо їх: журнал карт, дані народження й налаштування будуть в одному місці, а Telegram лишиться підключеним.",
    label: "Твоя пошта",
    send: "Надіслати код",
    sending: "Надсилаємо…",
    sent_to: "Ми надіслали код на",
    code_label: "Код із листа",
    code_hint: "Лист іде до кількох хвилин. Немає — зазирни в «Спам».",
    confirm: "Підтвердити",
    confirming: "Перевіряємо…",
    resend: "Надіслати ще раз",
    resend_in: (s) => `Надіслати ще раз — через ${s} с`,
    resent: "Новий код надіслано.",
    change: "Інша адреса",
    done_title: "Пошту додано",
    done_text: "Тепер можна входити і через Telegram, і поштою. Якщо в тебе був кабінет із цією поштою, усе вже в ньому.",
    done_reloading: "Оновлюємо кабінет…",
    err_email: "Перевір адресу: схоже, в ній помилка.",
    err_code: "Код не підходить. Перевір цифри або надішли новий.",
    err_rate: "Забагато спроб. Зачекай кілька хвилин і спробуй ще раз.",
    err_send: "Не вдалося надіслати лист. Спробуй ще раз трохи згодом.",
    err_not_ready: "Додати пошту зараз не вийде. Спробуй трохи згодом.",
    err_merge: "Не вдалося обʼєднати кабінети. Цей код уже використано: надішли новий і спробуй ще раз.",
    contact: "Не виходить — напиши нам",
  },
  display_name: "Як до тебе звертатись",
  display_name_ph: "Олена",
  display_name_tip: "Як сайт до тебе звертається: літера на кнопці кабінету, імʼя у «Твоїй особистій погоді», натальній карті, гороскопі й Banana Tarot, привітання в Telegram у день народження.",
  full_name: "Повне імʼя",
  full_name_ph: "Олена Білик",
  full_name_tip: "Імʼя та прізвище, як записано при народженні. З них нумерологія й сумісність рахують числа імені, а форма запису на консультацію підставляє повне імʼя, щоб Ellen знала, хто записується.",
  section_birth: "Дані народження",
  section_birth_tip: "Для натальної карти потрібні лише три речі: дата, час і місто народження. Більше нічого вказувати не треба.",
  birth_date: "Дата народження",
  birth_date_tip: "Від дати залежать знак Сонця, числа нумерології, прогноз року й привітання в день народження.",
  birth_time: "Час народження",
  birth_time_tip: "Від часу залежать Асцендент, доми гороскопу й точне положення Місяця. Час є у свідоцтві про народження — або спитай рідних.",
  time_unknown: "Точний час не знаю",
  time_unknown_tip_title: "Що зміниться без точного часу",
  time_unknown_tip: [
    "Рахуємо на 12:00 — так похибка найменша.",
    "Натальна карта — без Асцендента, МС і домів.",
    "Місяць у карті — приблизно: за пів доби він проходить до 8°, тож місячне повернення може зсунутися до пів доби.",
    "Знак Сонця може бути неточним, лише якщо того дня Сонце переходило в інший знак.",
    "Нумерологія й карта дня від часу не залежать.",
  ],
  time_unknown_note: "Рахуємо на 12:00",
  birth_place: "Місто народження",
  birth_place_ph: "Почни вводити — Київ, Львів, …",
  birth_place_tip: "Місто дає координати й часовий пояс у мить народження — без них не порахувати Асцендент і доми. Обери місто зі списку підказок.",
  place_pick_hint: "Обери місто зі списку, щоб зберегти його координати.",
  tz_birth: "Часовий пояс народження",
  unsaved: "Є незбережені зміни",
  save: "Зберегти",
  saving: "Зберігаю…",
  saved: "Збережено",
  save_err: "Не вдалось зберегти. Спробуй ще раз.",
  save_blocked: "Акаунт заблоковано — зміни не зберігаються.",
  privacy: "Профіль не публічний: його бачиш ти та Ellen.",

  tg_title: "Telegram",
  tg_tip: "Бот Ellen Soul надсилає сповіщення, які ти обереш нижче. Підключення — одна кнопка: відкриється бот, натисни «Start».",
  tg_unavailable: "Telegram тимчасово недоступний.",
  tg_not_linked: "Telegram ще не підключено",
  tg_connect: "Підключити Telegram",
  tg_connecting: "Готую посилання…",
  tg_waiting: "Чекаю на підтвердження від бота…",
  tg_waiting_hint: "Натисни «Start» у вікні бота. Ця сторінка оновиться сама.",
  tg_linked: "Telegram підключено",
  test_send: "Надіслати пробне повідомлення",
  test_sending: "Надсилаю…",
  test_sent: "Надіслано — перевір Telegram",
  test_err: "Не вдалось надіслати.",
  channel_title: "Канал Ellen",
  channel_tip: "Канал Ellen у Telegram — t.me/ellen_soul_taro. Він окремо від сповіщень бота: читати канал можна й без бота, і навпаки. «Перевірити» показує, чи ти вже в каналі.",
  sub_yes: "Ти в каналі Ellen",
  sub_no: "Ти ще не в каналі Ellen",
  sub_unknown: "Підписку ще не перевірено",
  sub_open: "Відкрити канал",
  sub_check: "Перевірити",
  sub_checking: "Перевіряю…",
  sub_check_failed: "Зараз перевірити не вийшло. Спробуй пізніше.",
  sub_link_first: "Щоб перевірити підписку, спершу підключи Telegram.",

  notif_title: "Сповіщення",
  notif_intro: "Лише для інструментів, які зараз працюють у Студії. Коли Ellen відкриє новий — його сповіщення зʼявляться тут.",
  notif_need_tg: "Щоб їх отримувати, підключи Telegram вище.",
  notif_none: "Зараз сповіщень немає.",
  group_general: "Загальні",
  prefs: {
    ellen_news: { label: "Повідомлення від Ellen", when: "Рідко", tip: "Новини, анонси й особливі пропозиції від самої Ellen. Надсилаються рідко." },
    weekly_card: { label: "Карта тижня", when: "Щопонеділка", tip: "У понеділок — нагадування витягти карту, яка задасть тон тижню. Посилання веде просто до Карти дня." },
    daily_card: { label: "Карта дня", when: "Щодня", tip: "Щоденне нагадування витягти карту дня." },
    eclipse_alerts: { label: "Затемнення", when: "За 12–36 годин", tip: "Попередження перед сонячним або місячним затемненням: дата й час у твоєму поясі. Напівтіньові затемнення не надсилаємо — їх не видно оком." },
    moon_phase_peaks: { label: "Новий і Повний Місяць", when: "Двічі на місяць", tip: "Момент Нового чи Повного Місяця, знак, у якому він стоїть, і коротка порада, що з цим робити." },
    lunar_return: { label: "Місячне повернення", when: "Раз на місяць", tip: "Раз на ~27 днів Місяць повертається туди, де був у мить твого народження, — починається твій особистий емоційний цикл. Потрібні дата, час і місто народження." },
    daily_horoscope: { label: "Гороскоп дня", when: "Лише в напружені дні", tip: "Ранкове повідомлення лише в дні підвищеного тиску, коли варто берегти сили, — з вікном удачі. Спокійні дні не турбуємо." },
    mercury_retrograde: { label: "Меркурій ретроградний", when: "Кілька разів на рік", tip: "Коли Меркурій розвертається назад і коли знову йде вперед: що в ці тижні відкласти, а що можна починати." },
    solar_return: { label: "Сонячне повернення", when: "Раз на рік", tip: "У твій день народження — привітання й нагадування, що починається новий особистий рік. Потрібна дата народження." },
  },
  prefs_saving: "Зберігаю…",
  prefs_saved: "Збережено",
  prefs_err: "Не вдалось зберегти. Спробуй ще раз.",
  tz_title: "Часовий пояс",
  tz_tip: "У цьому поясі показуємо час у повідомленнях (затемнення, Новий Місяць, вікна удачі).",
  tz_default_note: "За замовчуванням — Київ",
  tz_use_browser: "Взяти з пристрою",
  tz_now: "Зараз у тебе",
  send_hour_title: "Час повідомлень",
  send_hour_tip: "Поки що бот надсилає повідомлення, увімкнені вище (карту дня, гороскоп, Місяць), усім в один час — щодня о 08:00 за Києвом. Іноді вони приходять трохи пізніше. Згодом тут можна буде вибрати свою годину.",
  send_hour_fixed: "Щодня о 08:00 за Києвом",
  send_lang_title: "Мова повідомлень",
  send_lang_tip: "Цією мовою бот пише тобі в Telegram, і посилання з повідомлень відкривають сайт цією ж мовою.",

  del_title: "Видалення профілю",
  del_where: "Що ми зберігаємо: пошту для входу, дані профілю, журнал карт дня, налаштування сповіщень і звʼязок із Telegram. Усе це лежить у базі даних сайту. Бачиш ці дані ти, а Ellen — в адмінці.",
  del_device: "Ще в цьому браузері лежать останні карти дня й налаштування інструментів.",
  del_button: "Видалити профіль",
  del_step1_title: "Видалити профіль?",
  del_step1_sub: "Ось що станеться",
  del_step1_points: [
    "Профіль, журнал карт і налаштування зникнуть назавжди — відновити їх не вийде.",
    "Пошту для входу теж буде стерто. Повернутися можна, зареєструвавшись наново.",
    "Записів на консультацію й листування з Ellen це не зачіпає.",
  ],
  del_next: "Далі",
  del_back: "Назад",
  del_cancel: "Скасувати",
  del_tg_title: "Сповіщення в Telegram",
  del_tg_question: "Відписатись також від усіх сповіщень бота в Telegram?",
  del_tg_yes: "Так, відписатись",
  del_tg_yes_desc: "Профіль видаляється повністю, повідомлень більше не буде.",
  del_tg_no: "Ні, хочу й далі їх отримувати",
  del_tg_no_desc: "Зітремо імʼя, дані народження й журнал карт. Залишаться лише пошта, Telegram і налаштування сповіщень. Сповіщення, яким потрібна дата народження, припиняться.",
  del_ch_title: "Канал Ellen",
  del_ch_question: "Вийти також із каналу Ellen у Telegram?",
  del_ch_yes: "Так, вийти з каналу",
  del_ch_no: "Ні, залишитись у каналі",
  del_ch_manual_note: "Бот не знає твого Telegram, тож із каналу доведеться вийти вручну — покажемо як.",
  del_confirm_title: "Останній крок",
  del_confirm_full: "Профіль буде видалено повністю, сповіщення припиняться.",
  del_confirm_keep: "Дані профілю буде стерто; сповіщення в Telegram залишаться.",
  del_confirm_channel: "З каналу Ellen — вийти.",
  del_clear_device: "Також стерти дані в цьому браузері (останні карти, налаштування інструментів)",
  del_do_full: "Видалити назавжди",
  del_do_keep: "Стерти дані профілю",
  del_working: "Видаляю…",
  del_error: "Не вдалося видалити. Спробуй ще раз або напиши Ellen.",
  del_done_full: "Профіль видалено",
  del_done_keep: "Дані профілю стерто",
  del_done_keep_text: "Акаунт лишився лише для сповіщень у Telegram.",
  del_ch_removed: "Тебе виведено з каналу Ellen.",
  del_ch_not_member: "У каналі Ellen тебе не було.",
  del_ch_manual: "Щоб вийти з каналу, відкрий його в Telegram, натисни на назву вгорі й обери «Покинути канал».",
  del_open_channel: "Відкрити канал",
  del_home: "На головну",
  del_close: "Готово",

  sign_out: "Вийти з акаунта",
};

const ru: CabinetTexts = {
  tag: "Кабинет",
  title: "Твой кабинет",
  sub: "Заполни профиль один раз — инструменты Студии и форма записи подставят всё сами.",
  signs: ["Овен", "Телец", "Близнецы", "Рак", "Лев", "Дева", "Весы", "Скорпион", "Стрелец", "Козерог", "Водолей", "Рыбы"],
  sign_tip: "Знак Солнца по дате твоего рождения. Его символ — на фоне кабинета.",
  sign_tip_label: "Что означает знак",
  no_sign: "Добавь дату рождения — и здесь появится твой знак.",
  tip_label: (what) => `Зачем это: ${what}`,

  blocked_title: "Аккаунт заблокирован",
  blocked_reason: "Причина",
  blocked_text: "Пока аккаунт заблокирован, менять данные и получать уведомления нельзя. Посмотреть данные и удалить профиль — можно.",
  blocked_contact: "Если это ошибка — напиши Ellen",

  section_about: "О тебе",
  email: "Почта",
  email_tip: "Почта, с которой ты входишь. Её видишь только ты и Ellen; на сайте она нигде не показывается.",
  signin_tg: "Вход",
  signin_tg_tip: "Ты входишь через Telegram: на странице входа нажми «Войти через Telegram». Почта для этого не нужна.",
  add_email: {
    title: "Почта для входа",
    tip: "С почтой можно входить и без Telegram: на странице входа — «Войти по почте», и код придёт письмом. Telegram останется подключённым.",
    text: "Сейчас вход только через Telegram. Добавь почту, чтобы входить и с ней. Если у тебя уже есть кабинет с этой почтой, мы объединим их: журнал карт, данные рождения и настройки будут в одном месте, а Telegram останется подключённым.",
    label: "Твоя почта",
    send: "Отправить код",
    sending: "Отправляем…",
    sent_to: "Мы отправили код на",
    code_label: "Код из письма",
    code_hint: "Письмо идёт до нескольких минут. Нет — загляни в «Спам».",
    confirm: "Подтвердить",
    confirming: "Проверяем…",
    resend: "Отправить ещё раз",
    resend_in: (s) => `Отправить ещё раз — через ${s} с`,
    resent: "Новый код отправлен.",
    change: "Другой адрес",
    done_title: "Почта добавлена",
    done_text: "Теперь можно входить и через Telegram, и по почте. Если у тебя был кабинет с этой почтой, всё уже в нём.",
    done_reloading: "Обновляем кабинет…",
    err_email: "Проверь адрес: похоже, в нём ошибка.",
    err_code: "Код не подходит. Проверь цифры или отправь новый.",
    err_rate: "Слишком много попыток. Подожди несколько минут и попробуй ещё раз.",
    err_send: "Не удалось отправить письмо. Попробуй ещё раз чуть позже.",
    err_not_ready: "Добавить почту сейчас не получится. Попробуй чуть позже.",
    err_merge: "Не удалось объединить кабинеты. Этот код уже использован: отправь новый и попробуй ещё раз.",
    contact: "Не получается — напиши нам",
  },
  display_name: "Как к тебе обращаться",
  display_name_ph: "Елена",
  display_name_tip: "Как сайт к тебе обращается: буква на кнопке кабинета, имя в «Твоей личной погоде», натальной карте, гороскопе и Banana Tarot, поздравление в Telegram в день рождения.",
  full_name: "Полное имя",
  full_name_ph: "Елена Билык",
  full_name_tip: "Имя и фамилия, как записано при рождении. По ним нумерология и совместимость считают числа имени, а форма записи на консультацию подставляет полное имя, чтобы Ellen знала, кто записывается.",
  section_birth: "Данные рождения",
  section_birth_tip: "Для натальной карты нужны только три вещи: дата, время и город рождения. Больше ничего указывать не нужно.",
  birth_date: "Дата рождения",
  birth_date_tip: "От даты зависят знак Солнца, числа нумерологии, прогноз года и поздравление в день рождения.",
  birth_time: "Время рождения",
  birth_time_tip: "От времени зависят Асцендент, дома гороскопа и точное положение Луны. Время есть в свидетельстве о рождении — или спроси родных.",
  time_unknown: "Точное время не знаю",
  time_unknown_tip_title: "Что изменится без точного времени",
  time_unknown_tip: [
    "Считаем на 12:00 — так погрешность меньше всего.",
    "Натальная карта — без Асцендента, МС и домов.",
    "Луна в карте — приблизительно: за полсуток она проходит до 8°, поэтому лунное возвращение может сдвинуться до полусуток.",
    "Знак Солнца может быть неточным, только если в этот день Солнце переходило в другой знак.",
    "Нумерология и карта дня от времени не зависят.",
  ],
  time_unknown_note: "Считаем на 12:00",
  birth_place: "Город рождения",
  birth_place_ph: "Начни вводить — Киев, Львов, …",
  birth_place_tip: "Город даёт координаты и часовой пояс в момент рождения — без них не рассчитать Асцендент и дома. Выбери город из списка подсказок.",
  place_pick_hint: "Выбери город из списка, чтобы сохранить его координаты.",
  tz_birth: "Часовой пояс рождения",
  unsaved: "Есть несохранённые изменения",
  save: "Сохранить",
  saving: "Сохраняю…",
  saved: "Сохранено",
  save_err: "Не удалось сохранить. Попробуй ещё раз.",
  save_blocked: "Аккаунт заблокирован — изменения не сохраняются.",
  privacy: "Профиль не публичный: его видишь ты и Ellen.",

  tg_title: "Telegram",
  tg_tip: "Бот Ellen Soul присылает уведомления, которые ты выберешь ниже. Подключение — одна кнопка: откроется бот, нажми «Start».",
  tg_unavailable: "Telegram временно недоступен.",
  tg_not_linked: "Telegram ещё не подключён",
  tg_connect: "Подключить Telegram",
  tg_connecting: "Готовлю ссылку…",
  tg_waiting: "Жду подтверждения от бота…",
  tg_waiting_hint: "Нажми «Start» в окне бота. Эта страница обновится сама.",
  tg_linked: "Telegram подключён",
  test_send: "Отправить пробное сообщение",
  test_sending: "Отправляю…",
  test_sent: "Отправлено — проверь Telegram",
  test_err: "Не удалось отправить.",
  channel_title: "Канал Ellen",
  channel_tip: "Канал Ellen в Telegram — t.me/ellen_soul_taro. Он отдельно от уведомлений бота: читать канал можно и без бота, и наоборот. «Проверить» показывает, есть ли ты уже в канале.",
  sub_yes: "Ты в канале Ellen",
  sub_no: "Тебя ещё нет в канале Ellen",
  sub_unknown: "Подписка ещё не проверена",
  sub_open: "Открыть канал",
  sub_check: "Проверить",
  sub_checking: "Проверяю…",
  sub_check_failed: "Сейчас проверить не получилось. Попробуй позже.",
  sub_link_first: "Чтобы проверить подписку, сначала подключи Telegram.",

  notif_title: "Уведомления",
  notif_intro: "Только для инструментов, которые сейчас работают в Студии. Когда Ellen откроет новый — его уведомления появятся здесь.",
  notif_need_tg: "Чтобы их получать, подключи Telegram выше.",
  notif_none: "Сейчас уведомлений нет.",
  group_general: "Общие",
  prefs: {
    ellen_news: { label: "Сообщения от Ellen", when: "Редко", tip: "Новости, анонсы и особые предложения от самой Ellen. Приходят редко." },
    weekly_card: { label: "Карта недели", when: "Каждый понедельник", tip: "В понедельник — напоминание вытянуть карту, которая задаст тон неделе. Ссылка ведёт прямо к Карте дня." },
    daily_card: { label: "Карта дня", when: "Каждый день", tip: "Ежедневное напоминание вытянуть карту дня." },
    eclipse_alerts: { label: "Затмения", when: "За 12–36 часов", tip: "Предупреждение перед солнечным или лунным затмением: дата и время в твоём поясе. Полутеневые затмения не присылаем — их не видно глазом." },
    moon_phase_peaks: { label: "Новая и Полная Луна", when: "Дважды в месяц", tip: "Момент Новой или Полной Луны, знак, в котором она стоит, и короткий совет, что с этим делать." },
    lunar_return: { label: "Лунное возвращение", when: "Раз в месяц", tip: "Раз в ~27 дней Луна возвращается туда, где была в момент твоего рождения, — начинается твой личный эмоциональный цикл. Нужны дата, время и город рождения." },
    daily_horoscope: { label: "Гороскоп дня", when: "Только в напряжённые дни", tip: "Утреннее сообщение только в дни повышенного давления, когда стоит беречь силы, — с окном удачи. В спокойные дни не беспокоим." },
    mercury_retrograde: { label: "Меркурий ретроградный", when: "Несколько раз в год", tip: "Когда Меркурий разворачивается назад и когда снова идёт вперёд: что в эти недели отложить, а что можно начинать." },
    solar_return: { label: "Солнечное возвращение", when: "Раз в год", tip: "В твой день рождения — поздравление и напоминание, что начинается новый личный год. Нужна дата рождения." },
  },
  prefs_saving: "Сохраняю…",
  prefs_saved: "Сохранено",
  prefs_err: "Не удалось сохранить. Попробуй ещё раз.",
  tz_title: "Часовой пояс",
  tz_tip: "В этом поясе показываем время в сообщениях (затмения, Новая Луна, окна удачи).",
  tz_default_note: "По умолчанию — Киев",
  tz_use_browser: "Взять с устройства",
  tz_now: "Сейчас у тебя",
  send_hour_title: "Время сообщений",
  send_hour_tip: "Пока бот присылает сообщения, включённые выше (карту дня, гороскоп, Луну), всем в одно время — каждый день в 08:00 по Киеву. Иногда они приходят чуть позже. Позже здесь можно будет выбрать свой час.",
  send_hour_fixed: "Каждый день в 08:00 по Киеву",
  send_lang_title: "Язык сообщений",
  send_lang_tip: "На этом языке бот пишет тебе в Telegram, и ссылки из сообщений открывают сайт на этом же языке.",

  del_title: "Удаление профиля",
  del_where: "Что мы храним: почту для входа, данные профиля, журнал карт дня, настройки уведомлений и связь с Telegram. Всё это лежит в базе данных сайта. Видишь эти данные ты, а Ellen — в админке.",
  del_device: "Ещё в этом браузере лежат последние карты дня и настройки инструментов.",
  del_button: "Удалить профиль",
  del_step1_title: "Удалить профиль?",
  del_step1_sub: "Вот что произойдёт",
  del_step1_points: [
    "Профиль, журнал карт и настройки исчезнут навсегда — восстановить их не получится.",
    "Почта для входа тоже будет стёрта. Вернуться можно, зарегистрировавшись заново.",
    "Записи на консультацию и переписку с Ellen это не затрагивает.",
  ],
  del_next: "Далее",
  del_back: "Назад",
  del_cancel: "Отмена",
  del_tg_title: "Уведомления в Telegram",
  del_tg_question: "Отписаться также от всех уведомлений бота в Telegram?",
  del_tg_yes: "Да, отписаться",
  del_tg_yes_desc: "Профиль удаляется полностью, сообщений больше не будет.",
  del_tg_no: "Нет, хочу и дальше их получать",
  del_tg_no_desc: "Сотрём имя, данные рождения и журнал карт. Останутся только почта, Telegram и настройки уведомлений. Уведомления, которым нужна дата рождения, прекратятся.",
  del_ch_title: "Канал Ellen",
  del_ch_question: "Выйти также из канала Ellen в Telegram?",
  del_ch_yes: "Да, выйти из канала",
  del_ch_no: "Нет, остаться в канале",
  del_ch_manual_note: "Бот не знает твой Telegram, поэтому из канала придётся выйти вручную — покажем как.",
  del_confirm_title: "Последний шаг",
  del_confirm_full: "Профиль будет удалён полностью, уведомления прекратятся.",
  del_confirm_keep: "Данные профиля будут стёрты; уведомления в Telegram останутся.",
  del_confirm_channel: "Из канала Ellen — выйти.",
  del_clear_device: "Также стереть данные в этом браузере (последние карты, настройки инструментов)",
  del_do_full: "Удалить навсегда",
  del_do_keep: "Стереть данные профиля",
  del_working: "Удаляю…",
  del_error: "Не удалось удалить. Попробуй ещё раз или напиши Ellen.",
  del_done_full: "Профиль удалён",
  del_done_keep: "Данные профиля стёрты",
  del_done_keep_text: "Аккаунт остался только для уведомлений в Telegram.",
  del_ch_removed: "Тебя больше нет в канале Ellen.",
  del_ch_not_member: "В канале Ellen тебя не было.",
  del_ch_manual: "Чтобы выйти из канала, открой его в Telegram, нажми на название вверху и выбери «Покинуть канал».",
  del_open_channel: "Открыть канал",
  del_home: "На главную",
  del_close: "Готово",

  sign_out: "Выйти из аккаунта",
};

const en: CabinetTexts = {
  tag: "Account",
  title: "Your account",
  sub: "Fill in your profile once: the Studio tools and the booking form fill themselves in.",
  signs: ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"],
  sign_tip: "Your Sun sign, from your birth date. Its symbol is in the background of this page.",
  sign_tip_label: "About your sign",
  no_sign: "Add your birth date and your sign appears here.",
  tip_label: (what) => `Why this: ${what}`,

  blocked_title: "Your account is blocked",
  blocked_reason: "Reason",
  blocked_text: "While the account is blocked you can't change your data or get notifications. You can still see your data and delete the profile.",
  blocked_contact: "If this is a mistake, write to Ellen",

  section_about: "About you",
  email: "Email",
  email_tip: "The email you sign in with. Only you and Ellen see it; it is never shown on the site.",
  signin_tg: "Sign-in",
  signin_tg_tip: "You sign in with Telegram: on the sign-in page, tap “Sign in with Telegram”. No email is needed.",
  add_email: {
    title: "Email for signing in",
    tip: "With an email you can sign in without Telegram too: on the sign-in page, choose “Sign in with email” and the code comes by email. Telegram stays linked.",
    text: "Right now you can only sign in with Telegram. Add your email to sign in with it too. If you already have an account with this email, we’ll merge them: your card journal, birth data and settings will be in one place, and Telegram stays linked.",
    label: "Your email",
    send: "Send code",
    sending: "Sending…",
    sent_to: "We sent a code to",
    code_label: "Code from the email",
    code_hint: "The email can take a few minutes. Not there? Check Spam.",
    confirm: "Confirm",
    confirming: "Checking…",
    resend: "Send again",
    resend_in: (s) => `Send again in ${s} s`,
    resent: "A new code is on its way.",
    change: "Another address",
    done_title: "Email added",
    done_text: "Now you can sign in with Telegram or with your email. If you had an account with this email, everything is already in it.",
    done_reloading: "Refreshing your account…",
    err_email: "Check the address: it looks like there’s a typo.",
    err_code: "That code doesn’t match. Check the digits or send a new one.",
    err_rate: "Too many tries. Wait a few minutes and try again.",
    err_send: "We couldn’t send the email. Try again a little later.",
    err_not_ready: "You can’t add an email right now. Try a little later.",
    err_merge: "We couldn’t merge the accounts. This code is used up: send a new one and try again.",
    contact: "Still not working? Write to us",
  },
  display_name: "What to call you",
  display_name_ph: "Olena",
  display_name_tip: "How the site addresses you: the letter on the account button, and your name in “Your personal weather”, the natal chart, the horoscope, Banana Tarot and the birthday greeting on Telegram.",
  full_name: "Full name",
  full_name_ph: "Olena Bilyk",
  full_name_tip: "First and last name as registered at birth. Numerology and compatibility compute your name numbers from them, and the booking form fills in your full name so Ellen knows who is booking.",
  section_birth: "Birth data",
  section_birth_tip: "A natal chart needs just three things: the date, time and city of birth. Nothing else.",
  birth_date: "Birth date",
  birth_date_tip: "The date sets your Sun sign, your numerology numbers, the year forecast and the birthday greeting.",
  birth_time: "Birth time",
  birth_time_tip: "The time sets your Ascendant, the houses and the exact position of the Moon. It is on your birth certificate, or ask your family.",
  time_unknown: "I don't know the exact time",
  time_unknown_tip_title: "What changes without the exact time",
  time_unknown_tip: [
    "We use 12:00 noon: that keeps the error smallest.",
    "The natal chart shows no Ascendant, MC or houses.",
    "The Moon in the chart is approximate: it moves up to 8° in half a day, so your Lunar Return can shift by up to half a day.",
    "Your Sun sign can be off only if the Sun changed sign on your birthday.",
    "Numerology and the card of the day don't depend on the time.",
  ],
  time_unknown_note: "Calculated for 12:00",
  birth_place: "Birth city",
  birth_place_ph: "Start typing — Kyiv, London, …",
  birth_place_tip: "The city gives the coordinates and time zone at your birth; the Ascendant and houses need them. Pick the city from the suggestions.",
  place_pick_hint: "Pick the city from the list to save its coordinates.",
  tz_birth: "Time zone at birth",
  unsaved: "Unsaved changes",
  save: "Save",
  saving: "Saving…",
  saved: "Saved",
  save_err: "Could not save. Please try again.",
  save_blocked: "The account is blocked: changes are not saved.",
  privacy: "Your profile is not public: only you and Ellen see it.",

  tg_title: "Telegram",
  tg_tip: "The Ellen Soul bot sends the notifications you choose below. Connecting takes one tap: the bot opens, press “Start”.",
  tg_unavailable: "Telegram is unavailable at the moment.",
  tg_not_linked: "Telegram is not connected yet",
  tg_connect: "Connect Telegram",
  tg_connecting: "Preparing the link…",
  tg_waiting: "Waiting for the bot to confirm…",
  tg_waiting_hint: "Press “Start” in the bot window. This page updates by itself.",
  tg_linked: "Telegram connected",
  test_send: "Send a test message",
  test_sending: "Sending…",
  test_sent: "Sent — check Telegram",
  test_err: "Could not send.",
  channel_title: "Ellen's channel",
  channel_tip: "Ellen's Telegram channel is t.me/ellen_soul_taro. It is separate from the bot's notifications: you can read the channel without the bot, and the other way round. “Check” shows whether you are in it.",
  sub_yes: "You're in Ellen's channel",
  sub_no: "You're not in Ellen's channel yet",
  sub_unknown: "Not checked yet",
  sub_open: "Open the channel",
  sub_check: "Check",
  sub_checking: "Checking…",
  sub_check_failed: "Couldn't check right now. Please try later.",
  sub_link_first: "Connect Telegram first to check your subscription.",

  notif_title: "Notifications",
  notif_intro: "Only for the Studio tools that are open now. When Ellen opens a new one, its notifications appear here.",
  notif_need_tg: "Connect Telegram above to get them.",
  notif_none: "No notifications at the moment.",
  group_general: "General",
  prefs: {
    ellen_news: { label: "Messages from Ellen", when: "Rarely", tip: "News, announcements and special offers from Ellen herself. They come rarely." },
    weekly_card: { label: "Card of the week", when: "Every Monday", tip: "On Mondays, a reminder to draw the card that sets the tone of your week. The link goes straight to Card of the Day." },
    daily_card: { label: "Card of the day", when: "Every day", tip: "A daily reminder to draw your card of the day." },
    eclipse_alerts: { label: "Eclipses", when: "12–36 hours ahead", tip: "A warning before a solar or lunar eclipse, with the date and time in your zone. Penumbral eclipses are left out: you can't see them." },
    moon_phase_peaks: { label: "New and Full Moon", when: "Twice a month", tip: "The moment of the New or Full Moon, the sign it is in, and a short tip on what to do with it." },
    lunar_return: { label: "Lunar Return", when: "Once a month", tip: "Every ~27 days the Moon comes back to where it was when you were born, and your personal emotional cycle begins. Needs your birth date, time and city." },
    daily_horoscope: { label: "Daily horoscope", when: "Only on tense days", tip: "A morning message only on high-pressure days, when it's worth taking care, with your window of luck. Calm days stay quiet." },
    mercury_retrograde: { label: "Mercury retrograde", when: "A few times a year", tip: "When Mercury turns back and when it moves forward again: what to put off in those weeks and what you can start." },
    solar_return: { label: "Solar Return", when: "Once a year", tip: "On your birthday: a greeting and a reminder that your new personal year begins. Needs your birth date." },
  },
  prefs_saving: "Saving…",
  prefs_saved: "Saved",
  prefs_err: "Could not save. Please try again.",
  tz_title: "Time zone",
  tz_tip: "Times in the messages (eclipses, New Moon, windows of luck) are shown in this zone.",
  tz_default_note: "Default — Kyiv",
  tz_use_browser: "Use my device's zone",
  tz_now: "Your time now",
  send_hour_title: "Message time",
  send_hour_tip: "For now the bot sends the messages switched on above (the card of the day, the horoscope, the Moon) to everyone at one time: every day at 08:00 Kyiv time. Now and then they come a little later. Later you will be able to choose your own hour here.",
  send_hour_fixed: "Every day at 08:00 Kyiv time",
  send_lang_title: "Message language",
  send_lang_tip: "The bot writes to you in Telegram in this language, and the links in its messages open the site in the same language.",

  del_title: "Delete profile",
  del_where: "What we keep: your sign-in email, your profile, your card-of-the-day journal, notification settings and the Telegram link. It all lives in the site's database. You see this data, and Ellen sees it in the admin panel.",
  del_device: "This browser also keeps your recent cards and tool settings.",
  del_button: "Delete profile",
  del_step1_title: "Delete your profile?",
  del_step1_sub: "Here is what happens",
  del_step1_points: [
    "Your profile, card journal and settings disappear for good; they can't be restored.",
    "Your sign-in email is erased too. You can come back by signing up again.",
    "Bookings and your messages with Ellen are not affected.",
  ],
  del_next: "Next",
  del_back: "Back",
  del_cancel: "Cancel",
  del_tg_title: "Telegram notifications",
  del_tg_question: "Also unsubscribe from all the bot's notifications on Telegram?",
  del_tg_yes: "Yes, unsubscribe",
  del_tg_yes_desc: "The whole profile is deleted; no more messages.",
  del_tg_no: "No, keep sending them",
  del_tg_no_desc: "We erase your name, birth data and card journal. Only your email, the Telegram link and notification settings stay. Notifications that need your birth date stop.",
  del_ch_title: "Ellen's channel",
  del_ch_question: "Also leave Ellen's channel on Telegram?",
  del_ch_yes: "Yes, leave the channel",
  del_ch_no: "No, stay in the channel",
  del_ch_manual_note: "The bot doesn't know your Telegram, so you'll leave the channel by hand; we'll show you how.",
  del_confirm_title: "Last step",
  del_confirm_full: "The whole profile is deleted and notifications stop.",
  del_confirm_keep: "Your profile data is erased; Telegram notifications stay.",
  del_confirm_channel: "You leave Ellen's channel.",
  del_clear_device: "Also clear this browser's data (recent cards, tool settings)",
  del_do_full: "Delete for good",
  del_do_keep: "Erase profile data",
  del_working: "Deleting…",
  del_error: "Couldn't delete. Please try again or write to Ellen.",
  del_done_full: "Profile deleted",
  del_done_keep: "Profile data erased",
  del_done_keep_text: "The account stays only for Telegram notifications.",
  del_ch_removed: "You have left Ellen's channel.",
  del_ch_not_member: "You weren't in Ellen's channel.",
  del_ch_manual: "To leave the channel, open it in Telegram, tap its name at the top and choose “Leave channel”.",
  del_open_channel: "Open the channel",
  del_home: "Go to the home page",
  del_close: "Done",

  sign_out: "Sign out",
};

export const CABINET_TEXTS: Record<Lang, CabinetTexts> = { uk, ru, en };
