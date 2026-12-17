"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getCatalogue } from "@/lib/db";
import { createCategory, deleteCategory, listCategories, moveCategory, renameCategory, setCategoryDept, setCategoryVisible } from "@/lib/categoryStore";
import { deptOf, getDepartment } from "@/lib/departments";
import { requireStaff, actorLabel } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";

const back = (kind: "ok" | "err", msg: string) => redirect(`/suntech/categories?${kind}=${encodeURIComponent(msg)}`);
const str = (v: FormDataEntryValue | null) => String(v ?? "").trim();
const refresh = () => { revalidatePath("/suntech", "layout"); revalidatePath("/", "layout"); };

export async function createCategoryAction(formData: FormData) {
  const staff = await requireStaff("categories.manage");
  const label = str(formData.get("label")), visible = formData.get("visible") === "on", dept = str(formData.get("dept"));
  const c = await createCategory(label, visible, dept || undefined);
  if (c === "invalid") back("err", "Give the category a name of at least 2 letters or numbers");
  const made = c as Exclude<typeof c, "invalid">;
  await audit({ actorId: staff.id, actorName: actorLabel(staff), action: "category.create", targetType: "category", targetId: made.slug, after: { label: made.label, visible: made.visible, department: deptOf(made) } });
  refresh();
  back("ok", `“${made.label}” created in ${getDepartment(deptOf(made))!.label}. Open a product in Stock to file it under this category.`);
}

export async function categoryOpAction(formData: FormData) {
  const staff = await requireStaff("categories.manage");
  const slug = str(formData.get("slug")), op = str(formData.get("op"));
  const cats = await listCategories();
  const cat = cats.find((c) => c.slug === slug);
  if (!cat) back("err", "Category not found");
  const c = cat!;
  const who = { actorId: staff.id, actorName: actorLabel(staff), targetType: "category", targetId: slug };

  if (op === "rename") {
    const label = str(formData.get("label"));
    const r = await renameCategory(slug, label);
    if (!r) back("err", "Enter a name of at least 2 characters");
    await audit({ ...who, action: "category.rename", before: { label: c.label }, after: { label: r!.label } });
    refresh(); back("ok", `Renamed to “${r!.label}”`);
  }
  if (op === "show" || op === "hide") {
    const visible = op === "show";
    await setCategoryVisible(slug, visible);
    await audit({ ...who, action: "category.visibility", before: { visible: c.visible }, after: { visible } });
    refresh(); back("ok", visible ? `“${c.label}” now shows in the shop menus` : `“${c.label}” is hidden from the shop menus (its page still works)`);
  }
  if (op === "dept") {
    const want = str(formData.get("dept")) || null;
    if (want && !getDepartment(want)) back("err", "Choose a department from the list");
    const before = { chosen: c.dept ?? null, department: deptOf(c) };
    try {
      await setCategoryDept(slug, want);
    } catch (e) {
      console.error("Saving category department failed:", e);
      back("err", "Couldn't save the department. If the shop uses Supabase, run supabase/schema.sql again to add the categories.dept column.");
    }
    const now = deptOf({ ...c, dept: want });
    await audit({ ...who, action: "category.department", before, after: { chosen: want, department: now } });
    refresh(); back("ok", `“${c.label}” is now in ${getDepartment(now)!.label}${want ? "" : " (automatic)"}`);
  }
  if (op === "up" || op === "down") {
    await moveCategory(slug, op);
    await audit({ ...who, action: "category.move", after: { direction: op } });
    refresh(); back("ok", `Moved “${c.label}” ${op}`);
  }
  if (op === "delete") {
    const { products } = await getCatalogue();
    const n = products.filter((p) => p.category === slug).length;
    if (n > 0) back("err", `“${c.label}” still has ${n} product${n === 1 ? "" : "s"}. Move them to another category first.`);
    await deleteCategory(slug);
    await audit({ ...who, action: "category.delete", before: { label: c.label } });
    refresh(); back("ok", `“${c.label}” deleted`);
  }
  back("err", "Unknown action");
}
