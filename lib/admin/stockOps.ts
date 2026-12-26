import "server-only";
import { revalidatePath } from "next/cache";
import { getCatalogue } from "../db";
import { listCategories } from "../categoryStore";
import { editProduct } from "../inventory";
import { LOW_STOCK_DEFAULT } from "../types";
import { audit } from "./audit";
import { STOCK_REASONS } from "./perms";
import { actorLabel, type StaffMember } from "./session";

export const num = (v: unknown) => { const s = String(v ?? "").trim(); return s === "" ? NaN : Number(s); };

/** Checks the price fields shared by the add and edit forms. A blank old price means "same as the price". */
export function checkPrices(values: Record<string, string>, errors: Record<string, string>) {
  const price = num(values.price), oldPrice = values.oldPrice === "" ? price : num(values.oldPrice);
  if (!(price >= 0) || !Number.isFinite(price)) errors.price = "Enter a price. 0 shows “Ask for price”.";
  else if (!(oldPrice >= price) || !Number.isFinite(oldPrice)) errors.oldPrice = "The old price can't be lower than the price. Leave it empty if there's no discount.";
  return { price, oldPrice };
}
export function wholeNumber(values: Record<string, string>, key: string, errors: Record<string, string>, fallback?: number) {
  const n = values[key] === "" && fallback !== undefined ? fallback : num(values[key]);
  if (!Number.isInteger(n) || n < 0) errors[key] = "Enter a whole number, 0 or more.";
  return n;
}

/**
 * Saves a product's price, stock and settings, with the checks and audit entry. Used by the admin website and the staff
 * app. A value left out of `patch` stays as it is, so the app can change a price without touching a stock count that a
 * new order has just lowered.
 */
export async function saveProduct(staff: StaffMember, id: string, patch: Partial<Record<"price" | "oldPrice" | "stock" | "threshold" | "reason" | "category" | "spinDeal", string>>): Promise<{ errors: Record<string, string> } | { changed: boolean }> {
  const errors: Record<string, string> = {};
  const { products, source } = await getCatalogue();
  const current = products.find((p) => p.id === id);
  if (source === "wc") return { errors: { form: "Products are managed in WooCommerce. Edit them there." } };
  if (!current) return { errors: { form: "This product no longer exists. It may have been deleted." } };
  const values: Record<string, string> = { price: String(current.price), oldPrice: String(current.oldPrice), stock: String(current.left), threshold: String(current.lowStockThreshold ?? LOW_STOCK_DEFAULT), reason: "", category: "", ...patch };
  const { price, oldPrice } = checkPrices(values, errors);
  const stock = wholeNumber(values, "stock", errors);
  const threshold = wholeNumber(values, "threshold", errors, LOW_STOCK_DEFAULT);
  // Only check the category when it is being changed, so a product filed under a since-deleted category can still be edited.
  if (values.category && values.category !== current.category && !(await listCategories()).some((c) => c.slug === values.category)) errors.category = "Choose a category from the list.";
  if (!errors.stock && stock !== current.left && !(STOCK_REASONS as readonly string[]).includes(values.reason)) errors.reason = `You changed the stock from ${current.left} to ${stock}. Choose why.`;
  if (Object.keys(errors).length) return { errors };

  const r = await editProduct(id, source, {
    price, oldPrice, lowStockThreshold: threshold, stockSet: patch.stock === undefined ? undefined : stock, stockReason: values.reason,
    category: values.category || undefined, spinDeal: patch.spinDeal === undefined ? undefined : patch.spinDeal === "on",
  }, staff.email);
  if (!r) return { errors: { form: "This product no longer exists. It may have been deleted." } };
  const changed = JSON.stringify(r.before) !== JSON.stringify(r.after);
  if (changed) {
    await audit({ actorId: staff.id, actorName: actorLabel(staff), action: r.before.price !== r.after.price ? "product.price" : r.before.category !== r.after.category ? "product.category" : r.before.spinDeal !== r.after.spinDeal ? "product.spin_deal" : "product.edit", targetType: "product", targetId: id, reason: stock !== current.left ? values.reason : undefined, before: r.before, after: r.after });
    revalidatePath("/suntech", "layout"); revalidatePath("/", "layout");
  }
  return { changed };
}
