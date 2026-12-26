import { StaffError, staffRoute, str } from "@/lib/admin/appSession";
import { pageOf, readSpecs } from "@/lib/admin/appViews";
import { addProduct, deleteManyProducts, fillPrices, pricesToFill, type NewProduct } from "@/lib/admin/catalogueOps";
import { can, type Perm } from "@/lib/admin/perms";
import { listCategories } from "@/lib/categoryStore";
import { getCatalogue } from "@/lib/db";
import { LOW_STOCK_DEFAULT } from "@/lib/types";

/** ?q= name or brand, ?view=all|in|low, ?cat=, ?page=. Low items come first, as on the website. */
export const GET = staffRoute("inventory.view", async ({ staff, query }) => {
  const [{ products, source }, cats] = await Promise.all([getCatalogue(), listCategories()]);
  const q = (query.get("q") ?? "").trim().toLowerCase(), cat = query.get("cat") ?? "", view = query.get("view");
  const low = (p: (typeof products)[number]) => p.left <= (p.lowStockThreshold ?? LOW_STOCK_DEFAULT);
  const label = (slug: string) => cats.find((c) => c.slug === slug)?.label ?? slug;
  const found = products.filter((p) => (!cat || p.category === cat) && (!q || `${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(q)));
  const page = pageOf(found.filter((p) => (view !== "low" || low(p)) && (view !== "in" || p.left > 0)).sort((a, b) => Number(low(b)) - Number(low(a)) || a.left - b.left), query.get("page"));
  const ours = source !== "wc", canEdit = ours && can(staff, "inventory.edit"), prices = pricesToFill(products);
  return {
    ...page, all: found.length, in: found.filter((p) => p.left > 0).length, low: found.filter(low).length, products: products.length, managedElsewhere: !ours,
    canEdit, canBulkDelete: ours && can(staff, "inventory.bulkdelete"), canCategories: can(staff, "categories.manage"),
    fill: canEdit && prices.count > 0 ? prices : undefined,
    categories: cats.map((c) => ({ slug: c.slug, label: c.label, count: products.filter((p) => p.category === c.slug).length })).filter((c) => c.count > 0),
    rows: page.rows.map((p) => ({ id: p.id, name: p.name, brand: p.brand, category: label(p.category), price: p.price, left: p.left, low: low(p), flash: p.flash, image: p.images?.[0] })),
  };
});

const NEEDS: Record<string, Perm> = { create: "inventory.edit", fill_prices: "inventory.edit", bulk_delete: "inventory.bulkdelete" };

/** {action: "create", name, brand, category, price, oldPrice, stock, threshold, description, specs} | {action: "fill_prices"} | {action: "bulk_delete", scope, phrase} */
export const POST = staffRoute("inventory.view", async ({ staff, body }) => {
  const action = str(body.action), perm = Object.hasOwn(NEEDS, action) ? NEEDS[action] : null;
  if (!perm) throw new StaffError(400, "invalid", "Unknown action.");
  if (!can(staff, perm)) throw new StaffError(403, "no_access", "Your role doesn't have access to this.");
  if (action === "create") {
    const t = (k: string, max = 300) => str(body[k], max);
    const values: NewProduct = { name: t("name"), brand: t("brand"), category: t("category"), price: t("price"), oldPrice: t("oldPrice"), stock: t("stock"), threshold: t("threshold"), description: t("description", 5000) };
    const r = await addProduct(staff, values, readSpecs(body.specs));
    if ("errors" in r) throw new StaffError(409, "refused", Object.values(r.errors).join(" "));
    return { id: r.id, message: `${r.name} added. Now add its pictures.` };
  }
  const r = action === "fill_prices" ? await fillPrices(staff) : await deleteManyProducts(staff, str(body.scope), str(body.phrase));
  if (!r.ok) throw new StaffError(409, "refused", r.msg);
  return { message: r.msg };
});
