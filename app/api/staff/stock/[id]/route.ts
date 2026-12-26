import { StaffError, staffRoute } from "@/lib/admin/appSession";
import { STOCK_REASONS, can } from "@/lib/admin/perms";
import { saveProduct } from "@/lib/admin/stockOps";
import { getCatalogue } from "@/lib/db";
import { LOW_STOCK_DEFAULT } from "@/lib/types";

export const GET = staffRoute("inventory.view", async ({ staff, params }) => {
  const { products, source } = await getCatalogue(), p = products.find((x) => x.id === params.id);
  if (!p) throw new StaffError(404, "not_found", "Product not found.");
  return { id: p.id, name: p.name, brand: p.brand, price: p.price, oldPrice: p.oldPrice, left: p.left, threshold: p.lowStockThreshold ?? LOW_STOCK_DEFAULT, image: p.images?.[0], reasons: STOCK_REASONS, canEdit: can(staff, "inventory.edit") && source !== "wc" };
});

const FIELDS = ["price", "oldPrice", "stock", "threshold", "reason"] as const;

/** Any of price, oldPrice, stock (with a reason) and threshold, as text; what isn't sent stays as it is. */
export const POST = staffRoute("inventory.edit", async ({ staff, params, body }) => {
  const patch = Object.fromEntries(FIELDS.filter((k) => typeof body[k] === "string").map((k) => [k, (body[k] as string).trim()]));
  const r = await saveProduct(staff, params.id, patch);
  if ("errors" in r) throw new StaffError(409, "refused", Object.values(r.errors).join(" "));
  return { message: r.changed ? "Saved" : "Nothing changed" };
});
