import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "crypto";
import { noteFailure } from "./security/log";
import { clientIp, countHit, overLimit } from "./rateLimit";

/**
 * Checks the x-admin-key header of the staff API routes (/api/admin/...). Returns null when the key is right, or the
 * response to send. Wrong keys are limited per IP and across the whole site (shared with the recovery page), so the key
 * can't be guessed by trying many values.
 */
export function adminKeyError(req: NextRequest): NextResponse | null {
  const key = process.env.ADMIN_KEY;
  if (!key) return NextResponse.json({ error: "admin_disabled" }, { status: 503 });
  const ipKey = `adminkey|${clientIp(req.headers)}`;
  if (overLimit(ipKey, 10) || overLimit("adminkey|*", 20)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const given = Buffer.from(req.headers.get("x-admin-key") ?? ""), want = Buffer.from(key);
  if (given.length !== want.length || !timingSafeEqual(given, want)) {
    noteFailure(req.headers, "adminKey", req.nextUrl.pathname);
    countHit(ipKey, 15 * 60_000);
    countHit("adminkey|*", 3600_000);
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  return null;
}
