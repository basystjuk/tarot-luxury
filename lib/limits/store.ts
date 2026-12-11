/**
 * Де лежить останній знімок лімітів: окремий файл у Vercel Blob (не в документі
 * контенту — його не треба версіонувати). Локально з LOCAL_CONTENT_DIR — файл на диску.
 *
 * Сховище Blob публічне, тому назва файлу містить HMAC від серверного токена:
 * адресу не вгадати. У знімку лише числа й назви тарифів, без ключів і людей.
 */

import { createHmac } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { get, put } from "@vercel/blob";
import { isPreviewReadOnly } from "@/lib/admin-auth";
import { collectLimits, currentDeployment } from "./collect";
import { isStaleFor, type LimitsSnapshot, type LimitsTrigger } from "./types";

function blobPath(token: string): string {
  const tag = createHmac("sha256", token).update("service-limits").digest("hex").slice(0, 24);
  return `admin/service-limits-${tag}.json`;
}

function localFile(): string | null {
  const dir = process.env.LOCAL_CONTENT_DIR;
  return dir && process.env.NODE_ENV !== "production" ? path.join(dir, "service-limits.json") : null;
}

function parse(text: string): LimitsSnapshot | null {
  try {
    const value = JSON.parse(text) as LimitsSnapshot;
    return value?.version === 1 && Array.isArray(value.services) ? value : null;
  } catch {
    return null;
  }
}

export async function readLimits(): Promise<LimitsSnapshot | null> {
  const file = localFile();
  if (file) {
    try {
      return parse(await fs.readFile(file, "utf8"));
    } catch {
      return null;
    }
  }
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) return null;
  const res = await get(blobPath(token), { access: "public" });
  if (!res || res.statusCode !== 200) return null;
  return parse(await new Response(res.stream).text());
}

async function writeLimits(snapshot: LimitsSnapshot): Promise<void> {
  const text = JSON.stringify(snapshot);
  const file = localFile();
  if (file) {
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, text, "utf8");
    return;
  }
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) return; // нема куди зберегти — знімок усе одно повернемо
  await put(blobPath(token), text, {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 60,
  });
}

/** Збирає свіжий знімок і зберігає його. Збереження не вдалось — знімок однаково повертаємо. */
export async function refreshLimits(trigger: LimitsTrigger): Promise<{ snapshot: LimitsSnapshot; saved: boolean }> {
  const snapshot = await collectLimits(trigger);
  // Прев'ю ділить Blob із живим сайтом: його знімок не має затерти знімок проду.
  if (isPreviewReadOnly()) return { snapshot, saved: false };
  try {
    await writeLimits(snapshot);
    return { snapshot, saved: true };
  } catch (e) {
    console.error("[limits] save failed:", e instanceof Error ? e.message : e);
    return { snapshot, saved: false };
  }
}

/** Знімок зібрано на іншому деплої (або його ще нема) — треба оновити. */
export function isStale(snapshot: LimitsSnapshot | null): boolean {
  return isStaleFor(snapshot, currentDeployment());
}
