/**
 * Banana Tarot — резервна копія памʼяті обранців у cookie (рішення власника 2026-12-01: ≥ 6 місяців).
 *
 * Навіщо: Safari (iPhone/Mac) стирає localStorage, якщо сайт не відкривали 7 днів користування
 * браузером, а cookie, який ставить сам сервер сайту, він не обрізає. Тому сторінка надсилає сюди
 * стислу копію (`encodeBackup` у lib/banana-tarot/session.ts), а сервер повертає її в Set-Cookie.
 *
 * Сервер НІЧОГО не зберігає й не логує: копія живе лише в браузері користувачки.
 * У копії немає повних імен — лише хеші, перша літера маски, вік, карти й час.
 * Cookie: httpOnly, SameSite=Strict, лише для цього шляху (на інші сторінки не надсилається), 400 днів
 * (кожне збереження продовжує строк). Без rate-limit: побічних ефектів немає (ні БД, ні AI, ні розсилок),
 * а розмір обмежено.
 */

import { NextRequest, NextResponse } from "next/server";
import { BACKUP_CHARSET, BACKUP_MAX_CHARS } from "@/lib/banana-tarot/session";

const COOKIE = "bt_keep";
const PATH = "/api/banana-keep";
const MAX_AGE_S = 400 * 24 * 60 * 60;

function noStore(res: NextResponse): NextResponse {
  res.headers.set("Cache-Control", "no-store");
  return res;
}

/** Запис лише зі сторінок цього ж сайту (інший сайт не може підмінити копію). */
function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") !== "cross-site";
  try {
    return new URL(origin).host === req.nextUrl.host;
  } catch {
    return false;
  }
}

function valid(text: string): boolean {
  return text.startsWith("B1") && text.length <= BACKUP_MAX_CHARS && BACKUP_CHARSET.test(text);
}

export async function GET(req: NextRequest) {
  const value = req.cookies.get(COOKIE)?.value ?? "";
  return noStore(NextResponse.json({ backup: valid(value) ? value : null }));
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return noStore(NextResponse.json({ error: "forbidden" }, { status: 403 }));
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > BACKUP_MAX_CHARS + 64) return noStore(NextResponse.json({ error: "too_large" }, { status: 413 }));
  const text = (await req.text()).trim();
  if (!valid(text)) return noStore(NextResponse.json({ error: "invalid" }, { status: 400 }));

  const res = noStore(new NextResponse(null, { status: 204 }));
  if (text === "B1") {
    res.cookies.set(COOKIE, "", { path: PATH, maxAge: 0 });
    return res;
  }
  res.cookies.set(COOKIE, text, {
    path: PATH,
    maxAge: MAX_AGE_S,
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
  });
  return res;
}
