import { NextRequest, NextResponse } from "next/server";
import { appOrigin } from "@/lib/appOrigin";
import { fetchProfile, isConfigured, isProvider } from "@/lib/oauth";
import { signInWithProvider } from "@/lib/auth";

/** Step 2: Google/Facebook sends the visitor back here with a one-time code. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const origin = appOrigin(req);
  const fail = (code: string) => {
    const r = NextResponse.redirect(`${origin}/signin?error=${code}`);
    r.cookies.delete("trg-oauth");
    return r;
  };
  if (!isProvider(provider) || !isConfigured(provider)) return fail("oauth_failed");

  const sp = req.nextUrl.searchParams;
  if (sp.get("error")) return fail("oauth_denied");
  const code = sp.get("code"), state = sp.get("state");

  let saved: { state: string; next: string } | null = null;
  try { saved = JSON.parse(req.cookies.get("trg-oauth")?.value ?? ""); } catch {}
  if (!code || !state || !saved || saved.state !== state) return fail("oauth_failed");

  const profile = await fetchProfile(provider, code, `${origin}/api/auth/oauth/${provider}/callback`);
  if (!profile) return fail("oauth_failed");
  if ("error" in profile) return fail("oauth_no_email");

  const result = await signInWithProvider(profile);
  if ("error" in result) return fail("oauth_failed");

  const next = saved.next.startsWith("/") && !saved.next.startsWith("//") ? saved.next : "/";
  const res = NextResponse.redirect(`${origin}${next}`);
  res.cookies.delete("trg-oauth");
  return res;
}
