import { NextRequest, NextResponse } from "next/server";
import { addSubscriber } from "@/lib/subscribers";
import { clientIp, countHit, overLimit } from "@/lib/rateLimit";

// Spam throttle (per server process): 5 sign-ups per hour per visitor, 200 per hour for the whole site.

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  if (body.website) return NextResponse.json({ ok: true }); // honeypot: real visitors never fill this in

  const ipKey = `notify|${clientIp(req.headers)}`;
  if (overLimit(ipKey, 5) || overLimit("notify|*", 200)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const r = await addSubscriber(body.email);
  if (r === "invalid") return NextResponse.json({ error: "invalid_email" }, { status: 400 });
  countHit(ipKey, 3600_000); countHit("notify|*", 3600_000);
  return NextResponse.json({ ok: true });
}
