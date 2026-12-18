import { NextRequest, NextResponse } from "next/server";
import { appOrigin } from "@/lib/appOrigin";
import { returnOutcome } from "@/lib/paystack";

/**
 * Where Paystack sends the customer back after paying (it adds ?reference=...&trxref=...). The query string is never
 * trusted: the payment is checked with Paystack's API, then the customer lands on their order page with the outcome.
 */
export async function GET(req: NextRequest) {
  const origin = appOrigin(req);
  const reference = (req.nextUrl.searchParams.get("reference") || req.nextUrl.searchParams.get("trxref") || "").trim();
  const r = await returnOutcome(reference, "callback");
  if (!r) return NextResponse.redirect(`${origin}/account/orders`, 303);
  return NextResponse.redirect(`${origin}/order/${encodeURIComponent(r.orderId)}?payment=${r.outcome}`, 303);
}
