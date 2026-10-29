import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { ORDER_STEPS, updateOrder, type OrderStatus } from "@/lib/db";

const STATUSES: string[] = [...ORDER_STEPS, "cancelled"];

/**
 * Staff endpoint to move an order along or confirm payment, protected by the ADMIN_KEY env var.
 *   curl -X POST $SITE/api/admin/orders/TRG-XXXX -H "x-admin-key: $ADMIN_KEY" \
 *        -H "content-type: application/json" -d '{"status":"packed","note":"Ready for the rider"}'
 *   Body fields (all optional): status, paymentStatus ("paid"), transactionId (the MoMo transaction ID), note.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const key = process.env.ADMIN_KEY;
  if (!key) return NextResponse.json({ error: "admin_disabled" }, { status: 503 });
  const given = Buffer.from(req.headers.get("x-admin-key") ?? "");
  const want = Buffer.from(key);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  if (body.status !== undefined && !STATUSES.includes(body.status)) return NextResponse.json({ error: "invalid_status" }, { status: 400 });
  if (body.paymentStatus !== undefined && body.paymentStatus !== "paid") return NextResponse.json({ error: "invalid_payment_status" }, { status: 400 });
  if (body.transactionId !== undefined && !/^[A-Za-z0-9._-]{6,40}$/.test(String(body.transactionId))) return NextResponse.json({ error: "invalid_transaction_id" }, { status: 400 });
  const order = await updateOrder(id, { status: body.status as OrderStatus | undefined, paymentStatus: body.paymentStatus, paymentRef: body.transactionId ? String(body.transactionId) : undefined, note: typeof body.note === "string" ? body.note.slice(0, 200) : undefined });
  return order ? NextResponse.json({ id: order.id, status: order.status, paymentStatus: order.paymentStatus }) : NextResponse.json({ error: "not_found" }, { status: 404 });
}
