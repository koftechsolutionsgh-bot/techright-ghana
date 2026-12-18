import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listMessages, sendSupport } from "@/lib/inbox";
import { replyToCustomer, resumeStale } from "@/lib/ai/inboxAgent";
import { checkLimits } from "@/lib/ai/limits";
import { clearTyping, setTyping } from "@/lib/typing";
import { allowHit } from "@/lib/rateLimit";

const noStore = { "Cache-Control": "no-store" };

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "auth_required" }, { status: 401 });
  // A hand-over nobody answered for 24 hours goes back to the AI assistant (runs in the background; the next poll shows its reply).
  void resumeStale(user).catch(() => {});
  return NextResponse.json({ messages: await listMessages(user.id) }, { headers: noStore });
}

/** The customer writes to support. The AI assistant answers straight away, or hands the conversation to the team. */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "auth_required" }, { status: 401 });
  // 20 messages per 10 minutes per customer keeps the staff inbox from being flooded.
  if (!allowHit(`inbox|${user.id}`, 20, 10 * 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const { text } = await req.json().catch(() => ({}));
  const msg = typeof text === "string" ? await sendSupport(user.id, text) : null;
  if (!msg) return NextResponse.json({ error: "invalid" }, { status: 400 });
  await clearTyping(user.id, "customer");
  // Shares the chat's cost guards; when limited, the message simply waits for the team.
  // Staff watching the conversation see "AI assistant is typing…" while it writes (it clears at once if the AI stays out).
  let ai = null;
  if (checkLimits(`u:${user.id}`) === "ok") {
    await setTyping(user.id, "ai");
    ai = await replyToCustomer(user).catch(() => null);
    await clearTyping(user.id, "ai");
  }
  return NextResponse.json({ message: msg, ai });
}
