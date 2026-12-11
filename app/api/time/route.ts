/**
 * The server's clock, for the New Year countdown and the burst
 * (components/newyear/clock.ts): a visitor's clock can be seconds or minutes
 * off, the server's is kept to world time. Nothing about the visitor is read
 * or kept. Route handlers are not cached by default; no-store keeps the CDN
 * and the browser from answering with an old time.
 */

export function GET() {
  return Response.json({ now: Date.now() }, { headers: { "Cache-Control": "no-store" } });
}
