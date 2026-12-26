import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { allowHit, clientIp, retryAfter } from "./rateLimit";
import { SESSION_COOKIE, readSecret, verifySession } from "./session";

/**
 * Limits on every request that reaches an API route, checked in proxy.ts before the route runs, so a new route is
 * covered without doing anything. Routes that guard a password, spend money or fill the staff inbox also have their own,
 * tighter limits. Counters are in memory, per server process; floods from thousands of addresses are the CDN's job.
 */
const KB = 1024, MB = 1024 * KB, MINUTE = 60_000;

/** Largest request body in bytes. Real orders and messages are a few KB. */
export function maxBody(pathname: string): number {
  if (pathname === "/api/voice-search") return 512 * KB; // a 12-second recording is 375 KB; the route has the exact limit
  if (pathname === "/api/paystack/webhook") return 256 * KB;
  if (/^\/api\/staff\/stock\/[^/]+\/pictures$/.test(pathname)) return 3 * MB + 64 * KB; // one product picture; the route has the exact limit
  if (pathname.startsWith("/api/")) return 64 * KB;
  // Admin forms are posted to their own page. Only product pictures are big (next.config.mjs, serverActions).
  return pathname.startsWith("/suntech/inventory") ? 10 * MB : MB;
}

interface Rule { name: string; max: number; byIp?: boolean }

/** Requests a minute. Signed-in customers are counted one by one, since many phones on a mobile network share an IP. */
export function ruleFor(method: string, pathname: string): Rule | null {
  const read = method === "GET" || method === "HEAD";
  if (!pathname.startsWith("/api/") || method === "OPTIONS") return null;
  if (read && pathname.startsWith("/api/uploads/")) return null; // product pictures: one page can show dozens
  if (pathname === "/api/paystack/webhook") return { name: "webhook", max: 600, byIp: true }; // signed; must not be lost
  if (pathname.startsWith("/api/admin/")) return { name: "admin", max: 600, byIp: true }; // an open conversation asks every second
  if (pathname.startsWith("/api/staff/")) return { name: "staff", max: 600, byIp: true }; // the staff app; everyone in the shop shares its Wi-Fi
  if (pathname === "/api/mcp") return { name: "mcp", max: 120, byIp: true };
  if (pathname === "/api/search") return { name: "search", max: 120 };
  if (/^\/api\/orders\/[^/]+\/receipt$/.test(pathname)) return { name: "receipt", max: 20 }; // builds a PDF
  if (/^\/api\/orders\/[^/]+\/pay$/.test(pathname)) return { name: "pay", max: 10 }; // calls Paystack
  return read ? { name: "read", max: 300 } : { name: "write", max: 60 };
}

/** True when the body is bigger than `max`. Bodies sent without a stated size are counted as they arrive. */
async function tooBig(req: NextRequest, max: number) {
  if (req.method === "GET" || req.method === "HEAD") return false;
  const stated = req.headers.get("content-length");
  if (stated !== null) return !/^\d+$/.test(stated) || Number(stated) > max; // Node refuses bodies longer than stated
  const reader = req.body?.getReader();
  if (!reader) return false;
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return false;
    size += value.byteLength;
    if (size > max) { void reader.cancel().catch(() => {}); return true; }
  }
}

function refuse(pathname: string, error: string, status: number, wait?: number) {
  return NextResponse.json({ error }, { status, headers: {
    "Cache-Control": "no-store",
    ...(wait ? { "Retry-After": String(wait) } : {}),
    ...(pathname === "/api/mcp" ? { "Access-Control-Allow-Origin": "*" } : {}), // so AI agents in a browser can read the reason
  } });
}

/** The answer to send instead of running the route, or null to carry on. */
export async function guard(req: NextRequest): Promise<NextResponse | null> {
  const { pathname } = req.nextUrl;
  const rule = ruleFor(req.method, pathname);
  if (rule) {
    const cookie = rule.byIp ? undefined : req.cookies.get(SESSION_COOKIE)?.value;
    const secret = cookie ? await readSecret() : null;
    const uid = secret ? verifySession(cookie, secret) : null; // a made-up cookie counts as signed out
    const key = `api|${rule.name}|${uid ? `u:${uid}` : clientIp(req.headers)}`;
    if (!allowHit(key, rule.max, MINUTE)) return refuse(pathname, "rate_limited", 429, retryAfter(key));
  }
  return (await tooBig(req, maxBody(pathname))) ? refuse(pathname, "too_large", 413) : null;
}
