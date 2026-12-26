import { StaffError, staffRoute, str } from "@/lib/admin/appSession";
import { can, type Perm } from "@/lib/admin/perms";
import { listAudit } from "@/lib/admin/audit";
import { cancelOrder, checkOrderPayment, markOrderPaid, nextSteps, setOrderStatus } from "@/lib/admin/orderOps";
import { getOrder } from "@/lib/db";

export const GET = staffRoute("orders.view", async ({ staff, params }) => {
  const o = await getOrder(params.id);
  if (!o) throw new StaffError(404, "not_found", "Order not found.");
  const paid = (await listAudit({ targetType: "order", targetId: o.id })).filter((a) => a.action === "order.mark_paid");
  const open = o.status !== "cancelled";
  return {
    id: o.id, tracking: o.trackingNumber, createdAt: o.createdAt, status: o.status, paid: o.paymentStatus === "paid", paidAt: o.paidAt, testPayment: !!o.testPayment,
    paymentRef: o.paymentRef, method: o.payment.method, paymentDetail: o.payment.method === "paystack" ? o.payment.detail : undefined,
    lines: o.lines, subtotal: o.subtotal, delivery: o.delivery, discount: o.discount ? { percent: o.discount.percent, amount: o.discount.amount } : undefined, total: o.total,
    customer: o.customer, customerId: can(staff, "customers.view") || can(staff, "messages.reply") ? o.userId : undefined,
    // One timeline: status changes plus payments a colleague confirmed by hand.
    history: [...o.history.map((h) => ({ at: h.at, status: h.status as string, note: h.note, by: h.by })), ...paid.map((a) => ({ at: a.createdAt, status: "marked_paid", note: a.reason, by: a.actorName }))].sort((a, b) => a.at.localeCompare(b.at)),
    // What this person may do now, so the app only offers buttons that will work.
    can: {
      steps: can(staff, "orders.update") ? nextSteps(o) : [],
      markPaid: can(staff, "orders.markpaid") && !(o.paymentStatus === "paid") && open,
      checkPaystack: can(staff, "orders.markpaid") && o.paymentStatus !== "paid" && o.payment.method === "paystack" && !!o.payment.reference,
      cancel: can(staff, "orders.cancel") && open && o.status !== "delivered",
    },
  };
});

const NEEDS: Record<string, Perm> = { status: "orders.update", paid: "orders.markpaid", check: "orders.markpaid", cancel: "orders.cancel" };

/** {action: "status", status, note} | {action: "paid", reason, ref} | {action: "check"} | {action: "cancel", reason} */
export const POST = staffRoute("orders.view", async ({ staff, params, body }) => {
  const action = str(body.action), perm = Object.hasOwn(NEEDS, action) ? NEEDS[action] : null;
  if (!perm) throw new StaffError(400, "invalid", "Unknown action.");
  if (!can(staff, perm)) throw new StaffError(403, "no_access", "Your role doesn't have access to this.");
  const r = action === "status" ? await setOrderStatus(staff, params.id, str(body.status), str(body.note))
    : action === "paid" ? await markOrderPaid(staff, params.id, str(body.reason), str(body.ref, 40))
    : action === "check" ? await checkOrderPayment(params.id)
    : await cancelOrder(staff, params.id, str(body.reason));
  if (!r.ok) throw new StaffError(409, "refused", r.msg);
  return { message: r.msg };
});
