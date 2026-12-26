"use server";
import { requireStaff } from "@/lib/admin/session";
import type { OpResult } from "@/lib/admin/orderOps";
import { askPrices, raiseCategories, undoRise } from "@/lib/admin/priceOps";

export type PriceState = { ok: string; at: number } | { err: string } | null;
const state = (r: OpResult): PriceState => (r.ok ? { ok: r.msg, at: Date.now() } : { err: r.msg });

export async function askPricesAction(_prev: PriceState, formData: FormData): Promise<PriceState> {
  const staff = await requireStaff("inventory.edit");
  return state(await askPrices(staff, String(formData.get("note") ?? "")));
}

export async function raisePricesAction(_prev: PriceState, formData: FormData): Promise<PriceState> {
  const staff = await requireStaff("inventory.edit");
  const picks = formData.getAll("slug").map((s) => { const slug = String(s); return { slug, percent: Number(formData.get(`percent:${slug}`)), stamp: String(formData.get(`stamp:${slug}`) ?? "") }; });
  return state(await raiseCategories(staff, picks, formData.get("confirm") === "yes"));
}

export async function undoPricesAction(_prev: PriceState, formData: FormData): Promise<PriceState> {
  const staff = await requireStaff("inventory.edit");
  return state(await undoRise(staff, String(formData.get("at") ?? "")));
}
