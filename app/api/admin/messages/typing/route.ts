import { NextRequest, NextResponse } from "next/server";
import { currentStaff } from "@/lib/admin/session";
import { can } from "@/lib/admin/perms";
import { clearTyping, setTyping } from "@/lib/typing";

/** A staff member is typing a reply to this customer (sent every couple of seconds while they type), or `{ typing: false }` once they stop. */
export async function POST(req: NextRequest) {
  const s = await currentStaff();
  if (!s || !s.mfa || !can(s.staff, "messages.reply")) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { userId, typing } = await req.json().catch(() => ({}));
  if (typeof userId !== "string" || !userId) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (typing === false) await clearTyping(userId, "staff");
  else await setTyping(userId, "staff");
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
