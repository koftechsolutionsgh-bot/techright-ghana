import { NextRequest } from "next/server";
import { returnOutcome } from "@/lib/paystack";
import { appLink, appReturnPage } from "@/lib/appLink";

/**
 * Paystack's return and cancel address for payments started in the mobile app (see startPaystackPayment). Like
 * /api/paystack/callback it checks the payment with Paystack's API, then hands the customer back to the app, which
 * reloads the order from the server. The result in the link only picks the message the app shows.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const cancelled = sp.get("cancelled")?.trim() ?? "";
  if (/^TRG-[A-Z0-9]{4,20}$/.test(cancelled)) {
    return appReturnPage(appLink("payment", { order: cancelled, result: "cancelled" }), "Payment cancelled", "Nothing was charged. Returning to the app…");
  }
  const r = await returnOutcome((sp.get("reference") || sp.get("trxref") || "").trim(), "app return");
  if (!r) return appReturnPage(appLink("payment", { result: "unknown" }), "Back to TechRight", "Returning to the app…");
  const text = { paid: "Payment received. Returning to the app…", failed: "The payment didn't go through. Returning to the app…", pending: "Your payment is being confirmed. Returning to the app…" }[r.outcome];
  return appReturnPage(appLink("payment", { order: r.orderId, result: r.outcome }), r.outcome === "paid" ? "Payment received" : "Back to TechRight", text);
}
