"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getCatalogue } from "@/lib/db";
import { listCategories } from "@/lib/categoryStore";
import { editProduct, setProductDetails } from "@/lib/inventory";
import { STOCK_REASONS } from "@/lib/admin/perms";
import { requireStaff, actorLabel } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";

const back = (id: string, kind: "ok" | "err", msg: string) => redirect(`/admin/inventory/${id}?${kind}=${encodeURIComponent(msg)}`);
const num = (v: FormDataEntryValue | null) => { const s = String(v ?? "").trim(); return s === "" ? NaN : Number(s); };

export async function editProductAction(formData: FormData) {
  const staff = await requireStaff("inventory.edit");
  const id = String(formData.get("id") ?? "");
  const price = num(formData.get("price")), oldPrice = num(formData.get("oldPrice")), threshold = num(formData.get("threshold")), stock = num(formData.get("stock"));
  const reason = String(formData.get("reason") ?? ""), category = String(formData.get("category") ?? "");
  if (!(price > 0) || !(oldPrice >= price)) back(id, "err", "Price must be above 0, and the old price can't be lower than the price");
  if (!Number.isInteger(threshold) || threshold < 0) back(id, "err", "Low-stock level must be a whole number, 0 or more");
  if (!Number.isInteger(stock) || stock < 0) back(id, "err", "Stock must be a whole number, 0 or more");
  const { products, source } = await getCatalogue();
  if (source === "wc") back(id, "err", "Products are managed in WooCommerce. Edit them there.");
  const current = products.find((p) => p.id === id);
  if (!current) back(id, "err", "Product not found");
  // Only check the category when it is being changed, so a product filed under a since-deleted category can still be edited.
  if (category && category !== current!.category && !(await listCategories()).some((c) => c.slug === category)) back(id, "err", "Choose a category from the list");
  if (stock !== current!.left && !(STOCK_REASONS as readonly string[]).includes(reason)) back(id, "err", "Choose a reason for the stock change");
  const r = await editProduct(id, source, { price, oldPrice, lowStockThreshold: threshold, stockSet: stock, stockReason: reason, category: category || undefined }, staff.email);
  if (!r) back(id, "err", "Product not found");
  const changed = JSON.stringify(r!.before) !== JSON.stringify(r!.after);
  if (changed) await audit({ actorId: staff.id, actorName: actorLabel(staff), action: r!.before.price !== r!.after.price ? "product.price" : r!.before.category !== r!.after.category ? "product.category" : "product.edit", targetType: "product", targetId: id, reason: stock !== current!.left ? reason : undefined, before: r!.before, after: r!.after });
  revalidatePath("/admin", "layout");
  revalidatePath("/", "layout");
  back(id, "ok", changed ? "Saved" : "Nothing changed");
}

const MAX_SPECS = 40, MAX_LABEL = 60, MAX_VALUE = 300, MAX_DESCRIPTION = 2000;

export async function editSpecsAction(formData: FormData) {
  const staff = await requireStaff("inventory.edit");
  const id = String(formData.get("id") ?? "");
  const back = (id: string, kind: "ok" | "err", msg: string) => redirect(`/admin/inventory/${id}?${kind}=${encodeURIComponent(msg)}#specs`);
  const description = String(formData.get("description") ?? "").trim();
  const keys = formData.getAll("specKey").map((v) => String(v).trim()), vals = formData.getAll("specVal").map((v) => String(v).trim());
  const specs: Record<string, string> = {};
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i], v = vals[i] ?? "";
    if (!k && !v) continue; // blank rows are just ignored
    if (!k || !v) back(id, "err", `Row ${i + 1} needs both a name and a value`);
    if (k.length > MAX_LABEL || v.length > MAX_VALUE) back(id, "err", `Row ${i + 1} is too long (name up to ${MAX_LABEL} characters, value up to ${MAX_VALUE})`);
    if (Object.keys(specs).some((x) => x.toLowerCase() === k.toLowerCase())) back(id, "err", `“${k}” is listed twice`);
    specs[k] = v;
  }
  if (Object.keys(specs).length > MAX_SPECS) back(id, "err", `Up to ${MAX_SPECS} specification rows per product`);
  if (description.length > MAX_DESCRIPTION) back(id, "err", `The description can be up to ${MAX_DESCRIPTION} characters`);
  const { source } = await getCatalogue();
  if (source === "wc") back(id, "err", "Products are managed in WooCommerce. Edit them there.");
  const r = await setProductDetails(id, source, { description, specs });
  if (!r) back(id, "err", "Product not found");
  const changed = JSON.stringify(r!.before) !== JSON.stringify(r!.after);
  if (changed) await audit({ actorId: staff.id, actorName: actorLabel(staff), action: "product.specs", targetType: "product", targetId: id, before: r!.before, after: r!.after });
  revalidatePath("/admin", "layout");
  revalidatePath("/", "layout");
  back(id, "ok", changed ? "Specification saved" : "Nothing changed");
}
