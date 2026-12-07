import { redirect } from "next/navigation";
import { parsePage } from "@/lib/analytics/site-pages";

/** Стара адреса: відвідування сайту тепер вкладка розділу «Статистика». */
export default async function VisitsPage({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  const { page } = await searchParams;
  const safe = typeof page === "string" ? parsePage(page) : null;
  redirect(safe ? `/admin/stats/site?page=${encodeURIComponent(safe)}` : "/admin/stats/site");
}
