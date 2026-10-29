import { NextRequest, NextResponse } from "next/server";
import { getOrder } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { buildReceipt } from "@/lib/receipt";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [order, user] = await Promise.all([getOrder(id), getCurrentUser()]);
  if (!user) return NextResponse.json({ error: "auth_required" }, { status: 401 });
  // Owner only; unknown and foreign orders look identical.
  if (!order || order.userId !== user.id) return NextResponse.json({ error: "not_found" }, { status: 404 });
  // A receipt proves payment, so it only exists once the order is paid.
  if (order.paymentStatus !== "paid") return NextResponse.json({ error: "not_paid" }, { status: 409 });

  const pdf = await buildReceipt(order);
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="TechRight-receipt-${order.id}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
