import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { pushConfigured, removePushToken, savePushToken } from "@/lib/push";
import { allowHit, clientIp } from "@/lib/rateLimit";

// FCM tokens are long base64-ish strings; anything else is rejected.
const valid = (t: unknown): t is string => typeof t === "string" && t.length >= 20 && t.length <= 4096 && /^[\w:.\-]+$/.test(t);

/** The mobile app registers its push token after sign-in, so order updates and replies reach the phone. */
export async function POST(req: NextRequest) {
  if (!allowHit(`push-token|${clientIp(req.headers)}`, 30, 15 * 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  // Until the server can send pushes, say so: the app then keeps showing its own message alerts.
  if (!pushConfigured()) return NextResponse.json({ error: "push_unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  if (!valid(body?.token)) return NextResponse.json({ error: "invalid_token" }, { status: 400 });
  const platform = body?.platform === "ios" ? "ios" : "android";
  await savePushToken(user.id, body.token, platform);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}

/** Signing out of the app stops pushes to that phone. */
export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: true });
  const body = await req.json().catch(() => ({}));
  if (valid(body?.token)) await removePushToken(body.token, user.id);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
