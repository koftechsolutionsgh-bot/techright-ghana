import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { unreadCount } from "@/lib/inbox";
import { resumeStale } from "@/lib/ai/inboxAgent";

// Polled by the header bell. Signed-out visitors simply have 0.
export async function GET() {
  const user = await getCurrentUser();
  if (user) void resumeStale(user).catch(() => {}); // lets a conversation nobody on the team answered for 24 hours go back to the AI
  return NextResponse.json({ count: user ? await unreadCount(user.id) : 0 }, { headers: { "Cache-Control": "no-store" } });
}
