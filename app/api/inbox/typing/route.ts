import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listMessages } from "@/lib/inbox";
import { clearTyping, getTyping, setTyping } from "@/lib/typing";

const noStore = { "Cache-Control": "no-store" };

/** The chat polls this while open: is the team typing, and has the Support conversation changed (so it reloads at once)? */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "auth_required" }, { status: 401 });
  const support = (await listMessages(user.id)).filter((m) => m.type === "support");
  const typing = await getTyping(user.id);
  return NextResponse.json({ staffTyping: typing.staff, stamp: `${support.length}:${support[support.length - 1]?.createdAt ?? ""}` }, { headers: noStore });
}

/** The customer is typing in the chat (sent every couple of seconds while they type), or `{ typing: false }` once they stop. */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "auth_required" }, { status: 401 });
  const { typing } = await req.json().catch(() => ({}));
  if (typing === false) await clearTyping(user.id, "customer");
  else await setTyping(user.id, "customer");
  return NextResponse.json({ ok: true }, { headers: noStore });
}
