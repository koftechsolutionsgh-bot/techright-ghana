import { NextRequest, NextResponse } from "next/server";
import { signUp } from "@/lib/auth";
import { allowHit, clientIp, countHit, overLimit } from "@/lib/rateLimit";

// New accounts: 5 per hour per visitor, and 100 per hour for the whole site (stops bots creating accounts in bulk).
const HOUR = 3600_000;

export async function POST(req: NextRequest) {
  const ipKey = `signup|${clientIp(req.headers)}`;
  if (overLimit(ipKey, 5) || !allowHit("signup|*", 100, HOUR)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const body = await req.json().catch(() => ({}));
  const r = await signUp(body ?? {});
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.error === "email_taken" ? 409 : 400 });
  countHit(ipKey, HOUR);
  return NextResponse.json({ user: r.user });
}
