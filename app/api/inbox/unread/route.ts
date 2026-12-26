import { NextRequest, NextResponse } from "next/server";
import { loadSessionUser, sessionUserId } from "@/lib/auth";
import { unreadCount } from "@/lib/inbox";
import { resumeStale } from "@/lib/ai/inboxAgent";
import { allowHit, clientIp, retryAfter } from "@/lib/rateLimit";

const MINUTE = 60_000;
/** Per customer: the website asks twice a minute per open tab and the app once, so this leaves plenty of room. */
const USER_MAX = 30;
/** Per IP, signed-out callers only, so customers sharing a mobile network's IP are never affected by it. */
const GUEST_MAX = 30;

const fail = (error: string, status: number, wait?: number) =>
  NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store", ...(wait ? { "Retry-After": String(wait) } : {}) } });

/**
 * Polled by the header bell (components/Auth.tsx) and the mobile app. Limits are checked before the database is touched.
 * 401 means "signed out": the app then ends its session, so a database problem must answer 503, never 401.
 */
export async function GET(req: NextRequest) {
  const uid = await sessionUserId();
  const key = uid ? `unread|${uid}` : `unread-guest|${clientIp(req.headers)}`;
  if (!allowHit(key, uid ? USER_MAX : GUEST_MAX, MINUTE)) return fail("rate_limited", 429, retryAfter(key));
  if (!uid) return fail("auth_required", 401);
  try {
    const user = await loadSessionUser(uid);
    if (!user) return fail("auth_required", 401);
    // Lets a conversation nobody on the team answered for 24 hours go back to the AI. It reads the whole conversation, so once a minute is enough.
    if (allowHit(`unread-resume|${user.id}`, 1, MINUTE)) void resumeStale(user).catch(() => {});
    return NextResponse.json({ count: await unreadCount(user.id) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("inbox/unread:", e);
    return fail("unavailable", 503, 60);
  }
}
