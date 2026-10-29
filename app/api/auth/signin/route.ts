import { NextRequest, NextResponse } from "next/server";
import { signIn } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const r = await signIn(body.email, body.password, ip);
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.error === "rate_limited" ? 429 : 401 });
  return NextResponse.json({ user: r.user });
}
