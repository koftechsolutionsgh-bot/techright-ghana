import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { findUserByEmail } from "@/lib/auth";
import { sendSupport } from "@/lib/inbox";

/**
 * Staff reply to a customer's support chat (protected by ADMIN_KEY, like /api/admin/orders).
 *   curl -X POST $SITE/api/admin/messages -H "x-admin-key: $ADMIN_KEY" -H "content-type: application/json" \
 *        -d '{"email":"ama@example.com","text":"Hi Ama, your laptop ships today!"}'
 */
export async function POST(req: NextRequest) {
  const key = process.env.ADMIN_KEY;
  if (!key) return NextResponse.json({ error: "admin_disabled" }, { status: 503 });
  const given = Buffer.from(req.headers.get("x-admin-key") ?? "");
  const want = Buffer.from(key);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { email, userId, text } = await req.json().catch(() => ({}));
  const uid = typeof userId === "string" ? userId : typeof email === "string" ? (await findUserByEmail(email))?.id : undefined;
  if (!uid || typeof text !== "string") return NextResponse.json({ error: "invalid" }, { status: 400 });
  const msg = await sendSupport(uid, text, "in", { by: "staff" });
  return msg ? NextResponse.json({ id: msg.id }) : NextResponse.json({ error: "invalid" }, { status: 400 });
}
