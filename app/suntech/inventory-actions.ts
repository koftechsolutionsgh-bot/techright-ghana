"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getCatalogue } from "@/lib/db";
import { listCategories } from "@/lib/categoryStore";
import { randomBytes } from "crypto";
import { createProduct, editProduct, fillMissingPrices, productSlug, setProductDetails } from "@/lib/inventory";
import PRICE_LIST from "@/lib/priceLists/2026-11-01.json";
import { LOW_STOCK_DEFAULT, type ArtKind, type Product } from "@/lib/types";
import { STOCK_REASONS } from "@/lib/admin/perms";
import { requireStaff, actorLabel } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";

const num = (v: FormDataEntryValue | string | null) => { const s = String(v ?? "").trim(); return s === "" ? NaN : Number(s); };
const done = (id: string, msg: string, hash = "") => { revalidatePath("/suntech", "layout"); revalidatePath("/", "layout"); redirect(`/suntech/inventory/${id}?ok=${encodeURIComponent(msg)}${hash}`); };

/**
 * What a product form gets back when something needs fixing: a message per field (`form` for the form as a whole)
 * and everything that was typed, so the form shows it again instead of the saved values. Success redirects instead.
 */
export type FormState = { errors: Record<string, string>; values: Record<string, string>; specRows?: [string, string][] } | null;

const typed = (formData: FormData, keys: string[]) => Object.fromEntries(keys.map((k) => [k, String(formData.get(k) ?? "").trim()]));
const specRows = (formData: FormData): [string, string][] => { const vals = formData.getAll("specVal"); return formData.getAll("specKey").map((k, i) => [String(k), String(vals[i] ?? "")]); };

/** Checks the price fields shared by the add and edit forms. A blank old price means "same as the price". */
function checkPrices(values: Record<string, string>, errors: Record<string, string>) {
  const price = num(values.price), oldPrice = values.oldPrice === "" ? price : num(values.oldPrice);
  if (!(price >= 0)) errors.price = "Enter a price. 0 shows “Ask for price”.";
  else if (!(oldPrice >= price)) errors.oldPrice = "The old price can't be lower than the price. Leave it empty if there's no discount.";
  return { price, oldPrice };
}
function wholeNumber(values: Record<string, string>, key: string, errors: Record<string, string>, fallback?: number) {
  const n = values[key] === "" && fallback !== undefined ? fallback : num(values[key]);
  if (!Number.isInteger(n) || n < 0) errors[key] = "Enter a whole number, 0 or more.";
  return n;
}

export async function editProductAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const staff = await requireStaff("inventory.edit");
  const id = String(formData.get("id") ?? "");
  const values = typed(formData, ["price", "oldPrice", "stock", "threshold", "reason", "category", "spinDeal"]);
  const errors: Record<string, string> = {};
  const { price, oldPrice } = checkPrices(values, errors);
  const stock = wholeNumber(values, "stock", errors);
  const threshold = wholeNumber(values, "threshold", errors, LOW_STOCK_DEFAULT);
  const { products, source } = await getCatalogue();
  const current = products.find((p) => p.id === id);
  if (source === "wc") errors.form = "Products are managed in WooCommerce. Edit them there.";
  else if (!current) errors.form = "This product no longer exists. It may have been deleted.";
  else {
    // Only check the category when it is being changed, so a product filed under a since-deleted category can still be edited.
    if (values.category && values.category !== current.category && !(await listCategories()).some((c) => c.slug === values.category)) errors.category = "Choose a category from the list.";
    if (!errors.stock && stock !== current.left && !(STOCK_REASONS as readonly string[]).includes(values.reason)) errors.reason = `You changed the stock from ${current.left} to ${stock}. Choose why.`;
  }
  if (Object.keys(errors).length) return { errors, values };

  const r = await editProduct(id, source, { price, oldPrice, lowStockThreshold: threshold, stockSet: stock, stockReason: values.reason, category: values.category || undefined, spinDeal: values.spinDeal === "on" }, staff.email);
  if (!r) return { errors: { form: "This product no longer exists. It may have been deleted." }, values };
  const changed = JSON.stringify(r.before) !== JSON.stringify(r.after);
  if (changed) await audit({ actorId: staff.id, actorName: actorLabel(staff), action: r.before.price !== r.after.price ? "product.price" : r.before.category !== r.after.category ? "product.category" : r.before.spinDeal !== r.after.spinDeal ? "product.spin_deal" : "product.edit", targetType: "product", targetId: id, reason: stock !== current!.left ? values.reason : undefined, before: r.before, after: r.after });
  done(id, changed ? "Saved" : "Nothing changed");
  return null;
}

const MAX_SPECS = 40, MAX_LABEL = 60, MAX_VALUE = 300, MAX_DESCRIPTION = 2000;

/** The description and specification rows posted by SpecsEditor, checked into `errors`; blank rows are ignored. */
function readDetails(formData: FormData, errors: Record<string, string>) {
  const description = String(formData.get("description") ?? "").trim();
  const specs: Record<string, string> = {};
  const problems: string[] = [];
  specRows(formData).forEach(([rawK, rawV], i) => {
    const k = rawK.trim(), v = rawV.trim();
    if (!k && !v) return;
    if (!k) problems.push(`Row ${i + 1} has a value but no name.`);
    else if (!v) problems.push(`Row ${i + 1} (“${k}”) has no value.`);
    else if (k.length > MAX_LABEL || v.length > MAX_VALUE) problems.push(`Row ${i + 1} is too long (name up to ${MAX_LABEL} characters, value up to ${MAX_VALUE}).`);
    else if (Object.keys(specs).some((x) => x.toLowerCase() === k.toLowerCase())) problems.push(`“${k}” is listed twice.`);
    else specs[k] = v;
  });
  if (Object.keys(specs).length > MAX_SPECS) problems.push(`Use at most ${MAX_SPECS} rows.`);
  if (problems.length) errors.specs = problems.join(" ");
  if (description.length > MAX_DESCRIPTION) errors.description = `Keep it to ${MAX_DESCRIPTION} characters (now ${description.length}).`;
  return { description, specs };
}

export async function editSpecsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const staff = await requireStaff("inventory.edit");
  const id = String(formData.get("id") ?? "");
  const values = typed(formData, ["description"]);
  const errors: Record<string, string> = {};
  const { description, specs } = readDetails(formData, errors);
  const { source } = await getCatalogue();
  if (source === "wc") errors.form = "Products are managed in WooCommerce. Edit them there.";
  if (Object.keys(errors).length) return { errors, values, specRows: specRows(formData) };

  const r = await setProductDetails(id, source, { description, specs });
  if (!r) return { errors: { form: "This product no longer exists. It may have been deleted." }, values, specRows: specRows(formData) };
  const changed = JSON.stringify(r.before) !== JSON.stringify(r.after);
  if (changed) await audit({ actorId: staff.id, actorName: actorLabel(staff), action: "product.specs", targetType: "product", targetId: id, before: r.before, after: r.after });
  done(id, changed ? "Specification saved" : "Nothing changed", "#specs");
  return null;
}

/** Adds a product from the "Add product" form; on success it opens the new product's page at the Pictures section. */
export async function createProductAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const staff = await requireStaff("inventory.edit");
  const values = typed(formData, ["name", "brand", "category", "price", "oldPrice", "stock", "threshold", "description"]);
  const errors: Record<string, string> = {};
  const { name, brand, category } = values;
  if (name.length < 3 || name.length > 200) errors.name = "Give the product a name (3 to 200 characters).";
  if (brand.length > 60) errors.brand = "Keep the brand to 60 characters.";
  const { price, oldPrice } = checkPrices(values, errors);
  const stock = wholeNumber(values, "stock", errors);
  const threshold = wholeNumber(values, "threshold", errors, LOW_STOCK_DEFAULT);
  if (!(await listCategories()).some((c) => c.slug === category)) errors.category = "Choose a category from the list.";
  const details = readDetails(formData, errors);
  const { products, source } = await getCatalogue();
  if (source === "wc") errors.form = "Products are managed in WooCommerce. Add them there.";
  if (!errors.name && products.some((p) => p.name.toLowerCase() === name.toLowerCase())) errors.name = "A product with this exact name already exists. Edit that one instead, or change the name.";
  if (Object.keys(errors).length) return { errors, values, specRows: specRows(formData) };

  // The drawing shown until a picture is uploaded: whatever most products in this category already use.
  const most = <T,>(xs: T[], fallback: T) => { const n = new Map<T, number>(); xs.forEach((x) => n.set(x, (n.get(x) ?? 0) + 1)); return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? fallback; };
  const inCat = products.filter((p) => p.category === category);
  const product: Product = {
    id: `p_${randomBytes(5).toString("hex")}`, slug: productSlug(name, new Set(products.map((p) => p.slug))), name, brand, category,
    price, oldPrice, rating: 0, reviews: 0, left: stock, stockTotal: Math.max(stock, 1), flash: false, tags: [],
    art: most(inCat.map((p) => p.art), "box" as ArtKind), color: most(inCat.map((p) => p.color), "#9AA5B8"),
    description: details.description, specs: details.specs, images: [], lowStockThreshold: threshold,
  };
  await createProduct(source, product, staff.email);
  await audit({ actorId: staff.id, actorName: actorLabel(staff), action: "product.create", targetType: "product", targetId: product.id, after: { name, brand, category, price, oldPrice, stock, lowStockThreshold: threshold } });
  done(product.id, `${name} added. Now add its pictures.`, "#pictures");
  return null;
}

/** The Stock page's "Fill in prices" button: prices from the latest price list, only where a product has none yet. */
export async function fillPricesAction() {
  const staff = await requireStaff("inventory.edit");
  const { source } = await getCatalogue();
  const filled = await fillMissingPrices(source, PRICE_LIST.prices as Record<string, number>);
  if (filled.length) await audit({ actorId: staff.id, actorName: actorLabel(staff), action: "product.prices_from_list", targetType: "product", reason: PRICE_LIST.title, after: { filled: filled.length, prices: filled.map((f) => `${f.name}: ${f.price}`) } });
  revalidatePath("/suntech", "layout"); revalidatePath("/", "layout");
  redirect(`/suntech/inventory?ok=${encodeURIComponent(filled.length ? `Filled in ${filled.length} prices from the ${PRICE_LIST.title}. Prices you had already set were left alone.` : "Nothing to fill in: every product on the list already has a price.")}`);
}
