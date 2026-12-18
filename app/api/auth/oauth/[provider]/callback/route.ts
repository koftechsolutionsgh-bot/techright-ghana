import { NextRequest, NextResponse } from "next/server";
import { appOrigin } from "@/lib/appOrigin";
import { fetchProfile, isConfigured, isProvider } from "@/lib/oauth";
import { issueAppSignInCode, signInWithProvider } from "@/lib/auth";
import { safeNext } from "@/lib/safeNext";
import { appLink, appReturnPage } from "@/lib/appLink";

/** Step 2: Google/Facebook sends the visitor back here with a one-time code. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const origin = appOrigin(req);

  let saved: { state: string; next: string; app?: boolean } | null = null;
  try { saved = JSON.parse(req.cookies.get("trg-oauth")?.value ?? ""); } catch {}
  // Started from the mobile app: the answer goes back to the app, never to the website's pages.
  const app = saved?.app === true;

  const fail = (code: string) => {
    const r = app
      ? appReturnPage(appLink("auth", { error: code }), "Sign-in didn't work", "Go back to the app and try again.")
      : NextResponse.redirect(`${origin}/signin?error=${code}`);
    r.headers.append("Set-Cookie", "trg-oauth=; Path=/; Max-Age=0");
    return r;
  };
  if (!isProvider(provider) || !isConfigured(provider)) return fail("oauth_failed");

  const sp = req.nextUrl.searchParams;
  if (sp.get("error")) return fail("oauth_denied");
  const code = sp.get("code"), state = sp.get("state");
  if (!code || !state || !saved || saved.state !== state) return fail("oauth_failed");

  const profile = await fetchProfile(provider, code, `${origin}/api/auth/oauth/${provider}/callback`);
  if (!profile) return fail("oauth_failed");
  if ("error" in profile) return fail("oauth_no_email");

  const result = await signInWithProvider(profile, { session: !app });
  if ("error" in result) return fail("oauth_failed");

  if (app) {
    const r = appReturnPage(appLink("auth", { code: await issueAppSignInCode(result.user.id) }), "You're signed in", "Returning to the TechRight app…");
    r.headers.append("Set-Cookie", "trg-oauth=; Path=/; Max-Age=0");
    return r;
  }
  const next = safeNext(saved.next);
  const res = NextResponse.redirect(`${origin}${next}`);
  res.cookies.delete("trg-oauth");
  return res;
}
