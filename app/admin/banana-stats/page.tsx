import { redirect } from "next/navigation";

/** Стара адреса: статистика тепер одна на всі інструменти, у розділі «Статистика». */
export default function BananaStatsPage() {
  redirect("/admin/stats/tools?tool=banana-tarot");
}
