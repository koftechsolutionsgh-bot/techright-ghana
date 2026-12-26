import "server-only";
import { revalidatePath } from "next/cache";
import { jsonAiEnabled } from "../ai/provider";
import { askForAdvice, raisePrices, undoLastRise, type RisePick, type RiseResult } from "../priceAdvice";
import { allowHit } from "../rateLimit";
import { audit } from "./audit";
import type { OpResult } from "./orderOps";
import { actorLabel, type StaffMember } from "./session";

/**
 * Asking the AI about prices, raising them and undoing that, with the daily limit and the audit entries in one place.
 * Used by the admin website (price-actions.ts) and the staff app (/api/staff/prices). Callers check "inventory.edit" first.
 */
const refresh = () => { revalidatePath("/suntech", "layout"); revalidatePath("/", "layout"); };
const products = (n: number) => `${n} product${n === 1 ? "" : "s"}`;

/** Asks the AI which categories should go up. Changes no prices. */
export async function askPrices(staff: StaffMember, note: string): Promise<OpResult> {
  if (!jsonAiEnabled()) return { ok: false, msg: "The AI isn't set up on this server (GEMINI_API_KEY is missing). You can still pick categories yourself." };
  if (!allowHit("prices:ai", 30, 86_400_000)) return { ok: false, msg: "The AI has been asked 30 times today, which is the daily limit. Try again tomorrow." };
  try {
    const a = await askForAdvice(actorLabel(staff), note.trim().slice(0, 500));
    revalidatePath("/suntech/prices");
    const up = Object.values(a.items).filter((i) => i.up).length;
    return { ok: true, msg: up ? `The AI suggests raising ${up} ${up === 1 ? "category" : "categories"}. No price has changed yet.` : "The AI doesn't suggest raising any category right now." };
  } catch (e) {
    console.error("AI prices:", e);
    return { ok: false, msg: "The AI didn't give a usable answer. Try again in a minute. You can still pick categories yourself." };
  }
}

/** Every change is recorded with the old and new price of each product. */
async function finish(r: RiseResult, staff: StaffMember, undo: boolean): Promise<OpResult> {
  if ("error" in r) return { ok: false, msg: r.error };
  const { run, missed } = r, n = run.changes.length;
  if (n) await audit({
    actorId: staff.id, actorName: actorLabel(staff), action: undo ? "product.prices_undo" : "product.prices_up", targetType: "product", reason: run.label,
    after: { changed: n, prices: run.changes.map((c) => (undo ? `${c.name}: ${c.to} → ${c.from}` : `${c.name}: ${c.from} → ${c.to}`)) },
  });
  refresh();
  const left = missed ? ` ${products(missed)} not changed (edited meanwhile, deleted, or not saved).` : "";
  if (!n) return { ok: false, msg: `No price was changed.${left}` };
  return { ok: true, msg: `${undo ? "Undone" : "Prices raised"}: ${products(n)} (${run.label}).${left}` };
}

export async function raiseCategories(staff: StaffMember, picks: RisePick[], confirmed: boolean): Promise<OpResult> {
  if (!confirmed) return { ok: false, msg: "Tick “Yes, change these prices in the shop” first." };
  return finish(await raisePrices(picks, actorLabel(staff)), staff, false);
}

/** `at` names the rise to undo, so a newer one is never undone by mistake. */
export const undoRise = async (staff: StaffMember, at: string) => finish(await undoLastRise(at), staff, true);
