import { NextRequest, NextResponse } from "next/server";
import { confirmPaystackPayment, paystackSignatureValid } from "@/lib/paystack";

/**
 * Paystack's server-to-server notice of a payment (set this address in the Paystack dashboard:
 * https://techrightghana.com/api/paystack/webhook). It settles payments even when the customer closes the page before
 * coming back. Unsigned or wrongly signed requests are refused; for a successful charge the payment is still checked with
 * Paystack's API before the order is marked paid. A 5xx answer makes Paystack retry later.
 */
export async function POST(req: NextRequest) {
  const raw = Buffer.from(await req.arrayBuffer());
  if (!paystackSignatureValid(raw, req.headers)) return NextResponse.json({ error: "invalid_signature" }, { status: 401 });

  let event: { event?: string; data?: { reference?: string } };
  try { event = JSON.parse(raw.toString("utf8")); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }

  if (event.event === "charge.success" && typeof event.data?.reference === "string") {
    try {
      const r = await confirmPaystackPayment(event.data.reference, "webhook");
      return NextResponse.json({ received: true, result: r.state });
    } catch (e) {
      console.error(`Paystack webhook for ${event.data.reference} could not be confirmed:`, e);
      return NextResponse.json({ error: "try_again" }, { status: 503 });
    }
  }
  // Other events (refunds, transfers...) aren't used by the shop: acknowledge so Paystack stops resending them.
  return NextResponse.json({ received: true });
}
