"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ORDER_STEPS, getOrder, updateOrder, type OrderStatus } from "@/lib/db";
import { requireStaff, actorLabel } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";
import { confirmPaystackPayment } from "@/lib/paystack";

const back = (id: string, kind: "ok" | "err", msg: string) => redirect(`/suntech/orders/${id}?${kind}=${encodeURIComponent(msg)}`);
const clean = (v: FormDataEntryValue | null, max = 200) => String(v ?? "").trim().slice(0, max);

export async function setStatusAction(formData: FormData) {
  const staff = await requireStaff("orders.update");
  const id = clean(formData.get("id")), status = clean(formData.get("status")) as OrderStatus, note = clean(formData.get("note"));
  const order = await getOrder(id);
  if (!order) back(id, "err", "Order not found");
  if (!(ORDER_STEPS as readonly string[]).includes(status)) back(id, "err", "Choose a valid status");
  if (order!.status === "delivered" || order!.status === "cancelled") back(id, "err", `This order is already ${order!.status}`);
  if (ORDER_STEPS.indexOf(status as (typeof ORDER_STEPS)[number]) <= ORDER_STEPS.indexOf(order!.status as (typeof ORDER_STEPS)[number])) back(id, "err", "An order can only move forward");
  const before = { status: order!.status, paymentStatus: order!.paymentStatus };
  const updated = await updateOrder(id, { status, note: note || undefined, by: staff.email });
  await audit({ actorId: staff.id, actorName: actorLabel(staff), action: "order.status", targetType: "order", targetId: id, reason: note || undefined, before, after: { status: updated?.status, paymentStatus: updated?.paymentStatus } });
  revalidatePath("/suntech", "layout");
  back(id, "ok", `Status set to ${status.replaceAll("_", " ")}`);
}

export async function markPaidAction(formData: FormData) {
  const staff = await requireStaff("orders.markpaid");
  const id = clean(formData.get("id")), reason = clean(formData.get("reason")), ref = clean(formData.get("ref"), 40);
  const order = await getOrder(id);
  if (!order) back(id, "err", "Order not found");
  if (order!.paymentStatus === "paid") back(id, "err", "Already marked as paid");
  if (order!.status === "cancelled") back(id, "err", "This order is cancelled");
  if (reason.length < 5) back(id, "err", "Please give a reason (at least 5 characters)");
  if (ref && !/^[A-Za-z0-9._-]{6,40}$/.test(ref)) back(id, "err", "Transaction ID looks wrong (6-40 letters/numbers)");
  await updateOrder(id, { paymentStatus: "paid", paymentRef: ref || undefined, by: staff.email });
  await audit({ actorId: staff.id, actorName: actorLabel(staff), action: "order.mark_paid", targetType: "order", targetId: id, reason, before: { paymentStatus: "pending" }, after: { paymentStatus: "paid", paymentRef: ref || null } });
  revalidatePath("/suntech", "layout");
  back(id, "ok", "Marked as paid");
}

/** Asks Paystack about the order's latest payment attempt (e.g. a customer says they paid) and records it if paid. */
export async function checkPaystackAction(formData: FormData) {
  await requireStaff("orders.markpaid");
  const id = clean(formData.get("id"));
  const order = await getOrder(id);
  if (!order) back(id, "err", "Order not found");
  const pay = order!.payment;
  if (pay.method !== "paystack" || !pay.reference) back(id, "err", "This order has no Paystack payment to check");
  let message = "";
  try {
    const r = await confirmPaystackPayment((pay as { reference: string }).reference, "staff");
    message = r.state === "paid" ? "Paystack confirmed the payment: order marked as paid"
      : r.state === "already_paid" ? "Already paid"
      : r.state === "pending" ? `Not paid yet: Paystack says "${r.paystackStatus}". The customer may still be approving it.`
      : r.state === "mismatch" ? "Paystack shows a payment with a different amount or currency: not marked paid. See the audit log and the Paystack dashboard."
      : r.state === "failed" ? `Not paid: Paystack says "${r.paystackStatus}". The customer can try again with "Pay now" on their order page.`
      : "Paystack doesn't know this payment";
  } catch (e) {
    console.error("Paystack check failed:", e);
    back(id, "err", "Couldn't reach Paystack just now. Try again in a minute.");
  }
  revalidatePath("/suntech", "layout");
  back(id, message.startsWith("Paystack confirmed") || message === "Already paid" ? "ok" : "err", message);
}

export async function cancelOrderAction(formData: FormData) {
  const staff = await requireStaff("orders.cancel");
  const id = clean(formData.get("id")), reason = clean(formData.get("reason"));
  const order = await getOrder(id);
  if (!order) back(id, "err", "Order not found");
  if (order!.status === "delivered") back(id, "err", "A delivered order can't be cancelled (use a return)");
  if (order!.status === "cancelled") back(id, "err", "Already cancelled");
  if (reason.length < 5) back(id, "err", "Please give a reason (at least 5 characters)");
  await updateOrder(id, { status: "cancelled", note: reason, by: staff.email });
  await audit({ actorId: staff.id, actorName: actorLabel(staff), action: "order.cancel", targetType: "order", targetId: id, reason, before: { status: order!.status }, after: { status: "cancelled", stockReturned: true } });
  revalidatePath("/suntech", "layout");
  back(id, "ok", "Order cancelled and stock returned");
}
