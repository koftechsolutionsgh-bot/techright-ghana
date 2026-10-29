import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listMessages, sendSupport } from "@/lib/inbox";
import { replyToCustomer, resumeStale } from "@/lib/ai/inboxAgent";
import { checkLimits } from "@/lib/ai/limits";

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
  const { text } = await req.json().catch(() => ({}));
  const msg = typeof text === "string" ? await sendSupport(user.id, text) : null;
  if (!msg) return NextResponse.json({ error: "invalid" }, { status: 400 });
  // Shares the chat's cost guards; when limited, the message simply waits for the team.
  const ai = checkLimits(`u:${user.id}`) === "ok" ? await replyToCustomer(user).catch(() => null) : null;
  return NextResponse.json({ message: msg, ai });
}
