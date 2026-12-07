import type { ReactNode } from "react";
import { StatsSection } from "@/components/admin/stats-section";

/** Розділ «Статистика»: спільна шапка, вкладки й період для всіх екранів статистики. */
export default function StatsLayout({ children }: { children: ReactNode }) {
  return <StatsSection>{children}</StatsSection>;
}
