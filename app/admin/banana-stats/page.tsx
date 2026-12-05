import { redirect } from "next/navigation";

/** Стара адреса: статистика тепер одна на всі інструменти. */
export default function BananaStatsPage() {
  redirect("/admin/stats?tool=banana-tarot");
}
