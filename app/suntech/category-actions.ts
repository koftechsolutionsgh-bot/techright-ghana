"use server";
import { redirect } from "next/navigation";
import { addCategory, changeCategory } from "@/lib/admin/catalogueOps";
import type { OpResult } from "@/lib/admin/orderOps";
import { requireStaff } from "@/lib/admin/session";

/* The category list. The rules and audit entries are in lib/admin/catalogueOps.ts, shared with the staff app. */
const back = (r: OpResult) => redirect(`/suntech/categories?${r.ok ? "ok" : "err"}=${encodeURIComponent(r.msg)}`);
const str = (v: FormDataEntryValue | null) => String(v ?? "").trim();

export async function createCategoryAction(formData: FormData) {
  const staff = await requireStaff("categories.manage");
  back(await addCategory(staff, str(formData.get("label")), formData.get("visible") === "on", str(formData.get("dept"))));
}

export async function categoryOpAction(formData: FormData) {
  const staff = await requireStaff("categories.manage");
  back(await changeCategory(staff, str(formData.get("slug")), str(formData.get("op")), { label: str(formData.get("label")), dept: str(formData.get("dept")) }));
}
