import { NextRequest, NextResponse } from "next/server";
import { createOrder, OutOfStockError } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import type { OrderInput } from "@/lib/types";
import { countryOf, toE164 } from "@/lib/phone";
import { paymentEnabled } from "@/lib/payments";

const NETWORKS = ["MTN MoMo", "Telecel Cash", "AT Money"];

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
  // Mobile Money (MTN, Telecel, AT) only works with Ghana numbers.
  const momo = payment?.method === "momo" ? toE164(payment.number ?? "") : null;
  if (payment?.method === "momo" && (!NETWORKS.includes(payment.network) || !momo || countryOf(momo) !== "GH"))
    return NextResponse.json({ error: "invalid_momo" }, { status: 400 });
  if (payment?.method === "card" && !/^\d{4}$/.test(payment.last4 ?? ""))
    return NextResponse.json({ error: "invalid_card" }, { status: 400 });
  if (!["momo", "card", "pod"].includes(payment?.method)) return NextResponse.json({ error: "invalid_payment" }, { status: 400 });
  if (!paymentEnabled(payment.method)) return NextResponse.json({ error: "payment_unavailable" }, { status: 400 });

  try {
    const order = await createOrder({ items, customer: { ...customer, phone }, payment: payment.method === "momo" ? { ...payment, number: momo! } : payment }, user.id);
    return NextResponse.json({ id: order.id });
  } catch (e) {
    if (e instanceof OutOfStockError) return NextResponse.json({ error: "out_of_stock", product: e.productName }, { status: 409 });
    return NextResponse.json({ error: "order_failed" }, { status: 400 });
  }
}
