import { NextRequest, NextResponse } from "next/server";
import { getOrder } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { appOrigin } from "@/lib/appOrigin";
import { confirmPaystackPayment, paystackEnabled, startPaystackPayment } from "@/lib/paystack";

/**
 * "Pay now" on an unpaid Paystack order (after a cancelled or failed attempt, or when Paystack couldn't be opened at
 * checkout). The last attempt is checked with Paystack first, so a payment that went through, or a Mobile Money
 * approval still waiting on the customer's phone, never leads to paying twice.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "auth_required" }, { status: 401 });
  const { id } = await params;
  const o = await getOrder(id);
  // Same rule as the order page: only the order's owner.
  if (!o || o.userId !== user.id) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (o.paymentStatus === "paid") return NextResponse.json({ paid: true });
  if (o.status === "cancelled") return NextResponse.json({ error: "cancelled" }, { status: 409 });
  if (o.payment.method !== "paystack" || !paystackEnabled()) return NextResponse.json({ error: "payment_unavailable" }, { status: 400 });

  try {
    if (o.payment.reference) {
      const last = await confirmPaystackPayment(o.payment.reference, "customer");
      if (last.state === "paid" || last.state === "already_paid") return NextResponse.json({ paid: true });
      if (last.state === "pending") return NextResponse.json({ error: "payment_pending" }, { status: 409 });
    }
    // The mobile app sends { client: "app" }, so Paystack returns the customer to the app; the website sends no body.
    const body = await req.json().catch(() => null);
    const app = body?.client === "app";
    return NextResponse.json({ payUrl: await startPaystackPayment(o, o.customer.email?.trim() || user.email, appOrigin(req), { app }) });
  } catch (e) {
    console.error(`Pay now for ${o.id} failed:`, e);
    return NextResponse.json({ error: "payment_start_failed" }, { status: 502 });
  }
}
