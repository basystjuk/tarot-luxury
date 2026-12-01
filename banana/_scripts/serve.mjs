// Мінімальний статичний сервер для прев'ю бананів (лише 127.0.0.1). Корінь — папка проєкту.
import http from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const TYPES = { ".html": "text/html; charset=utf-8", ".svg": "image/svg+xml", ".webp": "image/webp",
  ".png": "image/png", ".jpg": "image/jpeg", ".json": "application/json", ".md": "text/plain; charset=utf-8" };

const OUT = path.join(ROOT, "banana", "out");

http.createServer(async (req, res) => {
  // POST /save?path=banana/out/... — браузер рендерить SVG у PNG і зберігає сюди (тільки в banana/out)
  if (req.method === "POST" && (req.url || "").startsWith("/save?")) {
    const rel = new URL(req.url, "http://x").searchParams.get("path") || "";
    const dest = path.resolve(ROOT, rel);
    if (!dest.startsWith(OUT + path.sep) || !/\.(png|webp)$/.test(dest)) { res.writeHead(403); return res.end(); }
    const chunks = [];
    for await (const c of req) chunks.push(c);
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, Buffer.concat(chunks));
    res.writeHead(200); return res.end("saved");
  }
  const url = decodeURIComponent((req.url || "/").split("?")[0]);
  const file = path.join(ROOT, url === "/" ? "/banana/preview.html" : url);
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  try {
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(body);
  } catch { res.writeHead(404); res.end("not found"); }
}).listen(Number(process.env.PORT) || 8765, "127.0.0.1", () => console.log("banana preview on", Number(process.env.PORT) || 8765));
