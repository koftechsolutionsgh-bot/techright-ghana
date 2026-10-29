import { NextRequest, NextResponse } from "next/server";
import { signUp } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const r = await signUp(body);
  return "error" in r ? NextResponse.json({ error: r.error }, { status: r.error === "email_taken" ? 409 : 400 }) : NextResponse.json({ user: r.user });
}
