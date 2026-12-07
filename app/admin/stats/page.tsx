import { redirect } from "next/navigation";
import { ALL_TOOL_IDS } from "@/lib/tools-config";

/** Вхід у розділ «Статистика». Старі посилання «/admin/stats?tool=…» ведуть на вкладку інструментів. */
export default async function StatsIndexPage({ searchParams }: { searchParams: Promise<{ tool?: string | string[] }> }) {
  const { tool } = await searchParams;
  const known = ALL_TOOL_IDS.find((id) => id === tool);
  redirect(known ? `/admin/stats/tools?tool=${known}` : "/admin/stats/site");
}
