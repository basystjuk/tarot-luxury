"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { ALL_TOOL_IDS, DEFAULT_TOOLS_ENABLED, TOOL_LABELS, toolsOrder, withToolAt, type ToolId } from "@/lib/tools-config";
import { adminFetch, responseError } from "@/components/admin/admin-fetch";
import { useAdminContent, useContentKey } from "@/components/admin/content-context";
import { Card, PageHeader, PositionSelect, SwitchRow, useToast } from "@/components/admin/ui";
import { cn } from "@/lib/utils";

export default function ToolsPage() {
  const [enabled, setEnabled] = useContentKey<Record<ToolId, boolean>>("tools_enabled", DEFAULT_TOOLS_ENABLED);
  const [storedOrder, setOrder] = useContentKey<ToolId[]>("tools_order", ALL_TOOL_IDS);
  const order = toolsOrder(storedOrder);
  // Вимкнений у коді (DEFAULT false) — сайт однаково тримає його вимкненим
  // (lib/public-content.ts), тож перемикач лише збивав би з пантелику.
  const isLocked = (id: ToolId) => DEFAULT_TOOLS_ENABLED[id] === false;
  const isOn = (id: ToolId) => !isLocked(id) && (enabled[id] ?? DEFAULT_TOOLS_ENABLED[id]);
  const onSite = order.filter(isOn);

  // Коротко підсвічуємо рядок, який щойно переїхав на інше місце.
  const [moved, setMoved] = useState<ToolId | null>(null);
  useEffect(() => {
    if (!moved) return;
    const id = setTimeout(() => setMoved(null), 900);
    return () => clearTimeout(id);
  }, [moved]);

  const { preview: previewLoaded } = useAdminContent();
  const [preview, setPreview] = useState<boolean | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const toast = useToast();
  const previewOn = preview ?? previewLoaded;

  const togglePreview = async (next: boolean) => {
    setPreviewBusy(true);
    try {
      const res = await adminFetch("/api/admin/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: next }),
      });
      if (!res.ok) throw new Error(await responseError(res));
      setPreview(Boolean((await res.json()).preview));
      toast({ title: next ? "Режим перегляду увімкнено" : "Режим перегляду вимкнено" });
    } catch (e) {
      toast({ tone: "danger", title: "Не вдалося змінити режим", description: e instanceof Error ? e.message : String(e) });
    } finally {
      setPreviewBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Інструменти і порядок"
        description="Номер задає місце інструмента і в Soul Studio, і на головній. Вимкнений інструмент зникає з обох сторінок, а за прямим посиланням показує «Скоро». Зміни потрапляють на сайт після збереження."
        siteHref="/uk/studio"
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_340px] lg:gap-6">
        <Card
          title="Інструменти Soul Studio"
          description={
            onSite.length > 0
              ? `На сайті зараз: ${onSite.map((id) => TOOL_LABELS[id].uk).join(" → ")}`
              : "Усі інструменти вимкнено: Soul Studio і цей блок на головній порожні."
          }
        >
          <ul className="divide-y divide-[var(--sand-100)]">
            {order.map((id, i) => (
              <li
                key={id}
                className={cn("-mx-2 flex items-center gap-3 rounded-lg px-2 transition-colors duration-500", moved === id && "bg-[var(--gold-300)]/20")}
              >
                <PositionSelect
                  label={`Порядковий номер: ${TOOL_LABELS[id].uk}`}
                  position={i + 1}
                  count={order.length}
                  onMove={(position) => {
                    setOrder(withToolAt(order, id, position));
                    setMoved(id);
                  }}
                />
                <div className="min-w-0 flex-1">
                  <SwitchRow
                    label={TOOL_LABELS[id].uk}
                    description={
                      <>
                        <span className="flex flex-wrap gap-x-4">
                          <a href={`/uk/studio/${id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">
                            /studio/{id} <ArrowUpRight size={12} aria-hidden />
                          </a>
                          <Link href={`/admin/stats/tools?tool=${id}`} className="hover:underline">
                            Статистика
                          </Link>
                        </span>
                        {isLocked(id) && <span className="block">До релізу вимкнено в коді — дивіться через «Режим перегляду».</span>}
                      </>
                    }
                    checked={isOn(id)}
                    disabled={isLocked(id)}
                    onChange={(next) => setEnabled({ ...enabled, [id]: next })}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Режим перегляду">
          <p className="text-sm leading-relaxed text-[var(--muted)]">
            Лише в цьому браузері: вимкнені інструменти відкриваються за посиланням зі списку, а денні ліміти AI знято.
            Так можна перевірити інструмент до відкриття. У Soul Studio і на головній вимкнених не видно нікому, навіть
            вам. Діє 90 днів, застосовується одразу.
          </p>
          <div className="mt-2 border-t border-[var(--sand-100)]">
            <SwitchRow
              label="Режим перегляду в цьому браузері"
              description={previewOn ? "Зараз увімкнено" : "Зараз вимкнено"}
              checked={previewOn}
              disabled={previewBusy}
              onChange={(next) => void togglePreview(next)}
            />
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]">
            Розділи «Користувачі» та «Відео» вмикають цей режим автоматично — доступ до них поки працює через нього.
          </p>
        </Card>
      </div>
    </>
  );
}
