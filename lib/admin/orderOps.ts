import "server-only";
import { revalidatePath } from "next/cache";
import { ORDER_STEPS, getOrder, updateOrder, type Order, type OrderStatus } from "../db";
import { confirmPaystackPayment } from "../paystack";
import { audit } from "./audit";
import { actorLabel, type StaffMember } from "./session";

/**
 * What staff can do to an order, with every rule and audit entry in one place. Used by the admin website
 * (app/suntech/order-actions.ts) and the staff app (/api/staff/orders). Callers check the permission first.
 */
export interface OpResult { ok: boolean; msg: string }
const no = (msg: string): OpResult => ({ ok: false, msg });
const yes = (msg: string): OpResult => { revalidatePath("/suntech", "layout"); return { ok: true, msg }; };

export type Step = (typeof ORDER_STEPS)[number];
/** The steps an order can still move to. */
export function nextSteps(o: Order): Step[] {
  return o.status === "delivered" || o.status === "cancelled" ? [] : ORDER_STEPS.slice(ORDER_STEPS.indexOf(o.status) + 1);
}

export async function setOrderStatus(staff: StaffMember, id: string, status: string, note: string): Promise<OpResult> {
  const order = await getOrder(id);
  if (!order) return no("Order not found");
  if (!(ORDER_STEPS as readonly string[]).includes(status)) return no("Choose a valid status");
  if (order.status === "delivered" || order.status === "cancelled") return no(`This order is already ${order.status}`);
  if (!nextSteps(order).includes(status as Step)) return no("An order can only move forward");
  const before = { status: order.status, paymentStatus: order.paymentStatus };
  const updated = await updateOrder(id, { status: status as OrderStatus, note: note || undefined, by: staff.email });
  await audit({ actorId: staff.id, actorName: actorLabel(staff), action: "order.status", targetType: "order", targetId: id, reason: note || undefined, before, after: { status: updated?.status, paymentStatus: updated?.paymentStatus } });
  return yes(`Status set to ${status.replaceAll("_", " ")}`);
}

export async function markOrderPaid(staff: StaffMember, id: string, reason: string, ref: string): Promise<OpResult> {
  const order = await getOrder(id);
  if (!order) return no("Order not found");
  if (order.paymentStatus === "paid") return no("Already marked as paid");
  if (order.status === "cancelled") return no("This order is cancelled");
  if (reason.length < 5) return no("Please give a reason (at least 5 characters)");
  if (ref && !/^[A-Za-z0-9._-]{6,40}$/.test(ref)) return no("Transaction ID looks wrong (6-40 letters/numbers)");
  await updateOrder(id, { paymentStatus: "paid", paymentRef: ref || undefined, by: staff.email });
  await audit({ actorId: staff.id, actorName: actorLabel(staff), action: "order.mark_paid", targetType: "order", targetId: id, reason, before: { paymentStatus: "pending" }, after: { paymentStatus: "paid", paymentRef: ref || null } });
  return yes("Marked as paid");
}

/** Asks Paystack about the order's latest payment attempt (e.g. a customer says they paid) and records it if paid. */
export async function checkOrderPayment(id: string): Promise<OpResult> {
  const order = await getOrder(id);
  if (!order) return no("Order not found");
  const pay = order.payment;
  if (pay.method !== "paystack" || !pay.reference) return no("This order has no Paystack payment to check");
  try {
    const r = await confirmPaystackPayment(pay.reference, "staff");
    if (r.state === "paid") return yes("Paystack confirmed the payment: order marked as paid");
    if (r.state === "already_paid") return yes("Already paid");
    revalidatePath("/suntech", "layout");
    return no(r.state === "pending" ? `Not paid yet: Paystack says "${r.paystackStatus}". The customer may still be approving it.`
      : r.state === "mismatch" ? "Paystack shows a payment with a different amount or currency: not marked paid. See the audit log and the Paystack dashboard."
      : r.state === "failed" ? `Not paid: Paystack says "${r.paystackStatus}". The customer can try again with "Pay now" on their order page.`
      : "Paystack doesn't know this payment");
  } catch (e) {
    console.error("Paystack check failed:", e);
    return no("Couldn't reach Paystack just now. Try again in a minute.");
  }
}

export async function cancelOrder(staff: StaffMember, id: string, reason: string): Promise<OpResult> {
  const order = await getOrder(id);
  if (!order) return no("Order not found");
  if (order.status === "delivered") return no("A delivered order can't be cancelled (use a return)");
  if (order.status === "cancelled") return no("Already cancelled");
  if (reason.length < 5) return no("Please give a reason (at least 5 characters)");
  await updateOrder(id, { status: "cancelled", note: reason, by: staff.email });
  await audit({ actorId: staff.id, actorName: actorLabel(staff), action: "order.cancel", targetType: "order", targetId: id, reason, before: { status: order.status }, after: { status: "cancelled", stockReturned: true } });
  return yes("Order cancelled and stock returned");
}
