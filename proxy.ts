import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createHash, timingSafeEqual } from "crypto";
import { watch } from "./lib/security/log";
import { guard } from "./lib/apiGuard";
import { maintenancePage, maintenanceOver, REOPEN_AT } from "./lib/maintenancePage";

/**
 * Maintenance mode. In production the shop shows visitors a "back soon" page (HTTP 503) until REOPEN_AT in
 * lib/maintenancePage.ts, then goes live by itself. MAINTENANCE_MODE=false opens it early. Staff can still browse while it
 * is closed: open any page once with ?bypass=<ADMIN_KEY> and a cookie lets that browser through. /api/admin stays
 * reachable for curl-based staff actions.
 */
const BYPASS_COOKIE = "trg_bypass";
// Live site is in maintenance unless MAINTENANCE_MODE=false is set. Local dev is unaffected.
const MAINTENANCE_DEFAULT = process.env.NODE_ENV === "production";

// The cookie holds a hash of ADMIN_KEY, never the key itself. Comparisons take the same time whatever is sent.
const digest = (s: string) => createHash("sha256").update(`trg-bypass:${s}`).digest();
const sameKey = (given: string | null | undefined, key: string) => !!given && timingSafeEqual(digest(given), digest(key));

/** Highest q value the Accept header gives any of these media types (0 when none is listed). */
function acceptQ(accept: string, types: string[]) {
  let best = 0;
  for (const part of accept.toLowerCase().split(",")) {
    const [type, ...params] = part.split(";").map((s) => s.trim());
    if (!types.includes(type)) continue;
    const q = params.find((p) => p.startsWith("q="));
    const v = q ? Number(q.slice(2)) : 1;
    if (Number.isFinite(v) && v > best) best = v;
  }
  return best;
}

/**
 * Content negotiation for the home page: an agent that asks for text/markdown (and doesn't prefer HTML) gets
 * app/index.md instead of the HTML page. Browsers never list text/markdown, so they always get HTML.
 * Both answers are no-store, so no cache can hand one to a client that asked for the other.
 */
function home(req: NextRequest) {
  if (req.nextUrl.pathname === "/") {
    const accept = req.headers.get("accept") ?? "";
    const md = acceptQ(accept, ["text/markdown", "text/x-markdown"]);
    if (md > 0 && md >= acceptQ(accept, ["text/html", "application/xhtml+xml"])) return NextResponse.rewrite(new URL("/index.md", req.url));
  }
  return NextResponse.next();
}

export async function proxy(req: NextRequest) {
  watch(req.headers, req.nextUrl.pathname, req.nextUrl.search); // attackers and AI bots, for /suntech/security
  const refused = await guard(req); // rate and size limits, for every API route
  if (refused) return refused;
  const flag = process.env.MAINTENANCE_MODE;
  // Closed until the reopening time, then open with no restart. MAINTENANCE_MODE=false opens it early.
  const on = flag !== "false" && (flag === "true" || MAINTENANCE_DEFAULT) && !maintenanceOver();
  if (!on) return home(req);
  const retryAfter = String(Math.max(60, Math.ceil((Date.parse(REOPEN_AT) - Date.now()) / 1000)));

  const { pathname, searchParams } = req.nextUrl;
  // Staff API, Paystack's webhook and return link (payments can finish while the shop is closed), the maintenance
  // page's own "notify me" form stay reachable, and so do the privacy, data-deletion,
  // refund and terms pages (Facebook and payment providers check them), robots.txt, the sitemap, llms.txt and the MCP
  // server card (the MCP server itself answers 503 like the rest of /api), plus plain
  // image/font files those pages show.
  if (pathname.startsWith("/api/admin") || pathname.startsWith("/api/staff/") || pathname.startsWith("/api/paystack/") || pathname === "/api/notify-me" || pathname === "/privacy" || pathname === "/data-deletion" || pathname === "/refund-policy" || pathname === "/terms" || pathname === "/robots.txt" || pathname === "/sitemap.xml" || pathname === "/llms.txt" || pathname === "/.well-known/mcp/server-card.json") return NextResponse.next();
  if (!pathname.startsWith("/api/") && /\.(png|jpe?g|webp|avif|gif|svg|ico|woff2?)$/i.test(pathname)) return NextResponse.next();

  const key = process.env.ADMIN_KEY;
  if (key) {
    if (sameKey(searchParams.get("bypass"), key)) {
      const url = req.nextUrl.clone();
      url.searchParams.delete("bypass");
      const res = NextResponse.redirect(url);
      res.cookies.set(BYPASS_COOKIE, digest(key).toString("hex"), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 12 });
      return res;
    }
    const cookie = req.cookies.get(BYPASS_COOKIE)?.value ?? "";
    if (/^[0-9a-f]{64}$/.test(cookie) && timingSafeEqual(Buffer.from(cookie, "hex"), digest(key))) return home(req);
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Down for maintenance" }, { status: 503, headers: { "Retry-After": retryAfter } });
  }
  return new NextResponse(maintenancePage(), { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Retry-After": retryAfter, "Cache-Control": "no-store" } });
}

export const config = {
  // Skip Next's own assets and the favicon so the maintenance page and bypass still load cleanly.
  matcher: ["/((?!_next/static|_next/image|icon.png|favicon.ico).*)"],
};
