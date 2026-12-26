"use server";
import { redirect } from "next/navigation";
import { addProduct, fillPrices, saveDetails, type NewProduct, type SpecRows } from "@/lib/admin/catalogueOps";
import { requireStaff } from "@/lib/admin/session";
import { saveProduct } from "@/lib/admin/stockOps";

/* The product forms. The rules and audit entries are in lib/admin/stockOps.ts and catalogueOps.ts, shared with the staff app. */
const done = (id: string, msg: string, hash = "") => redirect(`/suntech/inventory/${id}?ok=${encodeURIComponent(msg)}${hash}`);

/**
 * What a product form gets back when something needs fixing: a message per field (`form` for the form as a whole)
 * and everything that was typed, so the form shows it again instead of the saved values. Success redirects instead.
 */
export type FormState = { errors: Record<string, string>; values: Record<string, string>; specRows?: [string, string][] } | null;

const typed = <K extends string>(formData: FormData, keys: K[]) => Object.fromEntries(keys.map((k) => [k, String(formData.get(k) ?? "").trim()])) as Record<K, string>;
const specRows = (formData: FormData): SpecRows => { const vals = formData.getAll("specVal"); return formData.getAll("specKey").map((k, i) => [String(k), String(vals[i] ?? "")]); };

export async function editProductAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const staff = await requireStaff("inventory.edit");
  const id = String(formData.get("id") ?? "");
  const values = typed(formData, ["price", "oldPrice", "stock", "threshold", "reason", "category", "spinDeal"]);
  const r = await saveProduct(staff, id, values);
  if ("errors" in r) return { errors: r.errors, values };
  done(id, r.changed ? "Saved" : "Nothing changed");
  return null;
}

export async function editSpecsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const staff = await requireStaff("inventory.edit");
  const id = String(formData.get("id") ?? "");
  const values = typed(formData, ["description"]), rows = specRows(formData);
  const r = await saveDetails(staff, id, values.description, rows);
  if ("errors" in r) return { errors: r.errors, values, specRows: rows };
  done(id, r.changed ? "Specification saved" : "Nothing changed", "#specs");
  return null;
}

/** Adds a product from the "Add product" form; on success it opens the new product's page at the Pictures section. */
export async function createProductAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const staff = await requireStaff("inventory.edit");
  const values: NewProduct = typed(formData, ["name", "brand", "category", "price", "oldPrice", "stock", "threshold", "description"]), rows = specRows(formData);
  const r = await addProduct(staff, values, rows);
  if ("errors" in r) return { errors: r.errors, values, specRows: rows };
  done(r.id, `${r.name} added. Now add its pictures.`, "#pictures");
  return null;
}

/** The Stock page's "Fill in prices" button. */
export async function fillPricesAction() {
  const staff = await requireStaff("inventory.edit");
  redirect(`/suntech/inventory?ok=${encodeURIComponent((await fillPrices(staff)).msg)}`);
}
