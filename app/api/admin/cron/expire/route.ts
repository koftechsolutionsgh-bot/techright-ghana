import { NextRequest, NextResponse } from "next/server";
import { adminKeyError } from "@/lib/adminKey";
import { expireUnpaidOrders } from "@/lib/db";
import { stillUnpaid } from "@/lib/paystack";

/**
 * Cancels unpaid online-payment orders older than UNPAID_EXPIRY_HOURS (default 24) and returns their stock. Paystack
 * orders are checked with Paystack first, so a payment approved late is kept.
 * Call it from a Hostinger cron job, e.g. hourly:
 *   curl -s -X POST https://techrightghana.com/api/admin/cron/expire -H "x-admin-key: $ADMIN_KEY"
 * The admin Today page also runs it whenever someone opens it.
 */
export async function POST(req: NextRequest) {
  const denied = adminKeyError(req);
  if (denied) return denied;
  const cancelled = await expireUnpaidOrders(stillUnpaid);
  return NextResponse.json({ cancelled });
}
