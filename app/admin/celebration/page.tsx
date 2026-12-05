"use client";

import { Eye } from "lucide-react";
import { CELEBRATION_THEMES, DEFAULT_CELEBRATION, todayLocalISO, type CelebrationConfig } from "@/lib/celebration";
import { DEFAULT_SNOW, SNOW_AMOUNTS, type SnowAmount, type SnowConfig } from "@/lib/snow";
import { studioDayISO } from "@/lib/time/day";
import { useContentKey } from "@/components/admin/content-context";
import { formatDays } from "@/components/admin/format";
import { Badge, Card, PageHeader, SelectField, SwitchRow, TextField, buttonVariants } from "@/components/admin/ui";

interface Schedule {
  enabled: boolean;
  startDate: string;
  endDate: string;
}

export default function CelebrationPage() {
  return (
    <>
      <PageHeader
        title="Сніг і свята"
        description="Що прикрашає сайт і в які дні. Кнопка «Переглянути» показує прикрасу одразу, хоч би які дати стояли, і бачите її лише ви."
      />
      <div className="space-y-4 lg:space-y-6">
        <SnowCard />
        <CelebrationCard />
      </div>
    </>
  );
}

function SnowCard() {
  const [stored, save] = useContentKey<SnowConfig>("snow", DEFAULT_SNOW);
  const snow = { ...DEFAULT_SNOW, ...stored };
  const update = (patch: Partial<SnowConfig>) => save({ ...snow, ...patch });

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
            description="Відвідувач може сховати сніг для себе: сніжинка в шапці сайту, на телефоні в меню."
            checked={snow.enabled}
            onChange={(enabled) => update({ enabled })}
          />
          <SwitchRow
            label="Новорічні прикраси"
            description="Гірлянда під шапкою, сани з подарунками й сніговик над футером. У ті самі дні, що й сніг; відвідувач ховає їх разом зі снігом."
            checked={snow.decor}
            onChange={(decor) => update({ decor })}
          />
        </div>
        <div className="space-y-4">
          <SelectField
            label="Сила снігу"
            value={snow.amount}
            onChange={(amount) => update({ amount: amount as SnowAmount })}
            options={SNOW_AMOUNTS.map((a) => ({ value: a.id, label: a.label }))}
          />
          <Days schedule={snow} onChange={update} />
        </div>
      </div>
    </Card>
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
      <a href={preview} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "secondary", size: "sm" })}>
        <Eye size={14} aria-hidden /> Переглянути
      </a>
    </>
  );
}

function Days({ schedule, onChange }: { schedule: Schedule; onChange: (patch: Partial<Schedule>) => void }) {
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
        error={!endDate ? "Вкажіть дату" : startDate > endDate ? "Кінець раніше за початок" : null}
      />
    </div>
  );
}
