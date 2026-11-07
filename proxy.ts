import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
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

export function proxy(req: NextRequest) {
  const flag = process.env.MAINTENANCE_MODE;
  // Closed until the reopening time, then open with no restart. MAINTENANCE_MODE=false opens it early.
  const on = flag !== "false" && (flag === "true" || MAINTENANCE_DEFAULT) && !maintenanceOver();
  if (!on) return NextResponse.next();
  const retryAfter = String(Math.max(60, Math.ceil((Date.parse(REOPEN_AT) - Date.now()) / 1000)));

  const { pathname, searchParams } = req.nextUrl;
  // Staff API, Paystack's webhook and return link (payments can finish while the shop is closed), the maintenance
  // page's own "notify me" form stay reachable, and so do the privacy, data-deletion,
  // refund and terms pages (Facebook and payment providers check them), robots.txt, the sitemap, llms.txt and the MCP
  // server card (the MCP server itself answers 503 like the rest of /api), plus plain
  // image/font files those pages show.
  if (pathname.startsWith("/api/admin") || pathname.startsWith("/api/paystack/") || pathname === "/api/notify-me" || pathname === "/privacy" || pathname === "/data-deletion" || pathname === "/refund-policy" || pathname === "/terms" || pathname === "/robots.txt" || pathname === "/sitemap.xml" || pathname === "/llms.txt" || pathname === "/.well-known/mcp/server-card.json") return NextResponse.next();
  if (!pathname.startsWith("/api/") && /\.(png|jpe?g|webp|avif|gif|svg|ico|woff2?)$/i.test(pathname)) return NextResponse.next();

  const key = process.env.ADMIN_KEY;
  if (key) {
    if (searchParams.get("bypass") === key) {
      const url = req.nextUrl.clone();
      url.searchParams.delete("bypass");
      const res = NextResponse.redirect(url);
      res.cookies.set(BYPASS_COOKIE, key, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 12 });
      return res;
    }
    if (req.cookies.get(BYPASS_COOKIE)?.value === key) return NextResponse.next();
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
