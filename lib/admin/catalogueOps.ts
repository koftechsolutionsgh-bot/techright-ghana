import "server-only";
import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { getCatalogue, listOrders } from "../db";
import { createCategory, deleteAllCategories, deleteCategory, listCategories, moveCategory, renameCategory, setCategoryDept, setCategoryVisible } from "../categoryStore";
import { deptOf, getDepartment } from "../departments";
import { createProduct, deleteProducts, fillMissingPrices, productSlug, setProductDetails, setProductImages } from "../inventory";
import PRICE_LIST from "../priceLists/2026-11-01.json";
import { LOW_STOCK_DEFAULT, type ArtKind, type Product } from "../types";
import { MAX_BYTES, MAX_PER_PRODUCT, MAX_PER_UPLOAD, deleteUpload, saveProductImage, sniff } from "../uploads";
import { audit } from "./audit";
import type { OpResult } from "./orderOps";
import { actorLabel, type StaffMember } from "./session";
import { checkPrices, wholeNumber } from "./stockOps";

/**
 * Adding, describing, picturing and deleting products, and the category list, with every rule and audit entry in one
 * place. Used by the admin website (inventory-, image-, delete- and category-actions.ts) and the staff app
 * (/api/staff/stock and /api/staff/categories). Callers check the permission first. Price and stock: stockOps.ts.
 */
const refresh = () => { revalidatePath("/suntech", "layout"); revalidatePath("/", "layout"); };
const no = (msg: string): OpResult => ({ ok: false, msg });
const yes = (msg: string): OpResult => { refresh(); return { ok: true, msg }; };
const by = (staff: StaffMember) => ({ actorId: staff.id, actorName: actorLabel(staff) });
const s = (n: number) => (n === 1 ? "" : "s");

type Errors = { errors: Record<string, string> };
export type SpecRows = [string, string][];
const MAX_SPECS = 40, MAX_LABEL = 60, MAX_VALUE = 300, MAX_DESCRIPTION = 2000;

/** The description and specification rows, checked into `errors`; blank rows are ignored. */
function readDetails(description: string, rows: SpecRows, errors: Record<string, string>) {
  const specs: Record<string, string> = {};
  const problems: string[] = [];
  rows.forEach(([rawK, rawV], i) => {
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

export async function saveDetails(staff: StaffMember, id: string, description: string, rows: SpecRows): Promise<Errors | { changed: boolean }> {
  const errors: Record<string, string> = {};
  const details = readDetails(description, rows, errors);
  const { source } = await getCatalogue();
  if (source === "wc") errors.form = "Products are managed in WooCommerce. Edit them there.";
  if (Object.keys(errors).length) return { errors };
  const r = await setProductDetails(id, source, details);
  if (!r) return { errors: { form: "This product no longer exists. It may have been deleted." } };
  const changed = JSON.stringify(r.before) !== JSON.stringify(r.after);
  if (changed) { await audit({ ...by(staff), action: "product.specs", targetType: "product", targetId: id, before: r.before, after: r.after }); refresh(); }
  return { changed };
}

export type NewProduct = Record<"name" | "brand" | "category" | "price" | "oldPrice" | "stock" | "threshold" | "description", string>;

export async function addProduct(staff: StaffMember, values: NewProduct, rows: SpecRows): Promise<Errors | { id: string; name: string }> {
  const errors: Record<string, string> = {};
  const { name, brand, category } = values;
  if (name.length < 3 || name.length > 200) errors.name = "Give the product a name (3 to 200 characters).";
  if (brand.length > 60) errors.brand = "Keep the brand to 60 characters.";
  const { price, oldPrice } = checkPrices(values, errors);
  const stock = wholeNumber(values, "stock", errors);
  const threshold = wholeNumber(values, "threshold", errors, LOW_STOCK_DEFAULT);
  if (!(await listCategories()).some((c) => c.slug === category)) errors.category = "Choose a category from the list.";
  const details = readDetails(values.description, rows, errors);
  const { products, source } = await getCatalogue();
  if (source === "wc") errors.form = "Products are managed in WooCommerce. Add them there.";
  if (!errors.name && products.some((p) => p.name.toLowerCase() === name.toLowerCase())) errors.name = "A product with this exact name already exists. Edit that one instead, or change the name.";
  if (Object.keys(errors).length) return { errors };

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
  await audit({ ...by(staff), action: "product.create", targetType: "product", targetId: product.id, after: { name, brand, category, price, oldPrice, stock, lowStockThreshold: threshold } });
  refresh();
  return { id: product.id, name };
}

/** Specification names in use, most common first, so staff reuse "Memory" rather than inventing "RAM size". */
export function specNames(products: Product[]) {
  const n = new Map<string, number>();
  for (const p of products) for (const k of Object.keys(p.specs ?? {})) n.set(k, (n.get(k) ?? 0) + 1);
  return [...new Set([...[...n].sort((a, b) => b[1] - a[1]).map(([k]) => k), "Processor", "Memory", "Storage", "Display", "Graphics", "Operating system", "Battery", "Ports", "Weight", "Colour", "Warranty"])];
}

/** How many products without a price have one on the latest price list. */
export function pricesToFill(products: Product[]) {
  const list = PRICE_LIST.prices as Record<string, number>;
  return { title: PRICE_LIST.title, note: PRICE_LIST.note.split(".")[0], count: products.filter((p) => !(p.price > 0) && list[p.id] > 0).length };
}

/** Prices from the latest price list, only where a product has none yet. */
export async function fillPrices(staff: StaffMember): Promise<OpResult> {
  const { source } = await getCatalogue();
  if (source === "wc") return no("Products are managed in WooCommerce. Edit them there.");
  const filled = await fillMissingPrices(source, PRICE_LIST.prices as Record<string, number>);
  if (filled.length) await audit({ ...by(staff), action: "product.prices_from_list", targetType: "product", reason: PRICE_LIST.title, after: { filled: filled.length, prices: filled.map((f) => `${f.name}: ${f.price}`) } });
  return yes(filled.length ? `Filled in ${filled.length} price${s(filled.length)} from the ${PRICE_LIST.title}. Prices you had already set were left alone.` : "Nothing to fill in: every product on the list already has a price.");
}

// ---- Pictures ----

async function forPictures(id: string) {
  const { products, source } = await getCatalogue();
  if (source === "wc") return "Pictures are managed in WooCommerce for this shop. Edit them there.";
  const p = products.find((x) => x.id === id);
  return p ? { p, source, images: p.images ?? [] } : "Product not found";
}

export async function addPictures(staff: StaffMember, id: string, files: { name: string; bytes: Buffer }[]): Promise<OpResult> {
  const f = await forPictures(id);
  if (typeof f === "string") return no(f);
  const { p, source, images } = f;
  if (files.length === 0) return no("Choose at least one picture first");
  if (files.length > MAX_PER_UPLOAD) return no(`Upload up to ${MAX_PER_UPLOAD} pictures at a time`);
  if (images.length + files.length > MAX_PER_PRODUCT) return no(`A product can have up to ${MAX_PER_PRODUCT} pictures. Remove one first.`);
  for (const x of files) {
    if (x.bytes.length > MAX_BYTES) return no(`“${x.name}” is over 3 MB. Resize it and try again.`);
    if (!sniff(x.bytes)) return no(`“${x.name}” isn't a JPG, PNG or WebP picture.`);
  }
  const added: string[] = [];
  for (const x of files) added.push(await saveProductImage(id, x.bytes));
  await setProductImages(id, source, [...images, ...added]);
  await audit({ ...by(staff), action: "product.images", targetType: "product", targetId: id, before: { count: images.length }, after: { count: images.length + added.length, added: added.length } });
  return yes(`${added.length} picture${s(added.length)} added to ${p.name}`);
}

export async function changePicture(staff: StaffMember, id: string, url: string, op: string): Promise<OpResult> {
  const f = await forPictures(id);
  if (typeof f === "string") return no(f);
  const { source, images } = f;
  if (!images.includes(url)) return no("That picture is no longer on this product");
  if (op !== "main" && op !== "remove") return no("Unknown action");
  const rest = images.filter((u) => u !== url), next = op === "main" ? [url, ...rest] : rest;
  await setProductImages(id, source, next);
  if (op === "remove") await deleteUpload(url); // pictures that ship with the site are never deleted
  await audit({ ...by(staff), action: op === "main" ? "product.images_main" : "product.images_remove", targetType: "product", targetId: id, before: { count: images.length }, after: { count: next.length } });
  return yes(op === "main" ? "Main picture changed" : "Picture removed");
}

// ---- Deleting ----
// Single deletes need a ticked box; bulk deletes are Owner-only and need a typed phrase. Everything removed is copied
// into the audit log, so a mistake can be put back by hand. Orders already placed keep their own copy of the product.

const snap = (p: Product) => ({ id: p.id, slug: p.slug, name: p.name, brand: p.brand, category: p.category, price: p.price, oldPrice: p.oldPrice, stock: p.left, images: p.images ?? [] });

async function removeProducts(list: Product[], source: Parameters<typeof deleteProducts>[1]) {
  for (const p of list) for (const url of p.images ?? []) await deleteUpload(url); // uploaded pictures only; site files are never touched
  return deleteProducts(list.map((p) => p.id), source);
}

/** Orders still under way that include this product, to warn before it is deleted. */
export const openOrdersWith = async (id: string) =>
  (await listOrders()).filter((o) => o.status !== "delivered" && o.status !== "cancelled" && o.lines.some((l) => l.id === id)).length;

export async function deleteProduct(staff: StaffMember, id: string, confirmed: boolean): Promise<OpResult> {
  if (!confirmed) return no("Tick the box to confirm you want to delete this product");
  const { products, source } = await getCatalogue();
  if (source === "wc") return no("Products are managed in WooCommerce. Delete them there.");
  const p = products.find((x) => x.id === id);
  if (!p) return no("Product not found");
  await removeProducts([p], source);
  await audit({ ...by(staff), action: "product.delete", targetType: "product", targetId: id, before: snap(p) });
  return yes(`“${p.name}” deleted`);
}

/** `scope` is "all" or "cat:<category>"; `phrase` is what the person typed to confirm. */
export async function deleteManyProducts(staff: StaffMember, scope: string, phrase: string): Promise<OpResult> {
  const all = scope === "all", slug = scope.startsWith("cat:") ? scope.slice(4) : "";
  if (!all && !slug) return no("Choose what to delete");
  if (phrase !== (all ? "DELETE ALL" : "DELETE")) return no(all ? "Type DELETE ALL (in capitals) to confirm" : "Type DELETE (in capitals) to confirm");
  const { products, source } = await getCatalogue();
  if (source === "wc") return no("Products are managed in WooCommerce. Delete them there.");
  const list = all ? products : products.filter((p) => p.category === slug);
  if (list.length === 0) return no("There are no products to delete there");
  const n = await removeProducts(list, source);
  await audit({ ...by(staff), action: "product.bulk_delete", targetType: "product", targetId: all ? "all" : slug, reason: all ? "Delete every product" : `Delete all products in ${slug}`, before: { count: list.length, products: list.map(snap) }, after: { count: 0 } });
  return yes(all ? `All ${n} products deleted` : `${n} product${s(n)} deleted from that category`);
}

/** `mode` "categories" deletes every category (only when no product is left); "everything" deletes the products too. */
export async function purgeCategories(staff: StaffMember, mode: string, phrase: string): Promise<OpResult> {
  if (mode !== "categories" && mode !== "everything") return no("Choose what to delete");
  if (phrase !== "DELETE ALL") return no("Type DELETE ALL (in capitals) to confirm");
  const { products, source } = await getCatalogue();
  const cats = await listCategories(), everything = mode === "everything";
  if (everything) {
    if (source === "wc") return no("Products are managed in WooCommerce. Delete them there first.");
    await removeProducts(products, source);
  } else if (products.length > 0) {
    return no(`${products.length} product${products.length === 1 ? " is" : "s are"} still filed under categories. Delete or move them first, or choose "all products and all categories".`);
  }
  await deleteAllCategories();
  await audit({ ...by(staff), action: everything ? "catalogue.delete_everything" : "category.delete_all", targetType: "category", targetId: "all", reason: everything ? "Delete every product and category" : "Delete every category", before: { categories: cats.map((c) => ({ slug: c.slug, label: c.label, visible: c.visible })), products: everything ? products.map(snap) : undefined }, after: { categories: 0, products: everything ? 0 : products.length } });
  return yes(everything ? "Every product and every category was deleted" : "Every category was deleted");
}

// ---- Categories ----

export async function addCategory(staff: StaffMember, label: string, visible: boolean, dept: string): Promise<OpResult> {
  const c = await createCategory(label, visible, dept || undefined);
  if (c === "invalid") return no("Give the category a name of at least 2 letters or numbers");
  await audit({ ...by(staff), action: "category.create", targetType: "category", targetId: c.slug, after: { label: c.label, visible: c.visible, department: deptOf(c) } });
  return yes(`“${c.label}” created in ${getDepartment(deptOf(c))!.label}. Open a product in Stock to file it under this category.`);
}

/** `op`: rename (with `label`), show, hide, dept (with `dept`, empty for automatic), up, down or delete. */
export async function changeCategory(staff: StaffMember, slug: string, op: string, v: { label?: string; dept?: string }): Promise<OpResult> {
  const c = (await listCategories()).find((x) => x.slug === slug);
  if (!c) return no("Category not found");
  const who = { ...by(staff), targetType: "category", targetId: slug };
  if (op === "rename") {
    const was = c.label, r = await renameCategory(slug, v.label ?? "");
    if (!r) return no("Enter a name of at least 2 characters");
    await audit({ ...who, action: "category.rename", before: { label: was }, after: { label: r.label } });
    return yes(`Renamed to “${r.label}”`);
  }
  if (op === "show" || op === "hide") {
    const visible = op === "show", was = c.visible;
    await setCategoryVisible(slug, visible);
    await audit({ ...who, action: "category.visibility", before: { visible: was }, after: { visible } });
    return yes(visible ? `“${c.label}” now shows in the shop menus` : `“${c.label}” is hidden from the shop menus (its page still works)`);
  }
  if (op === "dept") {
    const want = v.dept || null;
    if (want && !getDepartment(want)) return no("Choose a department from the list");
    const before = { chosen: c.dept ?? null, department: deptOf(c) };
    try {
      await setCategoryDept(slug, want);
    } catch (e) {
      console.error("Saving category department failed:", e);
      return no("Couldn't save the department. If the shop uses Supabase, run supabase/schema.sql again to add the categories.dept column.");
    }
    const now = deptOf({ ...c, dept: want });
    await audit({ ...who, action: "category.department", before, after: { chosen: want, department: now } });
    return yes(`“${c.label}” is now in ${getDepartment(now)!.label}${want ? "" : " (automatic)"}`);
  }
  if (op === "up" || op === "down") {
    await moveCategory(slug, op);
    await audit({ ...who, action: "category.move", after: { direction: op } });
    return yes(`Moved “${c.label}” ${op}`);
  }
  if (op === "delete") {
    const n = (await getCatalogue()).products.filter((p) => p.category === slug).length;
    if (n > 0) return no(`“${c.label}” still has ${n} product${s(n)}. Move them to another category first.`);
    await deleteCategory(slug);
    await audit({ ...who, action: "category.delete", before: { label: c.label } });
    return yes(`“${c.label}” deleted`);
  }
  return no("Unknown action");
}
