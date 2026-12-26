import { NextRequest, NextResponse } from "next/server";
import { adminKeyError } from "@/lib/adminKey";
import { deliverDue } from "@/lib/scheduled";
import { allowHit, clientIp } from "@/lib/rateLimit";

/**
 * Sends scheduled messages whose time has come (lib/scheduled.ts).
 *
 * On Hostinger the app stops after 5 minutes without a request and can't call itself, so a Hostinger cron job calls this
 * every minute, which wakes the app:
 *   curl -s -X POST https://techrightghana.com/api/admin/cron/scheduled
 * No key is needed: it only sends messages staff already booked, at or after their time, so calling it early or often
 * changes nothing. With the admin key it also says how many it sent.
 */
export async function POST(req: NextRequest) {
  const headers = { "Cache-Control": "no-store" };
  if (!allowHit(`cron-scheduled|${clientIp(req.headers)}`, 20, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429, headers });
  const withKey = req.headers.has("x-admin-key");
  const denied = withKey ? adminKeyError(req) : null;
  if (denied) return denied;
  try {
    const sent = await deliverDue();
    return NextResponse.json(withKey ? { sent } : { ok: true }, { headers });
  } catch (e) {
    console.error("scheduled messages:", e);
    return NextResponse.json({ error: "failed" }, { status: 500, headers });
  }
}
