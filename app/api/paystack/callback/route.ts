import { NextRequest, NextResponse } from "next/server";
import { appOrigin } from "@/lib/appOrigin";
import { confirmPaystackPayment, orderIdFromReference } from "@/lib/paystack";

/**
 * Where Paystack sends the customer back after paying (it adds ?reference=...&trxref=...). The query string is never
 * trusted: the payment is checked with Paystack's API, then the customer lands on their order page with the outcome.
 */
export async function GET(req: NextRequest) {
  const origin = appOrigin(req);
  const reference = (req.nextUrl.searchParams.get("reference") || req.nextUrl.searchParams.get("trxref") || "").trim();
  const orderId = orderIdFromReference(reference);
  if (!orderId) return NextResponse.redirect(`${origin}/account/orders`, 303);
  let outcome = "pending";
  try {
    const r = await confirmPaystackPayment(reference, "callback");
    outcome = r.state === "paid" || r.state === "already_paid" ? "paid" : r.state === "failed" || r.state === "mismatch" ? "failed" : "pending";
  } catch (e) {
    // Paystack couldn't be asked just now: the webhook (or the order page's "Pay now" check) will settle it.
    console.error(`Paystack callback check for ${reference} failed:`, e);
  }
  return NextResponse.redirect(`${origin}/order/${encodeURIComponent(orderId)}?payment=${outcome}`, 303);
}
