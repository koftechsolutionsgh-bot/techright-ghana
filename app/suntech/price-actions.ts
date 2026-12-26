"use server";
import { revalidatePath } from "next/cache";
import { requireStaff, actorLabel } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";
import { jsonAiEnabled } from "@/lib/ai/provider";
import { allowHit } from "@/lib/rateLimit";
import { askForAdvice, raisePrices, undoLastRise, type RiseResult } from "@/lib/priceAdvice";

export type PriceState = { ok: string; at: number } | { err: string } | null;
const refresh = () => { revalidatePath("/suntech", "layout"); revalidatePath("/", "layout"); };
const products = (n: number) => `${n} product${n === 1 ? "" : "s"}`;

/** Asks the AI which categories should go up. Changes no prices. */
export async function askPricesAction(_prev: PriceState, formData: FormData): Promise<PriceState> {
  const staff = await requireStaff("inventory.edit");
  if (!jsonAiEnabled()) return { err: "The AI isn't set up on this server (GEMINI_API_KEY is missing). You can still pick categories yourself." };
  if (!allowHit("prices:ai", 30, 86_400_000)) return { err: "The AI has been asked 30 times today, which is the daily limit. Try again tomorrow." };
  try {
    const a = await askForAdvice(actorLabel(staff), String(formData.get("note") ?? "").trim().slice(0, 500));
    revalidatePath("/suntech/prices");
    const up = Object.values(a.items).filter((i) => i.up).length;
    return { ok: up ? `The AI suggests raising ${up} ${up === 1 ? "category" : "categories"}. No price has changed yet.` : "The AI doesn't suggest raising any category right now.", at: Date.now() };
  } catch (e) {
    console.error("AI prices:", e);
    return { err: "The AI didn't give a usable answer. Try again in a minute. You can still pick categories yourself." };
  }
}

/** Every change is recorded with the old and new price of each product. */
async function finish(r: RiseResult, staff: Awaited<ReturnType<typeof requireStaff>>, undo: boolean): Promise<PriceState> {
  if ("error" in r) return { err: r.error };
  const { run, missed } = r, n = run.changes.length;
  if (n) await audit({
    actorId: staff.id, actorName: actorLabel(staff), action: undo ? "product.prices_undo" : "product.prices_up", targetType: "product", reason: run.label,
    after: { changed: n, prices: run.changes.map((c) => (undo ? `${c.name}: ${c.to} → ${c.from}` : `${c.name}: ${c.from} → ${c.to}`)) },
  });
  refresh();
  const left = missed ? ` ${products(missed)} not changed (edited meanwhile, deleted, or not saved).` : "";
  if (!n) return { err: `No price was changed.${left}` };
  return { ok: `${undo ? "Undone" : "Prices raised"}: ${products(n)} (${run.label}).${left}`, at: Date.now() };
}

export async function raisePricesAction(_prev: PriceState, formData: FormData): Promise<PriceState> {
  const staff = await requireStaff("inventory.edit");
  if (formData.get("confirm") !== "yes") return { err: "Tick “Yes, change these prices in the shop” first." };
  const picks = formData.getAll("slug").map((s) => { const slug = String(s); return { slug, percent: Number(formData.get(`percent:${slug}`)), stamp: String(formData.get(`stamp:${slug}`) ?? "") }; });
  return finish(await raisePrices(picks, actorLabel(staff)), staff, false);
}

export async function undoPricesAction(_prev: PriceState, formData: FormData): Promise<PriceState> {
  const staff = await requireStaff("inventory.edit");
  return finish(await undoLastRise(String(formData.get("at") ?? "")), staff, true);
}
