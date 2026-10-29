import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, updateProfile } from "@/lib/auth";

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "auth_required" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const r = await updateProfile(user.id, body);
  return "error" in r ? NextResponse.json({ error: r.error }, { status: 400 }) : NextResponse.json({ user: r.user });
}
