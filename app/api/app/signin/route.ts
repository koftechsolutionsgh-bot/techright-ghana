import { NextRequest, NextResponse } from "next/server";
import { redeemAppSignInCode } from "@/lib/auth";
import { allowHit, clientIp } from "@/lib/rateLimit";

/**
 * The mobile app's last step of Google sign-in: it posts the one-time code from the techright://auth link and gets
 * the usual session cookie back (the same "trg-session" the website uses).
 */
export async function POST(req: NextRequest) {
  // Codes are signed and expire in 2 minutes, so guessing is hopeless; the limit just keeps junk traffic cheap.
  if (!allowHit(`app-signin|${clientIp(req.headers)}`, 20, 15 * 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const body = await req.json().catch(() => ({}));
  const user = await redeemAppSignInCode(body?.code);
  if (!user) return NextResponse.json({ error: "oauth_failed" }, { status: 401 });
  return NextResponse.json({ user }, { headers: { "Cache-Control": "no-store" } });
}
