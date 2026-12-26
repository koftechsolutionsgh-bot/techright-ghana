"use server";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/admin/session";
import { cancelOrder, checkOrderPayment, markOrderPaid, setOrderStatus, type OpResult } from "@/lib/admin/orderOps";

// The rules and audit entries are in lib/admin/orderOps.ts, shared with the staff app.
const back = (id: string, r: OpResult) => redirect(`/suntech/orders/${id}?${r.ok ? "ok" : "err"}=${encodeURIComponent(r.msg)}`);
const clean = (v: FormDataEntryValue | null, max = 200) => String(v ?? "").trim().slice(0, max);

export async function setStatusAction(formData: FormData) {
  const staff = await requireStaff("orders.update");
  const id = clean(formData.get("id"));
  back(id, await setOrderStatus(staff, id, clean(formData.get("status")), clean(formData.get("note"))));
}

export async function markPaidAction(formData: FormData) {
  const staff = await requireStaff("orders.markpaid");
  const id = clean(formData.get("id"));
  back(id, await markOrderPaid(staff, id, clean(formData.get("reason")), clean(formData.get("ref"), 40)));
}

/** Asks Paystack about the order's latest payment attempt (e.g. a customer says they paid) and records it if paid. */
export async function checkPaystackAction(formData: FormData) {
  await requireStaff("orders.markpaid");
  const id = clean(formData.get("id"));
  back(id, await checkOrderPayment(id));
}

export async function cancelOrderAction(formData: FormData) {
  const staff = await requireStaff("orders.cancel");
  const id = clean(formData.get("id"));
  back(id, await cancelOrder(staff, id, clean(formData.get("reason"))));
}
