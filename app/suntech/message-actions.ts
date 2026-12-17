"use server";
import { revalidatePath } from "next/cache";
import { requireStaff, actorLabel } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";
import { findUserById } from "@/lib/auth";
import { sendSupport } from "@/lib/inbox";
import { clearTyping } from "@/lib/typing";

/** After a reply: when it went out, or what went wrong with the text still there to fix. */
export type ReplyState = { sent: number } | { err: string; text: string } | null;

/**
 * A staff member answers a customer in their account inbox (this also closes the "needs the team" flag).
 * No redirect: the open conversation is redrawn in this same response, so the page stays where it is.
 */
export async function replyToCustomerAction(_prev: ReplyState, formData: FormData): Promise<ReplyState> {
  const staff = await requireStaff("messages.reply");
  const userId = String(formData.get("userId") ?? ""), text = String(formData.get("text") ?? "").trim();
  if (text.length < 2) return { err: "Write a reply first", text };
  const customer = await findUserById(userId);
  if (!customer) return { err: "Customer not found", text };
  await sendSupport(userId, text, "in", { by: "staff" });
  await clearTyping(userId, "staff");
  await audit({ actorId: staff.id, actorName: actorLabel(staff), action: "support.reply", targetType: "customer", targetId: userId, reason: text.slice(0, 200) });
  revalidatePath("/suntech", "layout");
  return { sent: Date.now() };
}
