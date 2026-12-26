import { StaffError, staffRoute, str } from "@/lib/admin/appSession";
import { can } from "@/lib/admin/perms";
import { actorLabel } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";
import { findUserById } from "@/lib/auth";
import { listMessages, sendSupport, threadState, whoWrote } from "@/lib/inbox";
import { clearTyping } from "@/lib/typing";

export const GET = staffRoute("messages.reply", async ({ staff, params }) => {
  const u = await findUserById(params.userId);
  if (!u) throw new StaffError(404, "not_found", "Customer not found.");
  const support = (await listMessages(u.id)).filter((m) => m.type === "support"), last = support.at(-1), state = threadState(support);
  return {
    userId: u.id, name: u.name, phone: u.phone, canOpen: can(staff, "customers.view"), state, waiting: state === "needs_team" || (!!last && whoWrote(last) === "customer"),
    messages: support.slice(-200).map((m) => ({ id: m.id, from: whoWrote(m), text: m.text ?? "", at: m.createdAt, handed: !!m.needsHuman })),
  };
});

/** {text}: a reply (or a first message) to the customer; it also reaches their phone if they use the shop app. */
export const POST = staffRoute("messages.reply", async ({ staff, params, body }) => {
  const text = str(body.text, 2000);
  if (text.length < 2) throw new StaffError(400, "invalid", "Write a reply first.");
  const u = await findUserById(params.userId);
  if (!u) throw new StaffError(404, "not_found", "Customer not found.");
  await sendSupport(u.id, text, "in", { by: "staff" });
  await clearTyping(u.id, "staff");
  await audit({ actorId: staff.id, actorName: actorLabel(staff), action: "support.reply", targetType: "customer", targetId: u.id, reason: text.slice(0, 200) });
  return { ok: true };
});
