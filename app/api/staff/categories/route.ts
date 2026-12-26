import { StaffError, staffRoute, str } from "@/lib/admin/appSession";
import { addCategory, changeCategory, purgeCategories } from "@/lib/admin/catalogueOps";
import { can } from "@/lib/admin/perms";
import { listCategories } from "@/lib/categoryStore";
import { getCatalogue } from "@/lib/db";
import { DEPARTMENTS, getDepartment, groupByDept, guessDept } from "@/lib/departments";

export const GET = staffRoute("categories.manage", async ({ staff }) => {
  const [cats, { products, source }] = await Promise.all([listCategories(), getCatalogue()]);
  return {
    total: cats.length, products: products.length, managedElsewhere: source === "wc", canPurge: can(staff, "inventory.bulkdelete") && cats.length + products.length > 0,
    departments: DEPARTMENTS.map(({ slug, label }) => ({ slug, label })),
    groups: groupByDept(cats).map(({ dept, cats }) => ({
      label: dept.label,
      categories: cats.map((c) => ({
        slug: c.slug, label: c.label, visible: c.visible, products: products.filter((p) => p.category === c.slug).length,
        dept: c.dept && getDepartment(c.dept) ? c.dept : "", automatic: getDepartment(guessDept(c.slug, c.label))!.label,
      })),
    })),
  };
});

/** {op: "create", label, dept, visible} | {op: "purge", mode, phrase} | {op: rename|show|hide|dept|up|down|delete, slug, label?, dept?} */
export const POST = staffRoute("categories.manage", async ({ staff, body }) => {
  const op = str(body.op);
  if (op === "purge" && !can(staff, "inventory.bulkdelete")) throw new StaffError(403, "no_access", "Your role doesn't have access to this.");
  const r = op === "create" ? await addCategory(staff, str(body.label), body.visible !== false, str(body.dept))
    : op === "purge" ? await purgeCategories(staff, str(body.mode), str(body.phrase))
    : await changeCategory(staff, str(body.slug), op, { label: str(body.label), dept: str(body.dept) });
  if (!r.ok) throw new StaffError(409, "refused", r.msg);
  return { message: r.msg };
});
