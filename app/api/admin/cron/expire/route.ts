import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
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
  const key = process.env.ADMIN_KEY;
  if (!key) return NextResponse.json({ error: "admin_disabled" }, { status: 503 });
  const given = Buffer.from(req.headers.get("x-admin-key") ?? ""), want = Buffer.from(key);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const cancelled = await expireUnpaidOrders(stillUnpaid);
  return NextResponse.json({ cancelled });
}
