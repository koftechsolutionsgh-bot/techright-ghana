"use server";
import { revalidatePath } from "next/cache";
import { requireStaff, actorLabel } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";
import { can } from "@/lib/admin/perms";
import { findUserByEmail } from "@/lib/auth";
import { AUDIENCES, audienceIds, isAudience, prepareGroupMessage, sendGroupMessage } from "@/lib/groupMessage";
import { cancelScheduled, listScheduled, parseSendAt, schedule } from "@/lib/scheduled";

/** After sending: who got it, when it is booked for, or what to fix (the form keeps what was typed). */
export type GroupState = { sent: number; mode: "test" | "send"; at: number } | { scheduled: string; at: number } | { err: string } | null;

/** Sends a group message: a test to the staff member's own customer account, to the chosen group now, or later. */
export async function sendGroupMessageAction(_prev: GroupState, formData: FormData): Promise<GroupState> {
  const staff = await requireStaff("messages.broadcast");
  const mode = formData.get("mode") === "send" ? "send" : "test";
  const prepared = prepareGroupMessage({ title: String(formData.get("title") ?? ""), body: String(formData.get("body") ?? "") });
  if ("error" in prepared) return { err: prepared.error };

  if (mode === "test") {
    const me = await findUserByEmail(staff.email);
    if (!me) return { err: `There is no customer account with your email (${staff.email}). Create one on the website or in the app with that email to receive tests.` };
    const sent = await sendGroupMessage([me.id], prepared.vars);
    return { sent, mode, at: Date.now() };
  }

  const audience = formData.get("audience");
  if (!isAudience(audience)) return { err: "Choose who gets the message." };
  if (formData.get("confirm") !== "yes") return { err: "Tick “Yes, send it” first." };
  const skip = formData.get("skipOptedOut") === "yes";

  if (formData.get("when") === "later") {
    const when = parseSendAt(String(formData.get("sendAt") ?? ""));
    if ("error" in when) return { err: when.error };
    const s = await schedule({ target: { kind: "group", audience, skipOptedOut: skip }, title: prepared.vars.title, body: prepared.vars.body, sendAt: when.at, by: { id: staff.id, name: actorLabel(staff) } });
    await audit({ actorId: staff.id, actorName: actorLabel(staff), action: "group.schedule", targetType: "customers", targetId: audience, reason: `For ${s.sendAt}, ${AUDIENCES[audience].label}${skip ? " (offers on)" : ""}: ${s.title}: ${s.body}`.slice(0, 500) });
    revalidatePath("/suntech/customers/message");
    return { scheduled: s.sendAt, at: Date.now() };
  }

  const ids = await audienceIds(audience, skip);
  if (!ids.length) return { err: `No ${AUDIENCES[audience].label.toLowerCase()} to send to yet.` };
  const sent = await sendGroupMessage(ids, prepared.vars);
  await audit({
    actorId: staff.id, actorName: actorLabel(staff), action: "group.message", targetType: "customers", targetId: audience,
    reason: `${AUDIENCES[audience].label}${skip ? " (offers on)" : ""}, ${sent} customers: ${prepared.vars.title}: ${prepared.vars.body}`.slice(0, 500),
  });
  revalidatePath("/suntech/customers/message");
  return { sent, mode, at: Date.now() };
}

/** Cancels a scheduled message before it goes out. Group messages need the broadcast permission, one customer's the reply one. */
export async function cancelScheduledAction(formData: FormData) {
  const staff = await requireStaff();
  const id = String(formData.get("id") ?? "");
  const item = (await listScheduled((s) => s.id === id))[0];
  if (!item || !can(staff, item.target.kind === "group" ? "messages.broadcast" : "messages.reply")) return;
  const done = await cancelScheduled(id, actorLabel(staff));
  if (done) await audit({ actorId: staff.id, actorName: actorLabel(staff), action: "scheduled.cancel", targetType: item.target.kind === "group" ? "customers" : "customer", targetId: item.target.kind === "group" ? item.target.audience : item.target.userId, reason: `Was for ${item.sendAt}: ${item.title ? `${item.title}: ` : ""}${item.body}`.slice(0, 500) });
  revalidatePath("/suntech", "layout");
}
