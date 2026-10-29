import { NextRequest, NextResponse } from "next/server";
import { addSubscriber } from "@/lib/subscribers";

// Spam throttle (per server process): 5 sign-ups per hour per visitor.
const hits = new Map<string, { n: number; reset: number }>();

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  if (body.website) return NextResponse.json({ ok: true }); // honeypot: real visitors never fill this in

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const h = hits.get(ip);
  const live = h && h.reset > Date.now();
  if (live && h.n >= 5) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const r = await addSubscriber(body.email);
  if (r === "invalid") return NextResponse.json({ error: "invalid_email" }, { status: 400 });
  hits.set(ip, { n: live ? h.n + 1 : 1, reset: live ? h.reset : Date.now() + 3600_000 });
  return NextResponse.json({ ok: true });
}
