import { NextRequest, NextResponse } from "next/server";
import { getOrder } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { buildReceipt } from "@/lib/receipt";
import { receiptKeyValid } from "@/lib/receiptLink";

/**
 * The receipt PDF. The website opens it with the customer's session; the app opens it in the phone's browser with a
 * short-lived signed link from /api/orders/[id]/receipt-link instead.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sp = req.nextUrl.searchParams;
  const [order, user] = await Promise.all([getOrder(id), getCurrentUser()]);
  const byLink = !!order?.userId && (await receiptKeyValid(id, order.userId, sp.get("exp"), sp.get("key")));
  if (!user && !byLink) return NextResponse.json({ error: "auth_required" }, { status: 401 });
  // Owner only; unknown and foreign orders look identical.
  if (!order || (!byLink && order.userId !== user?.id)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  // A receipt proves payment, so it only exists once the order is paid.
  if (order.paymentStatus !== "paid") return NextResponse.json({ error: "not_paid" }, { status: 409 });

  const pdf = await buildReceipt(order);
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      // A signed link opens in the phone's browser, which shows the PDF where it can; the website downloads it.
      "Content-Disposition": `${byLink ? "inline" : "attachment"}; filename="TechRight-receipt-${order.id}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
