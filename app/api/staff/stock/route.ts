import { staffRoute } from "@/lib/admin/appSession";
import { pageOf } from "@/lib/admin/appViews";
import { getCatalogue } from "@/lib/db";
import { LOW_STOCK_DEFAULT } from "@/lib/types";

/** ?q= name or brand, ?view=all|low, ?page=. Low items come first. */
export const GET = staffRoute("inventory.view", async ({ query }) => {
  const { products, source } = await getCatalogue(), q = (query.get("q") ?? "").trim().toLowerCase();
  const low = (p: (typeof products)[number]) => p.left <= (p.lowStockThreshold ?? LOW_STOCK_DEFAULT);
  const found = products.filter((p) => !q || `${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(q));
  const page = pageOf(found.filter((p) => query.get("view") !== "low" || low(p)).sort((a, b) => Number(low(b)) - Number(low(a)) || a.left - b.left), query.get("page"));
  return { ...page, all: found.length, low: found.filter(low).length, managedElsewhere: source === "wc", rows: page.rows.map((p) => ({ id: p.id, name: p.name, brand: p.brand, price: p.price, left: p.left, low: low(p), image: p.images?.[0] })) };
});
