import { NextRequest, NextResponse } from "next/server";
import { appOrigin } from "@/lib/appOrigin";
import { randomBytes } from "crypto";
import { authorizeUrl, isConfigured, isProvider } from "@/lib/oauth";
import { safeNext } from "@/lib/safeNext";

const STATE_COOKIE = "trg-oauth";

/** Step 1: send the visitor to Google/Facebook. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const origin = appOrigin(req);
  if (!isProvider(provider)) return NextResponse.redirect(`${origin}/signin?error=oauth_failed`);
  if (!isConfigured(provider)) return NextResponse.redirect(`${origin}/signin?error=oauth_not_set`);

  const n = req.nextUrl.searchParams.get("next") ?? "/";
  const next = safeNext(n);
  const state = randomBytes(16).toString("hex");

  const res = NextResponse.redirect(authorizeUrl(provider, `${origin}/api/auth/oauth/${provider}/callback`, state));
  // The state cookie ties the callback to this browser (CSRF protection) and remembers where to go afterwards.
  res.cookies.set(STATE_COOKIE, JSON.stringify({ state, next }), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 600 });
  return res;
}
