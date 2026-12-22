import { NextRequest, NextResponse } from "next/server";
import { getOrder } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { receiptLink } from "@/lib/receiptLink";

/** For the app: a short-lived link that opens this order's receipt PDF in the phone's browser. Owner only. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [order, user] = await Promise.all([getOrder(id), getCurrentUser()]);
  if (!user) return NextResponse.json({ error: "auth_required" }, { status: 401 });
  if (!order || order.userId !== user.id) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (order.paymentStatus !== "paid") return NextResponse.json({ error: "not_paid" }, { status: 409 });
  return NextResponse.json({ url: await receiptLink(order.id, user.id) });
}
