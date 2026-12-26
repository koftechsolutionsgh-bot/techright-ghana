import { staffRoute } from "@/lib/admin/appSession";
import { specNames } from "@/lib/admin/catalogueOps";
import { listCategories } from "@/lib/categoryStore";
import { getCatalogue } from "@/lib/db";
import { LOW_STOCK_DEFAULT } from "@/lib/types";

/** What the "Add product" form offers. */
export const GET = staffRoute("inventory.edit", async () => {
  const [{ products }, cats] = await Promise.all([getCatalogue(), listCategories()]);
  return {
    categories: cats.map(({ slug, label, visible }) => ({ slug, label, visible })),
    brands: [...new Set(products.map((p) => p.brand).filter(Boolean))].sort(), specNames: specNames(products), threshold: LOW_STOCK_DEFAULT,
  };
});
