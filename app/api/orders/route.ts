import { NextRequest, NextResponse } from "next/server";
import { createOrder, OutOfStockError } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import type { OrderInput } from "@/lib/types";
import { toE164 } from "@/lib/phone";
import { checkoutMethods, startPaystackPayment } from "@/lib/paystack";
import { appOrigin } from "@/lib/appOrigin";

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

/**
 * Places an order. For pay on delivery that's all; for Paystack the order is saved first (stock held, payment pending),
 * then a Paystack payment page is opened and its address returned as `payUrl`. If Paystack can't be reached the order is
 * still saved and `payError` tells the checkout to send the customer to the order page, where "Pay now" tries again.
 */
export async function POST(req: NextRequest) {
  // Enforced here, not just in the UI: only signed-in customers can place orders.
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "auth_required" }, { status: 401 });

  let body: OrderInput;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid_request" }, { status: 400 }); }

  const { items, customer, payment } = body ?? {};
  if (!Array.isArray(items) || items.length === 0) return NextResponse.json({ error: "empty_cart" }, { status: 400 });
  // Delivery phone can be from any country; it is stored in international format.
  const phone = toE164(customer?.phone ?? "");
  if (!customer?.name?.trim() || !customer?.address?.trim() || !customer?.city?.trim()) return NextResponse.json({ error: "invalid_details" }, { status: 400 });
  if (!phone) return NextResponse.json({ error: "invalid_phone" }, { status: 400 });
  // Only the methods switched on for checkout are accepted (Paystack needs its key on the server).
  const method = payment?.method;
  if (method !== "paystack" && method !== "pod") return NextResponse.json({ error: "invalid_payment" }, { status: 400 });
  if (!checkoutMethods().includes(method)) return NextResponse.json({ error: "payment_unavailable" }, { status: 400 });

  let order;
  try {
    order = await createOrder({ items, customer: { ...customer, phone }, payment: { method } }, user.id);
  } catch (e) {
    if (e instanceof OutOfStockError) return NextResponse.json({ error: "out_of_stock", product: e.productName }, { status: 409 });
    return NextResponse.json({ error: "order_failed" }, { status: 400 });
  }
  if (method !== "paystack") return NextResponse.json({ id: order.id });

  // Paystack sends its receipt to this address: the one typed at checkout, else the account's.
  const email = customer.email?.trim() && emailOk(customer.email.trim()) ? customer.email.trim() : user.email;
  try {
    return NextResponse.json({ id: order.id, payUrl: await startPaystackPayment(order, email, appOrigin(req)) });
  } catch (e) {
    console.error(`Could not open Paystack for order ${order.id}:`, e);
    return NextResponse.json({ id: order.id, payError: true });
  }
}
