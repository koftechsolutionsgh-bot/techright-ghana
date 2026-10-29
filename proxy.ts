import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { maintenancePage } from "./lib/maintenancePage";

/**
 * Maintenance mode. In production this is ON by default; set MAINTENANCE_MODE=false and restart to reopen the store. It shows visitors a "back soon" page
 * (HTTP 503) instead of the store. Staff can still browse: open any page once with ?bypass=<ADMIN_KEY>
 * and a cookie lets that browser through. /api/admin stays reachable for curl-based staff actions.
 */
const BYPASS_COOKIE = "trg_bypass";
// Live site is in maintenance unless MAINTENANCE_MODE=false is set. Local dev is unaffected.
const MAINTENANCE_DEFAULT = process.env.NODE_ENV === "production";

export function proxy(req: NextRequest) {
  const flag = process.env.MAINTENANCE_MODE;
  const on = flag ? flag === "true" : MAINTENANCE_DEFAULT;
  if (!on) return NextResponse.next();

  const { pathname, searchParams } = req.nextUrl;
  // Staff API and the maintenance page's own "notify me" form stay reachable.
  if (pathname.startsWith("/api/admin") || pathname === "/api/notify-me") return NextResponse.next();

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
    return NextResponse.json({ error: "Down for maintenance" }, { status: 503, headers: { "Retry-After": "3600" } });
  }
  return new NextResponse(maintenancePage(), { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Retry-After": "3600", "Cache-Control": "no-store" } });
}

export const config = {
  // Skip Next's own assets and the favicon so the maintenance page and bypass still load cleanly.
  matcher: ["/((?!_next/static|_next/image|icon.png|favicon.ico).*)"],
};
