"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStaff, actorLabel } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";
import { findUserById } from "@/lib/auth";
import { sendSupport } from "@/lib/inbox";

/** A staff member answers a customer in their account inbox (this also closes the "needs the team" flag). */
export async function replyToCustomerAction(formData: FormData) {
  const staff = await requireStaff("messages.reply");
  const userId = String(formData.get("userId") ?? ""), text = String(formData.get("text") ?? "").trim();
  const back = (kind: "ok" | "err", msg: string) => redirect(`/admin/messages?${kind}=${encodeURIComponent(msg)}`);
  if (text.length < 2) back("err", "Write a reply first");
  const customer = await findUserById(userId);
  if (!customer) back("err", "Customer not found");
  await sendSupport(userId, text, "in", { by: "staff" });
  await audit({ actorId: staff.id, actorName: actorLabel(staff), action: "support.reply", targetType: "customer", targetId: userId, reason: text.slice(0, 200) });
  revalidatePath("/admin", "layout");
  back("ok", `Reply sent to ${customer!.name}`);
}
