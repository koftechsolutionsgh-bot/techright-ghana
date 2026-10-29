import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { markRead } from "@/lib/inbox";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "auth_required" }, { status: 401 });
  const { ids } = await req.json().catch(() => ({}));
  await markRead(user.id, Array.isArray(ids) ? ids.filter((x: unknown) => typeof x === "string") : undefined);
  return NextResponse.json({ ok: true });
}
