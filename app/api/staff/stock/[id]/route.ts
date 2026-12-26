import { StaffError, staffRoute } from "@/lib/admin/appSession";
import { deleteProduct, openOrdersWith, specNames } from "@/lib/admin/catalogueOps";
import { STOCK_REASONS, can } from "@/lib/admin/perms";
import { saveProduct } from "@/lib/admin/stockOps";
import { listCategories } from "@/lib/categoryStore";
import { getCatalogue } from "@/lib/db";
import { listMoves } from "@/lib/inventory";
import { SPIN_TAG } from "@/lib/spin";
import { LOW_STOCK_DEFAULT } from "@/lib/types";
import { MAX_PER_PRODUCT, MAX_PER_UPLOAD } from "@/lib/uploads";

export const GET = staffRoute("inventory.view", async ({ staff, params }) => {
  const { products, source } = await getCatalogue(), p = products.find((x) => x.id === params.id);
  if (!p) throw new StaffError(404, "not_found", "Product not found.");
  const ours = source !== "wc", canDelete = ours && can(staff, "inventory.delete");
  const [cats, moves, openOrders] = await Promise.all([listCategories(), listMoves(p.id, 30), canDelete ? openOrdersWith(p.id) : 0]);
  return {
    id: p.id, slug: p.slug, name: p.name, brand: p.brand, price: p.price, oldPrice: p.oldPrice, left: p.left, threshold: p.lowStockThreshold ?? LOW_STOCK_DEFAULT,
    category: p.category, categoryLabel: cats.find((c) => c.slug === p.category)?.label ?? p.category, categories: cats.map(({ slug, label, visible }) => ({ slug, label, visible })),
    spinDeal: p.tags.includes(SPIN_TAG), description: p.description, specs: Object.entries(p.specs ?? {}), specNames: specNames(products),
    image: p.images?.[0], images: p.images ?? [], maxImages: MAX_PER_PRODUCT, maxAtOnce: MAX_PER_UPLOAD, reasons: STOCK_REASONS,
    history: moves.map((m) => ({ id: m.id, at: m.createdAt, reason: m.reason.replaceAll("_", " "), ref: m.ref, by: m.actor, delta: m.delta, now: m.qtyAfter })),
    managedElsewhere: !ours, canEdit: ours && can(staff, "inventory.edit"), canDelete, openOrders,
  };
});

const FIELDS = ["price", "oldPrice", "stock", "threshold", "reason", "category", "spinDeal"] as const;

/** Any of price, oldPrice, stock (with a reason), threshold, category and spinDeal ("on" or ""), as text; what isn't sent stays as it is. */
export const POST = staffRoute("inventory.edit", async ({ staff, params, body }) => {
  const patch = Object.fromEntries(FIELDS.filter((k) => typeof body[k] === "string").map((k) => [k, (body[k] as string).trim()]));
  const r = await saveProduct(staff, params.id, patch);
  if ("errors" in r) throw new StaffError(409, "refused", Object.values(r.errors).join(" "));
  return { message: r.changed ? "Saved" : "Nothing changed" };
});

/** {confirm: true} */
export const DELETE = staffRoute("inventory.delete", async ({ staff, params, body }) => {
  const r = await deleteProduct(staff, params.id, body.confirm === true);
  if (!r.ok) throw new StaffError(409, "refused", r.msg);
  return { message: r.msg };
});
