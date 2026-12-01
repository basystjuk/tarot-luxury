import { headers } from "next/headers";
import BananaTarot from "./_client";

/**
 * Серверна обгортка: країна відвідувачки за IP (заголовок Vercel `x-vercel-ip-country`) потрібна
 * лише для статистики другої карти. Ніде не зберігається; локально заголовка немає —
 * тоді регіон визначає браузер (часовий пояс), а без нього — Україна.
 */
export default async function BananaTarotPage() {
  const country = (await headers()).get("x-vercel-ip-country");
  return <BananaTarot geoCountry={country} />;
}
