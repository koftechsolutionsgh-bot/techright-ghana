import type { NextRequest } from "next/server";

/**
 * The site's public address, for sign-in links that leave for Google/Facebook and come back. Google and Facebook only
 * accept the exact address registered with them, so it must be https://techrightghana.com, never the internal address
 * the app is reached on behind Hostinger's proxy. Set NEXT_PUBLIC_APP_URL to be sure; otherwise it comes from the
 * proxy's forwarded host, and anything that isn't localhost counts as https in production.
 */
export function appOrigin(req: NextRequest) {
  const set = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  if (set) return set;
  const host = req.headers.get("x-forwarded-host")?.split(",")[0].trim() || req.headers.get("host") || req.nextUrl.host;
  const local = /^(localhost|127\.|\[::1\])/.test(host);
  const proto = process.env.NODE_ENV === "production" && !local ? "https" : req.headers.get("x-forwarded-proto")?.split(",")[0].trim() || req.nextUrl.protocol.replace(":", "");
  return `${proto}://${host}`;
}
