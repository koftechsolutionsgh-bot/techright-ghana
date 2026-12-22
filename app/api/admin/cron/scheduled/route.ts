import { NextRequest, NextResponse } from "next/server";
import { adminKeyError } from "@/lib/adminKey";
import { deliverDue } from "@/lib/scheduled";

/**
 * Sends scheduled messages whose time has come (lib/scheduled.ts). The server calls this itself every minute
 * (instrumentation.ts). As a backup, a Hostinger cron job can call it too, e.g. every 5 minutes:
 *   curl -s -X POST https://techrightghana.com/api/admin/cron/scheduled -H "x-admin-key: $ADMIN_KEY"
 */
export async function POST(req: NextRequest) {
  const denied = adminKeyError(req);
  if (denied) return denied;
  return NextResponse.json({ sent: await deliverDue() }, { headers: { "Cache-Control": "no-store" } });
}
