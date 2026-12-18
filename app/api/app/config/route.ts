import { NextResponse } from "next/server";
import { checkoutMethods } from "@/lib/paystack";
import { DELIVERY_FEE, FREE_DELIVERY_MIN } from "@/lib/db";

/** Settings the mobile app reads at start-up: which payment methods checkout offers and the delivery fee rule. */
export async function GET() {
  return NextResponse.json(
    { paymentMethods: checkoutMethods(), deliveryFee: DELIVERY_FEE, freeDeliveryMin: FREE_DELIVERY_MIN },
    { headers: { "Cache-Control": "no-store" } },
  );
}
