import { NextRequest, NextResponse } from "next/server";
import { signIn } from "@/lib/auth";
import { noteFailure } from "@/lib/security/log";
import { clientIp } from "@/lib/rateLimit";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const r = await signIn(body?.email, body?.password, clientIp(req.headers));
  if ("error" in r && r.error === "rate_limited") noteFailure(req.headers, "customerLogin", "/signin");
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.error === "rate_limited" ? 429 : 401 });
  return NextResponse.json({ user: r.user });
}
