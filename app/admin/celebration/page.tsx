"use client";

import { useState } from "react";
import { Eye, Plus } from "lucide-react";
import { CELEBRATION_THEMES, DEFAULT_CELEBRATION, todayLocalISO, type CelebrationConfig } from "@/lib/celebration";
import { DEFAULT_SNOW, SNOW_AMOUNTS, type SnowAmount, type SnowConfig } from "@/lib/snow";
import {
  COVERS,
  DEFAULT_NEWYEAR,
  ORNAMENTS,
  SHEEN_PERIODS,
  WISH_MODES,
  lastFestiveDay,
  normalizeNewYear,
  type Lang3,
  type NewYearConfig,
  type SheenPeriod,
  type WishMode,
} from "@/lib/newyear";
import { studioDayISO } from "@/lib/time/day";
import { useContentKey } from "@/components/admin/content-context";
import { formatDays, plural } from "@/components/admin/format";
import {
  Badge,
  Button,
  Card,
  LangTabs,
  LANGS,
  MoveDeleteControls,
  PageHeader,
  PictureChoice,
  SectionHeading,
  SelectField,
  SwitchRow,
  TextAreaField,
  TextField,
  ToggleChip,
  buttonVariants,
  moveItem,
  useConfirm,
  type Lang,
} from "@/components/admin/ui";
import { COVER_ART } from "@/components/newyear/covers";
import { cn } from "@/lib/utils";

interface Schedule {
  enabled: boolean;
  startDate: string;
  endDate: string;
}

const blank = (v: string) => v.trim() === "";
const missingIn = (...texts: Lang3[]) => ({
  uk: texts.some((t) => blank(t.uk)),
  ru: texts.some((t) => blank(t.ru)),
  en: texts.some((t) => blank(t.en)),
});

export default function CelebrationPage() {
  return (
    <>
      <PageHeader
        title="Сніг і свята"
        description="Що прикрашає сайт і в які дні. Кнопка «Переглянути» показує прикрасу одразу, хоч би які дати стояли, і бачите її лише ви."
      />
      <div className="space-y-4 lg:space-y-6">
        <SnowCard />
        <NewYearSection />
        <CelebrationCard />
      </div>
    </>
  );
}

function SnowCard() {
  const [stored, save] = useContentKey<SnowConfig>("snow", DEFAULT_SNOW);
  const [newyear] = useContentKey<unknown>("newyear", DEFAULT_NEWYEAR);
  const snow = { ...DEFAULT_SNOW, ...stored };
  const update = (patch: Partial<SnowConfig>) => save({ ...snow, ...patch });
  const festiveEnd = lastFestiveDay(newyear);

  return (
    <Card
      title="Сніг"
      description="Падає на всіх сторінках, лягає на картки, кнопки й лінії. Курсор або палець його здуває."
      actions={<Status schedule={snow} today={studioDayISO()} preview={`/uk?snow=${snow.amount}`} />}
    >
      <div className="grid items-start gap-4 lg:grid-cols-2 lg:gap-x-10">
        <div className="divide-y divide-[var(--sand-100)]">
          <SwitchRow
            label="Сніг увімкнено"
            description="Сніжинка «Сніг» у шапці сайту (на телефоні — у меню) ховає для відвідувача сніг разом з усіма новорічними прикрасами."
            checked={snow.enabled}
            onChange={(enabled) => update({ enabled })}
          />
          <SwitchRow
            label="Новорічні прикраси"
            description="Гірлянда під шапкою, сани з подарунками й сніговик над футером. У ті самі дні, що й сніг; сніжинка ховає їх разом з усім новорічним."
            checked={snow.decor}
            onChange={(decor) => update({ decor })}
          />
          <SwitchRow
            label="Гірлянда вмикається хвилею"
            description="Раз за візит: лампочки загоряються зліва направо за 1,2 с."
            checked={snow.garlandWave}
            onChange={(garlandWave) => update({ garlandWave })}
          />
        </div>
        <div className="space-y-4">
          <SelectField
            label="Сила снігу"
            value={snow.amount}
            onChange={(amount) => update({ amount: amount as SnowAmount })}
            options={SNOW_AMOUNTS.map((a) => ({ value: a.id, label: a.label }))}
          />
          <SelectField
            label="Яскравість гірлянди"
            value={snow.garlandBright ? "bright" : "before"}
            onChange={(v) => update({ garlandBright: v === "bright" })}
            options={[
              { value: "bright", label: "Яскравіша" },
              { value: "before", label: "Як було" },
            ]}
            hint="Яскравіша — з теплим ореолом, лампочки менше пригасають, коли блимають."
          />
          <Days
            schedule={snow}
            onChange={update}
            endHint={
              festiveEnd && snow.endDate > festiveEnd
                ? `Новорічні прикраси — до ${formatDays(festiveEnd)}. Щоб сніг закінчився разом з ними, поставте цю дату й натисніть «Зберегти».`
                : undefined
            }
          />
        </div>
      </div>
    </Card>
  );
}

// ── Новий рік 2027 ───────────────────────────────────────────────────────

type Part = keyof NewYearConfig;
type SetPart = <K extends Part>(part: K, value: NewYearConfig[K]) => void;

function NewYearSection() {
  const [stored, save] = useContentKey<unknown>("newyear", DEFAULT_NEWYEAR);
  // Fills what is missing, keeps what is typed (even empty), so that editing does not jump.
  const ny = normalizeNewYear(stored);
  const set: SetPart = (part, value) => save({ ...ny, [part]: value });
  const today = studioDayISO();

  return (
    <>
      <SectionHeading
        title="Новий рік 2027"
        description="Кожна прикраса — окрема картка: вимикач, дати й тексти трьома мовами. Дати — за Києвом; відлік і салют — за часом самої людини. Сніжинка в шапці вимикає для відвідувача все це разом; логотип лишається."
      />
      {/* minmax(0, 1fr) columns: a long wish in the list is cut with «…», it does not widen the page. */}
      <div className="grid grid-cols-1 items-start gap-4 lg:gap-6 xl:grid-cols-2">
        <div className="min-w-0 space-y-4 lg:space-y-6">
          <LogoCard ny={ny} set={set} />
          <SkyCard ny={ny} set={set} today={today} />
          <WishesCard ny={ny} set={set} today={today} />
          <BurstCard ny={ny} set={set} today={today} />
        </div>
        <div className="min-w-0 space-y-4 lg:space-y-6">
          <OrnamentsCard ny={ny} set={set} today={today} />
          <CountdownCard ny={ny} set={set} today={today} />
          <YearCardCard ny={ny} set={set} today={today} />
        </div>
      </div>
    </>
  );
}

interface PartProps {
  ny: NewYearConfig;
  set: SetPart;
  today: string;
}

function LogoCard({ ny, set }: Omit<PartProps, "today">) {
  const logo = ny.logo;
  return (
    <Card
      title="Логотип: відблиск і зірочка"
      description="Назавжди, без дат: шапка й футер."
      actions={
        <>
          {logo.enabled ? <Badge tone="gold">Постійно</Badge> : <Badge tone="muted">Вимкнено</Badge>}
          <PreviewLink href="/uk?ny=logo" />
        </>
      }
    >
      <div className="space-y-4">
        <SwitchRow
          label="Відблиск і зірочка"
          description="Світло пробігає по літерах, поруч мерехтить зірочка."
          checked={logo.enabled}
          onChange={(enabled) => set("logo", { ...logo, enabled })}
        />
        <SelectField
          label="Відблиск"
          value={String(logo.period)}
          onChange={(v) => set("logo", { ...logo, period: Number(v) as SheenPeriod })}
          options={SHEEN_PERIODS.map((p) => ({ value: String(p), label: `Раз на ${p} секунд` }))}
        />
      </div>
    </Card>
  );
}

function SkyCard({ ny, set, today }: PartProps) {
  const sky = ny.sky;
  const [lang, setLang] = useState<Lang>("uk");
  const update = (patch: Partial<typeof sky>) => set("sky", { ...sky, ...patch });
  return (
    <Card
      title="Зоряний футер"
      description="Футер стає нічним небом; раз на 30–40 с — падаюча зірка."
      actions={<Status schedule={sky} today={today} preview="/uk?ny=sky" />}
    >
      <div className="space-y-4">
        <SwitchRow label="Зоряне небо увімкнено" checked={sky.enabled} onChange={(enabled) => update({ enabled })} />
        <TextsHeader lang={lang} onChange={setLang} missing={missingIn(sky.label)} />
        <TextField
          label="Напис під падаючою зіркою"
          value={sky.label[lang]}
          onChange={(v) => update({ label: { ...sky.label, [lang]: v } })}
          maxLength={40}
          error={lang === "uk" && blank(sky.label.uk) ? "Потрібен текст українською" : null}
        />
        <Days schedule={sky} onChange={update} />
      </div>
    </Card>
  );
}

function WishesCard({ ny, set, today }: PartProps) {
  const wishes = ny.wishes;
  const list = wishes.list;
  const [editing, setEditing] = useState(0);
  const confirm = useConfirm();
  const update = (patch: Partial<typeof wishes>) => set("wishes", { ...wishes, ...patch });
  const current = Math.max(0, Math.min(editing, list.length - 1));
  const write = (i: number, lang: Lang, text: string) => update({ list: list.map((w, j) => (j === i ? { ...w, [lang]: text } : w)) });
  const add = () => {
    update({ list: [...list, { uk: "", ru: "", en: "" }] });
    setEditing(list.length);
  };
  const remove = async (i: number) => {
    const ok = await confirm({ title: `Видалити побажання ${i + 1}?`, description: list[i].uk || undefined, confirmLabel: "Видалити" });
    if (!ok) return;
    update({ list: list.filter((_, j) => j !== i) });
    setEditing(current > i ? current - 1 : current);
  };

  return (
    <Card
      title="Побажання від Ellen Soul"
      description="У футері щоразу інше побажання, з підписом. З 1 січня, поки світить зоряний футер."
      actions={<Status schedule={wishes} today={today} preview="/uk?ny=sky,wishes" />}
    >
      <div className="space-y-4">
        <SwitchRow label="Побажання увімкнено" checked={wishes.enabled} onChange={(enabled) => update({ enabled })} />
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm font-medium text-[var(--warm-900)]">Побажання</span>
            <span className="text-xs text-[var(--muted)]">{plural(list.length, "побажання", "побажання", "побажань")} · у кожного 3 мови</span>
          </div>
          {list.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--sand-200)] p-3.5 text-center text-sm text-[var(--muted)]">
              Порожньо — додайте перше побажання
            </p>
          ) : (
            <ol className="space-y-2">
              {list.map((wish, i) => (
                <li
                  key={i}
                  className={cn(
                    "flex items-center gap-1 rounded-xl border py-1 pl-3 pr-1",
                    i === current
                      ? "border-[var(--gold-400)] bg-white shadow-[0_0_0_3px_rgba(212,168,83,0.15)]"
                      : "border-[var(--sand-100)] bg-[var(--cream-50)]",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setEditing(i)}
                    aria-pressed={i === current}
                    className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left sm:min-h-9"
                  >
                    <span className="w-4 shrink-0 text-sm tabular-nums text-[var(--gold-600)]">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-sm text-[var(--warm-900)]">
                      {wish.uk.trim() || <em className="text-[var(--muted)]">Без тексту українською</em>}
                    </span>
                  </button>
                  <MoveDeleteControls
                    index={i}
                    count={list.length}
                    onMove={(from, to) => {
                      update({ list: moveItem(list, from, to) });
                      setEditing(to);
                    }}
                    onDelete={() => void remove(i)}
                    deleteLabel={`Видалити побажання ${i + 1}`}
                  />
                </li>
              ))}
            </ol>
          )}
          <Button variant="secondary" onClick={add}>
            <Plus size={16} aria-hidden /> Додати побажання
          </Button>
        </div>
        {list.length > 0 && (
          <div className="space-y-3 rounded-xl border border-[var(--sand-100)] bg-[var(--cream-100)] p-3.5">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--gold-600)]">Редагуєте побажання {current + 1}</p>
            {LANGS.map((l) => (
              <TextAreaField
                key={l.id}
                label={`${l.short} · ${l.name}`}
                value={list[current][l.id]}
                onChange={(v) => write(current, l.id, v)}
                rows={2}
                maxLength={140}
                error={l.id === "uk" && blank(list[current].uk) ? "Потрібен текст українською" : null}
              />
            ))}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Підпис" value={wishes.signature} onChange={(signature) => update({ signature })} placeholder="Ellen Soul" maxLength={40} />
          <SelectField
            label="Показувати"
            value={wishes.mode}
            onChange={(mode) => update({ mode: mode as WishMode })}
            options={WISH_MODES.map((m) => ({ value: m.id, label: m.label }))}
            hint="Щоразу інше — нове на кожній сторінці. Одне на день — однакове для всіх цього дня."
          />
        </div>
        <Days schedule={wishes} onChange={update} />
      </div>
    </Card>
  );
}

function BurstCard({ ny, set, today }: PartProps) {
  const burst = ny.burst;
  const update = (patch: Partial<typeof burst>) => set("burst", { ...burst, ...patch });
  return (
    <Card
      title="Золотий салют"
      description="Раз на людину, опівночі за її часом, на першій сторінці, яку вона відкрила. Без звуку."
      actions={<Status schedule={burst} today={today} preview="/uk?ny=burst" />}
    >
      <div className="space-y-4">
        <SwitchRow
          label="Салют увімкнено"
          description="Привітання — те саме, що в «Тихому відліку»."
          checked={burst.enabled}
          onChange={(enabled) => update({ enabled })}
        />
        <Days schedule={burst} onChange={update} endHint="Дні — за календарем самої людини." />
      </div>
    </Card>
  );
}

function OrnamentsCard({ ny, set, today }: PartProps) {
  const orn = ny.ornaments;
  const update = (patch: Partial<typeof orn>) => set("ornaments", { ...orn, ...patch });
  return (
    <Card
      title="Підвіски-символи"
      description="Тонкі золоті підвіски на першому екрані головної."
      actions={<Status schedule={orn} today={today} preview="/uk?ny=ornaments" />}
    >
      <div className="space-y-4">
        <div className="divide-y divide-[var(--sand-100)]">
          <SwitchRow label="Підвіски увімкнено" description="Головний вимикач." checked={orn.enabled} onChange={(enabled) => update({ enabled })} />
          <SwitchRow
            label="На телефоні — від руху"
            description="На Android — від нахилу телефона. На iPhone гойдаються самі, як на ПК: дозволу не питаємо."
            checked={orn.motion}
            onChange={(motion) => update({ motion })}
          />
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium text-[var(--warm-900)]">Символи</p>
          <div className="flex flex-wrap gap-2">
            {ORNAMENTS.map((o) => (
              <ToggleChip
                key={o.id}
                pressed={orn.symbols.includes(o.id)}
                onChange={(on) =>
                  update({ symbols: ORNAMENTS.map((s) => s.id).filter((id) => (id === o.id ? on : orn.symbols.includes(id))) })
                }
              >
                {o.label}
              </ToggleChip>
            ))}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
            {orn.symbols.length ? "На телефоні — два: куля зі сніговиком і зірка." : "Не обрано жодної — підвісок не буде."}
          </p>
        </div>
        <Days schedule={orn} onChange={update} />
      </div>
    </Card>
  );
}

function CountdownCard({ ny, set, today }: PartProps) {
  const cd = ny.countdown;
  const [lang, setLang] = useState<Lang>("uk");
  const update = (patch: Partial<typeof cd>) => set("countdown", { ...cd, ...patch });
  return (
    <Card
      title="Тихий відлік"
      description="Рамка під кнопкою на першому екрані головної. Лише цифри, без підписів. Рахує до опівночі за часом людини (пояс — з кабінету, інакше з браузера), секунди звіряє з точним часом сервера."
      actions={<Status schedule={cd} today={today} preview="/uk?ny=countdown" />}
    >
      <div className="space-y-4">
        <SwitchRow label="Відлік увімкнено" checked={cd.enabled} onChange={(enabled) => update({ enabled })} />
        <TextsHeader lang={lang} onChange={setLang} missing={missingIn(cd.title, cd.greeting)} />
        <TextField
          label="Заголовок"
          value={cd.title[lang]}
          onChange={(v) => update({ title: { ...cd.title, [lang]: v } })}
          maxLength={32}
          hint="На ПК — у два рядки: другий починається з року."
          error={lang === "uk" && blank(cd.title.uk) ? "Потрібен текст українською" : null}
        />
        <TextField
          label="Привітання опівночі"
          value={cd.greeting[lang]}
          onChange={(v) => update({ greeting: { ...cd.greeting, [lang]: v } })}
          maxLength={32}
          hint="Його ж показує золотий салют."
          error={lang === "uk" && blank(cd.greeting.uk) ? "Потрібен текст українською" : null}
        />
        <Days schedule={cd} onChange={update} endHint="Опівночі 1 січня — привітання; після останнього дня рамка зникає." />
      </div>
    </Card>
  );
}

function YearCardCard({ ny, set, today }: PartProps) {
  const card = ny.card;
  const [lang, setLang] = useState<Lang>("uk");
  const update = (patch: Partial<typeof card>) => set("card", { ...card, ...patch });
  const cover = COVERS.find((c) => c.id === card.cover) ?? COVERS[0];
  const href = card.href.trim();
  const hrefOk = (href.startsWith("/") && !href.startsWith("//")) || /^https?:\/\/\S+$/i.test(href);
  return (
    <Card
      title="Блок «Карта 2027»"
      description="Одразу після першого екрана головної."
      actions={<Status schedule={card} today={today} preview="/uk?ny=card" />}
    >
      <div className="space-y-4">
        <SwitchRow label="Блок увімкнено" checked={card.enabled} onChange={(enabled) => update({ enabled })} />
        <div>
          <p className="mb-2 text-sm font-medium text-[var(--warm-900)]">Сорочка карти</p>
          <div className="flex flex-wrap gap-3 p-1">
            {COVERS.map((c) => {
              const Art = COVER_ART[c.id];
              return (
                <PictureChoice key={c.id} label={`Сорочка «${c.label}»`} selected={card.cover === c.id} onSelect={() => update({ cover: c.id })}>
                  <Art />
                </PictureChoice>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
            Обрано: «{cover.label}» — {cover.note}
          </p>
        </div>
        <TextsHeader lang={lang} onChange={setLang} missing={missingIn(card.title, card.text, card.button)} />
        <TextField
          label="Заголовок"
          value={card.title[lang]}
          onChange={(v) => update({ title: { ...card.title, [lang]: v } })}
          maxLength={48}
          error={lang === "uk" && blank(card.title.uk) ? "Потрібен текст українською" : null}
        />
        <TextAreaField
          label="Текст Ellen"
          value={card.text[lang]}
          onChange={(v) => update({ text: { ...card.text, [lang]: v } })}
          rows={4}
          maxLength={260}
          error={lang === "uk" && blank(card.text.uk) ? "Потрібен текст українською" : null}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Кнопка"
            value={card.button[lang]}
            onChange={(v) => update({ button: { ...card.button, [lang]: v } })}
            maxLength={32}
            error={lang === "uk" && blank(card.button.uk) ? "Потрібен текст українською" : null}
          />
          <TextField
            label="Посилання"
            value={card.href}
            onChange={(v) => update({ href: v })}
            hint="Сторінка сайту без мови, як /studio/year-forecast, або повна адреса https://"
            error={hrefOk ? null : "Має починатися з / або https://"}
          />
        </div>
        <Days schedule={card} onChange={update} />
      </div>
    </Card>
  );
}

/** «Тексти» and the language switch above the texts of a card. */
function TextsHeader({ lang, onChange, missing }: { lang: Lang; onChange: (lang: Lang) => void; missing: Partial<Record<Lang, boolean>> }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="text-sm font-medium text-[var(--warm-900)]">Тексти</span>
      <LangTabs value={lang} onChange={onChange} missing={missing} />
    </div>
  );
}

function CelebrationCard() {
  const [stored, save] = useContentKey<CelebrationConfig>("celebration", DEFAULT_CELEBRATION);
  const cel = { ...DEFAULT_CELEBRATION, ...stored };
  const update = (patch: Partial<CelebrationConfig>) => save({ ...cel, ...patch });

  return (
    <Card
      title="Святкова анімація"
      description="Повноекранна сцена при вході й прикраси по сайту, без тексту і логотипів."
      actions={<Status schedule={cel} today={todayLocalISO()} preview="/uk?celebrate=1" />}
    >
      <div className="grid items-start gap-4 lg:grid-cols-2 lg:gap-x-10">
        <div className="divide-y divide-[var(--sand-100)]">
          <SwitchRow label="Анімація увімкнена" description="Головний вимикач." checked={cel.enabled} onChange={(enabled) => update({ enabled })} />
          <SwitchRow label="Кінематографічний вступ" description="Повноекранна сцена при вході (раз на відвідувача)." checked={cel.intro} onChange={(intro) => update({ intro })} />
          <SwitchRow label="Жива атмосфера" description="Частинки, зорепади, магія курсора, сцена у футері, святкова вкладка." checked={cel.atmosphere} onChange={(atmosphere) => update({ atmosphere })} />
        </div>
        <div className="space-y-4">
          <SelectField
            label="Тема"
            value={cel.theme}
            onChange={(theme) => update({ theme: theme as CelebrationConfig["theme"] })}
            options={CELEBRATION_THEMES.map((t) => ({ value: t.id, label: t.label }))}
          />
          <TextField label="Назва (лише для вас)" value={cel.title} onChange={(title) => update({ title })} placeholder="День народження Ellen" />
          <Days schedule={cel} onChange={update} />
        </div>
      </div>
    </Card>
  );
}

function PreviewLink({ href }: { href: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "secondary", size: "sm" })}>
      <Eye size={14} aria-hidden /> Переглянути
    </a>
  );
}

/** Whether it is on the site today, and the way to see it on any day. */
function Status({ schedule, today, preview }: { schedule: Schedule; today: string; preview: string }) {
  const { enabled, startDate, endDate } = schedule;
  return (
    <>
      {!enabled ? (
        <Badge tone="muted">Вимкнено</Badge>
      ) : !startDate || !endDate || startDate > endDate ? (
        <Badge tone="danger">Перевірте дати</Badge>
      ) : today < startDate ? (
        <Badge>Почнеться {formatDays(startDate)}</Badge>
      ) : today > endDate ? (
        <Badge tone="muted">Закінчилось {formatDays(endDate)}</Badge>
      ) : (
        <Badge tone="success">Зараз на сайті</Badge>
      )}
      <PreviewLink href={preview} />
    </>
  );
}

function Days({ schedule, onChange, endHint }: { schedule: Schedule; onChange: (patch: Partial<Schedule>) => void; endHint?: string }) {
  const { startDate, endDate } = schedule;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField
        label="Показувати з"
        type="date"
        value={startDate}
        onChange={(day) => onChange({ startDate: day })}
        error={startDate ? null : "Вкажіть дату"}
      />
      <TextField
        label="До (включно)"
        type="date"
        value={endDate}
        onChange={(day) => onChange({ endDate: day })}
        hint={endHint}
        error={!endDate ? "Вкажіть дату" : startDate > endDate ? "Кінець раніше за початок" : null}
      />
    </div>
  );
}
