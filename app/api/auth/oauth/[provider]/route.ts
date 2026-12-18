import { NextRequest, NextResponse } from "next/server";
import { appOrigin } from "@/lib/appOrigin";
import { randomBytes } from "crypto";
import { authorizeUrl, isConfigured, isProvider } from "@/lib/oauth";
import { safeNext } from "@/lib/safeNext";
import { appLink, appReturnPage } from "@/lib/appLink";

const STATE_COOKIE = "trg-oauth";

/** Step 1: send the visitor to Google/Facebook. `?app=1` comes from the mobile app, which gets the result back in a techright:// link. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const origin = appOrigin(req);
  const app = req.nextUrl.searchParams.get("app") === "1";
  const fail = (code: string) =>
    app ? appReturnPage(appLink("auth", { error: code }), "Sign-in didn't work", "Go back to the app and try again.") : NextResponse.redirect(`${origin}/signin?error=${code}`);
  if (!isProvider(provider)) return fail("oauth_failed");
  if (!isConfigured(provider)) return fail("oauth_not_set");

  const n = req.nextUrl.searchParams.get("next") ?? "/";
  const next = safeNext(n);
  const state = randomBytes(16).toString("hex");

  const res = NextResponse.redirect(authorizeUrl(provider, `${origin}/api/auth/oauth/${provider}/callback`, state));
  // The state cookie ties the callback to this browser (CSRF protection) and remembers where to go afterwards.
  res.cookies.set(STATE_COOKIE, JSON.stringify({ state, next, ...(app ? { app: true } : {}) }), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 600 });
  return res;
}
