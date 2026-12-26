import "server-only";
import type { Order } from "./db";
import { listStaff } from "./admin/staff";
import { listRoles } from "./admin/roles";
import type { Perm } from "./admin/perms";
import { sendStaffPush, type PushContent } from "./push";

/**
 * Alerts to the staff app (TechRight Admin) for new orders, online payments and customer messages. Each one goes only
 * to active staff whose role may see that part of the admin, checked at the moment of sending.
 * None of these throw or need waiting for: an order or message is saved whether or not the alert goes out.
 */
async function alert(perm: Perm, content: PushContent) {
  try {
    const [staff, roles] = await Promise.all([listStaff(), listRoles()]);
    const allowed = new Set(roles.filter((r) => r.perms.includes(perm)).map((r) => r.id));
    const ids = staff.filter((s) => s.active && s.totpEnabled && allowed.has(s.role)).map((s) => s.id);
    if (ids.length) await sendStaffPush(ids, content);
  } catch (e) { console.error("staff alert:", e instanceof Error ? e.message : e); }
}

const money = (n: number) => `GH₵ ${n.toLocaleString("en-GH", { maximumFractionDigits: 2 })}`;
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export function alertNewOrder(o: Order) {
  const first = o.lines[0], more = o.lines.length - 1;
  const how = o.payment.method === "pod" ? "Pay on delivery" : o.paymentStatus === "paid" ? "Paid" : "Not paid yet";
  return alert("orders.view", {
    title: `New order · ${money(o.total)}`,
    body: cut(`${o.customer.name}, ${o.customer.city}: ${first ? `${first.qty} × ${first.name}` : ""}${more > 0 ? ` and ${more} more` : ""}. ${how}.`, 240),
    payload: `order:${o.id}`, tag: `order-${o.id}`,
  });
}

export const alertOrderPaid = (o: Order) => alert("orders.view", {
  title: `Payment received · ${money(o.total)}`,
  body: o.status === "cancelled" ? `${o.customer.name} paid for ${o.id}, but that order was cancelled. Check it.` : `${o.customer.name} paid for ${o.id}.`,
  payload: `order:${o.id}`, tag: `paid-${o.id}`,
});

/** One notification per customer: a newer message replaces the older one instead of filling the screen. */
export async function alertCustomerMessage(userId: string, text: string, needsTeam = false) {
  const { findUserById } = await import("./auth"); // imported here because auth.ts itself uses the inbox
  const name = (await findUserById(userId).catch(() => null))?.name || "A customer";
  return alert("messages.reply", {
    title: needsTeam ? `${name} needs the team` : name, body: needsTeam ? "The assistant handed this conversation to you." : cut(text, 240),
    payload: `chat:${userId}`, tag: `chat-${userId}`,
  });
}
