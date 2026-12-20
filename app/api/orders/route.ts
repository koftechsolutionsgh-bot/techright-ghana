import { NextRequest, NextResponse } from "next/server";
import { createOrder, getOrdersByUser, OutOfStockError } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import type { OrderInput } from "@/lib/types";
import { toE164 } from "@/lib/phone";
import { checkoutMethods, startPaystackPayment } from "@/lib/paystack";
import { appOrigin } from "@/lib/appOrigin";
import { countHit, overLimit } from "@/lib/rateLimit";
import { SpinError } from "@/lib/spin";

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

/** The signed-in customer's orders, newest first (used by the mobile app). */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "auth_required" }, { status: 401 });
  return NextResponse.json({ orders: await getOrdersByUser(user.id) }, { headers: { "Cache-Control": "no-store" } });
}

/**
 * Places an order. For pay on delivery that's all; for Paystack the order is saved first (stock held, payment pending),
 * then a Paystack payment page is opened and its address returned as `payUrl`. If Paystack can't be reached the order is
 * still saved and `payError` tells the checkout to send the customer to the order page, where "Pay now" tries again.
 */
export async function POST(req: NextRequest) {
  // Enforced here, not just in the UI: only signed-in customers can place orders.
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "auth_required" }, { status: 401 });
  // Each order holds stock until it's paid or expires, so one account can't place more than 10 an hour.
  if (overLimit(`order|${user.id}`, 10)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  let body: OrderInput;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid_request" }, { status: 400 }); }

  const { items, payment } = body ?? {};
  if (!Array.isArray(items) || items.length === 0) return NextResponse.json({ error: "empty_cart" }, { status: 400 });
  if (items.length > 50 || !items.every((i) => i && typeof i.id === "string" && Number.isFinite(i.qty))) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  // Only the expected fields, as trimmed text of a sensible length.
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim() : "").slice(0, max);
  const c = body?.customer;
  const typedEmail = text(c?.email, 120);
  const customer = { name: text(c?.name, 80), phone: text(c?.phone, 30), ...(typedEmail ? { email: typedEmail } : {}), address: text(c?.address, 300), city: text(c?.city, 80) };
  // Delivery phone can be from any country; it is stored in international format.
  const phone = toE164(customer.phone);
  if (!customer.name || !customer.address || !customer.city) return NextResponse.json({ error: "invalid_details" }, { status: 400 });
  if (!phone) return NextResponse.json({ error: "invalid_phone" }, { status: 400 });
  // Only the methods switched on for checkout are accepted (Paystack needs its key on the server).
  const method = payment?.method;
  if (method !== "paystack" && method !== "pod") return NextResponse.json({ error: "invalid_payment" }, { status: 400 });
  if (!checkoutMethods().includes(method)) return NextResponse.json({ error: "payment_unavailable" }, { status: 400 });

  // A Spin & Win reward from the app (an id like spin_0a1b2c3d4e5f); the server checks it and works out the discount.
  const rewardId = typeof body?.rewardId === "string" && /^spin_[a-f0-9]{12}$/.test(body.rewardId) ? body.rewardId : undefined;
  if (body?.rewardId !== undefined && !rewardId) return NextResponse.json({ error: "reward_invalid" }, { status: 400 });

  let order;
  try {
    order = await createOrder({ items, customer: { ...customer, phone }, payment: { method }, ...(rewardId ? { rewardId } : {}) }, user.id);
  } catch (e) {
    if (e instanceof OutOfStockError) return NextResponse.json({ error: "out_of_stock", product: e.productName }, { status: 409 });
    if (e instanceof SpinError) return NextResponse.json({ error: e.code }, { status: 400 });
    return NextResponse.json({ error: "order_failed" }, { status: 400 });
  }
  countHit(`order|${user.id}`, 3600_000);
  if (method !== "paystack") return NextResponse.json({ id: order.id });

  // Paystack sends its receipt to this address: the one typed at checkout, else the account's.
  const email = customer.email?.trim() && emailOk(customer.email.trim()) ? customer.email.trim() : user.email;
  try {
    return NextResponse.json({
      id: order.id,
      // client: "app" comes from the mobile app: Paystack then returns the customer to the app, not the website.
      payUrl: await startPaystackPayment(order, email, appOrigin(req), { app: (body as { client?: unknown }).client === "app" }),
    });
  } catch (e) {
    console.error(`Could not open Paystack for order ${order.id}:`, e);
    return NextResponse.json({ id: order.id, payError: true });
  }
}
