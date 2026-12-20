"use server";
import { requireStaff, actorLabel } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";
import { findUserByEmail } from "@/lib/auth";
import { preparePicks, sendPicksTo, sendPicksToAll, MAX_PICKS, type PicksError } from "@/lib/picks";

/** After sending: who got it, or what to fix (the form keeps what was typed). */
export type PicksState = { sent: number; mode: "test" | "all"; at: number } | { err: string } | null;

const ERRORS: Record<PicksError, string> = {
  no_products: "Tick at least one product.",
  too_many: `Pick at most ${MAX_PICKS} products.`,
  missing_products: "One of the products no longer exists. Reload the page and pick again.",
  no_title: "Write a title.",
};

/** Sends the picked products to the staff member's own customer account (a test) or to every customer. */
export async function sendPicksAction(_prev: PicksState, formData: FormData): Promise<PicksState> {
  const staff = await requireStaff("messages.broadcast");
  const mode = formData.get("mode") === "all" ? "all" : "test";
  const prepared = await preparePicks({
    productIds: formData.getAll("pid").map(String),
    title: String(formData.get("title") ?? ""),
    body: String(formData.get("body") ?? ""),
  });
  if ("error" in prepared) return { err: ERRORS[prepared.error] };

  if (mode === "test") {
    const me = await findUserByEmail(staff.email);
    if (!me) return { err: `There is no customer account with your email (${staff.email}). Create one on the website or in the app with that email to receive tests.` };
    const sent = await sendPicksTo(me.id, prepared.vars);
    return { sent, mode, at: Date.now() };
  }

  if (formData.get("confirm") !== "yes") return { err: "Tick “Yes, send it to every customer” first." };
  const sent = await sendPicksToAll(prepared.vars);
  await audit({ actorId: staff.id, actorName: actorLabel(staff), action: "picks.send", targetType: "customers", targetId: "all", reason: `${prepared.vars.title}: ${prepared.vars.names.replace(/\n/g, " · ")} (${sent} customers)`.slice(0, 500) });
  return { sent, mode, at: Date.now() };
}
