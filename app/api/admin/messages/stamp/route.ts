import { NextRequest, NextResponse } from "next/server";
import { currentStaff } from "@/lib/admin/session";
import { can } from "@/lib/admin/perms";
import { supportStamp } from "@/lib/inbox";
import { getTyping } from "@/lib/typing";

export const dynamic = "force-dynamic";

/**
 * For the admin Messages pages: a short value that changes when a customer (or the AI, or staff) adds a message.
 * With ?userId= it also says whether that customer, or the AI assistant, is typing in the conversation right now.
 */
export async function GET(req: NextRequest) {
  const s = await currentStaff();
  if (!s || !s.mfa || !can(s.staff, "messages.reply")) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const userId = req.nextUrl.searchParams.get("userId");
  const typing = userId ? await getTyping(userId) : undefined;
  return NextResponse.json({ stamp: await supportStamp(), ...(typing ? { customerTyping: typing.customer, aiTyping: typing.ai } : {}) }, { headers: { "Cache-Control": "no-store" } });
}
