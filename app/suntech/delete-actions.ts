"use server";
import { redirect } from "next/navigation";
import { deleteManyProducts, deleteProduct, purgeCategories } from "@/lib/admin/catalogueOps";
import type { OpResult } from "@/lib/admin/orderOps";
import { requireStaff } from "@/lib/admin/session";

/* Deleting products and categories. The rules, confirmations and audit entries are in lib/admin/catalogueOps.ts, shared with the staff app. */
const str = (v: FormDataEntryValue | null) => String(v ?? "").trim();
const back = (page: string, r: OpResult) => redirect(`${page}?${r.ok ? "ok" : "err"}=${encodeURIComponent(r.msg)}`);

export async function deleteProductAction(formData: FormData) {
  const staff = await requireStaff("inventory.delete");
  const id = str(formData.get("id"));
  const r = await deleteProduct(staff, id, formData.get("confirm") === "on");
  back(r.ok ? "/suntech/inventory" : `/suntech/inventory/${id}`, r);
}

export async function bulkProductsAction(formData: FormData) {
  const staff = await requireStaff("inventory.bulkdelete");
  back("/suntech/inventory", await deleteManyProducts(staff, str(formData.get("scope")), str(formData.get("phrase"))));
}

export async function purgeCategoriesAction(formData: FormData) {
  const staff = await requireStaff("inventory.bulkdelete");
  back("/suntech/categories", await purgeCategories(staff, str(formData.get("mode")), str(formData.get("phrase"))));
}
