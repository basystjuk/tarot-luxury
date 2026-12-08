/**
 * Texts of the sign-in page, uk / ru / en (owner 2026-12-07: Telegram,
 * Google, email with a code). The bot's replies: lib/auth/telegram-login-shared.
 */

export type SignInTexts = {
  /** The browser tab and search snippet (the page itself is kept out of search). */
  meta_title: string;
  meta_desc: string;
  tag: string;
  title: string;
  sub: string;
  // The choice
  tg_button: string;
  tg_hint: string;
  tg_preparing: string;
  google_button: string;
  google_redirecting: string;
  google_webview_note: string;
  email_button: string;
  other_ways: string;
  // Email: the address
  email_label: string;
  email_ph: string;
  email_submit: string;
  email_sending: string;
  // Email: the code
  code_title: string;
  code_sent_to: string;
  code_hint: string;
  code_label: string;
  code_submit: string;
  code_checking: string;
  code_resend: string;
  code_resend_in: (seconds: number) => string;
  code_resent: string;
  code_other_email: string;
  // Telegram: waiting for the bot
  tg_wait_title: string;
  tg_wait_steps: string[];
  tg_waiting: string;
  tg_open_again: string;
  tg_expired: string;
  tg_retry: string;
  tg_failed: string;
  signing_in: string;
  // Errors
  err_email_format: string;
  err_send: string;
  err_rate: string;
  err_code: string;
  err_link: string;
  err_oauth: string;
  // Footer
  privacy: string;
  unconfigured: string;
};

const uk: SignInTexts = {
  meta_title: "Вхід до кабінету",
  meta_desc: "Увійди до кабінету Ellen Soul через Telegram, Google чи пошту. Окремо реєструватися не треба.",
  tag: "Кабінет",
  title: "Увійди до кабінету",
  sub: "Обери зручний спосіб. Окремо реєструватися не треба: перший вхід сам створює кабінет.",
  tg_button: "Увійти через Telegram",
  tg_hint: "Найпростіше: одне підтвердження в боті. Туди ж приходитимуть сповіщення.",
  tg_preparing: "Готуємо вхід…",
  google_button: "Увійти через Google",
  google_redirecting: "Відкриваємо Google…",
  google_webview_note: "Вхід через Google працює у звичайному браузері — Safari чи Chrome.",
  email_button: "Увійти поштою",
  other_ways: "Інші способи входу",
  email_label: "Email",
  email_ph: "Ваша пошта",
  email_submit: "Надіслати код",
  email_sending: "Надсилаємо…",
  code_title: "Перевір пошту",
  code_sent_to: "Ми надіслали лист на",
  code_hint: "Введи код із листа або просто натисни посилання в ньому. Лист може потрапити в «Промоакції» чи «Спам».",
  code_label: "Код із листа",
  code_submit: "Увійти",
  code_checking: "Перевіряємо…",
  code_resend: "Надіслати лист ще раз",
  code_resend_in: (s) => `Надіслати ще раз можна через ${s} с`,
  code_resent: "Новий лист надіслано.",
  code_other_email: "Інша пошта",
  tg_wait_title: "Підтверди вхід у Telegram",
  tg_wait_steps: [
    "У боті Ellen Soul натисни Start, якщо бот про це попросить.",
    "Натисни кнопку «Увійти на сайт».",
    "Повернись сюди: кабінет відкриється сам.",
  ],
  tg_waiting: "Чекаємо підтвердження…",
  tg_open_again: "Відкрити Telegram",
  tg_expired: "Час на вхід минув. Спробуй ще раз — це кілька секунд.",
  tg_retry: "Спробувати ще раз",
  tg_failed: "Вхід через Telegram зараз не вдався. Спробуй ще раз або увійди поштою.",
  signing_in: "Входимо…",
  err_email_format: "Перевір формат email.",
  err_send: "Не вдалось надіслати. Спробуй ще раз через хвилину.",
  err_rate: "Забагато спроб. Зачекай хвилину й спробуй ще раз.",
  err_code: "Код не підходить або застарів. Перевір цифри чи надішли новий лист.",
  err_link: "Посилання для входу застаріло або вже використане. Увійди ще раз.",
  err_oauth: "Вхід через Google не завершено. Спробуй ще раз або обери інший спосіб.",
  privacy: "Без паролів і без номера телефону. Пошта чи Telegram потрібні лише для входу та сповіщень, які ти вмикаєш у кабінеті.",
  unconfigured: "Кабінет тимчасово недоступний. Спробуй пізніше.",
};

const ru: SignInTexts = {
  meta_title: "Вход в кабинет",
  meta_desc: "Войди в кабинет Ellen Soul через Telegram, Google или почту. Отдельно регистрироваться не нужно.",
  tag: "Кабинет",
  title: "Войди в кабинет",
  sub: "Выбери удобный способ. Отдельно регистрироваться не нужно: первый вход сам создаёт кабинет.",
  tg_button: "Войти через Telegram",
  tg_hint: "Проще всего: одно подтверждение в боте. Туда же будут приходить уведомления.",
  tg_preparing: "Готовим вход…",
  google_button: "Войти через Google",
  google_redirecting: "Открываем Google…",
  google_webview_note: "Вход через Google работает в обычном браузере — Safari или Chrome.",
  email_button: "Войти по почте",
  other_ways: "Другие способы входа",
  email_label: "Email",
  email_ph: "Ваша почта",
  email_submit: "Отправить код",
  email_sending: "Отправляем…",
  code_title: "Проверь почту",
  code_sent_to: "Мы отправили письмо на",
  code_hint: "Введи код из письма или просто нажми ссылку в нём. Письмо может попасть в «Промоакции» или «Спам».",
  code_label: "Код из письма",
  code_submit: "Войти",
  code_checking: "Проверяем…",
  code_resend: "Отправить письмо ещё раз",
  code_resend_in: (s) => `Отправить ещё раз можно через ${s} с`,
  code_resent: "Новое письмо отправлено.",
  code_other_email: "Другая почта",
  tg_wait_title: "Подтверди вход в Telegram",
  tg_wait_steps: [
    "В боте Ellen Soul нажми Start, если бот об этом попросит.",
    "Нажми кнопку «Войти на сайт».",
    "Вернись сюда: кабинет откроется сам.",
  ],
  tg_waiting: "Ждём подтверждения…",
  tg_open_again: "Открыть Telegram",
  tg_expired: "Время на вход вышло. Попробуй ещё раз — это несколько секунд.",
  tg_retry: "Попробовать ещё раз",
  tg_failed: "Вход через Telegram сейчас не удался. Попробуй ещё раз или войди по почте.",
  signing_in: "Входим…",
  err_email_format: "Проверь формат email.",
  err_send: "Не удалось отправить. Попробуй ещё раз через минуту.",
  err_rate: "Слишком много попыток. Подожди минуту и попробуй ещё раз.",
  err_code: "Код не подходит или устарел. Проверь цифры или отправь новое письмо.",
  err_link: "Ссылка для входа устарела или уже использована. Войди ещё раз.",
  err_oauth: "Вход через Google не завершён. Попробуй ещё раз или выбери другой способ.",
  privacy: "Без паролей и без номера телефона. Почта или Telegram нужны только для входа и уведомлений, которые ты включаешь в кабинете.",
  unconfigured: "Кабинет временно недоступен. Попробуй позже.",
};

const en: SignInTexts = {
  meta_title: "Sign in",
  meta_desc: "Sign in to your Ellen Soul account with Telegram, Google or email. There is no separate sign-up.",
  tag: "Account",
  title: "Sign in to your account",
  sub: "Choose the way that suits you. There is no separate sign-up: your first sign-in creates the account.",
  tg_button: "Sign in with Telegram",
  tg_hint: "The simplest: one tap in the bot. Your notifications will come there too.",
  tg_preparing: "Getting ready…",
  google_button: "Sign in with Google",
  google_redirecting: "Opening Google…",
  google_webview_note: "Signing in with Google works in a regular browser — Safari or Chrome.",
  email_button: "Sign in with email",
  other_ways: "Other ways to sign in",
  email_label: "Email",
  email_ph: "Your email",
  email_submit: "Send the code",
  email_sending: "Sending…",
  code_title: "Check your inbox",
  code_sent_to: "We sent an email to",
  code_hint: "Enter the code from the email, or just tap the link in it. The email may land in Promotions or Spam.",
  code_label: "Code from the email",
  code_submit: "Sign in",
  code_checking: "Checking…",
  code_resend: "Send the email again",
  code_resend_in: (s) => `You can send it again in ${s} s`,
  code_resent: "A new email is on its way.",
  code_other_email: "Use another email",
  tg_wait_title: "Confirm in Telegram",
  tg_wait_steps: [
    "In the Ellen Soul bot, tap Start if the bot asks for it.",
    "Tap the “Sign in to the site” button.",
    "Come back here: your account will open by itself.",
  ],
  tg_waiting: "Waiting for your confirmation…",
  tg_open_again: "Open Telegram",
  tg_expired: "The time to sign in ran out. Try again — it takes a few seconds.",
  tg_retry: "Try again",
  tg_failed: "Signing in with Telegram didn't work just now. Try again, or sign in with email.",
  signing_in: "Signing you in…",
  err_email_format: "Please check the email format.",
  err_send: "Could not send. Please try again in a minute.",
  err_rate: "Too many attempts. Wait a minute and try again.",
  err_code: "That code doesn't match or has expired. Check the digits or send a new email.",
  err_link: "The sign-in link has expired or was already used. Please sign in again.",
  err_oauth: "Signing in with Google was not completed. Try again or choose another way.",
  privacy: "No passwords and no phone number. Your email or Telegram is used only to sign in and for the notifications you turn on in your account.",
  unconfigured: "The account area is temporarily unavailable. Please try later.",
};

export const SIGN_IN_TEXTS: Record<"uk" | "ru" | "en", SignInTexts> = { uk, ru, en };
