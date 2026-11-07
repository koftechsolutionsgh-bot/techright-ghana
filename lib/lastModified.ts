import "server-only";
import type { Product } from "./types";
import { listAudit } from "./admin/audit";
import { listMoves } from "./inventory";
import { catalogueImportDate } from "./catalogueSeed";

/**
 * When each product and category page last really changed, for the sitemap's lastmod. Built only from records the shop
 * already keeps, never guessed: the date the catalogue was imported, every staff edit in the audit log (price, stock,
 * details, pictures, category changes) and every stock movement (orders, restocks). A product nobody has touched since
 * the import keeps the import date.
 */
export interface PageDates {
  product: (p: Product) => string | undefined;
  category: (slug: string) => string | undefined;
}

const later = (a: string | undefined, b: string | undefined) => (!a ? b : !b ? a : a > b ? a : b);
const iso = (d: string) => new Date(d).toISOString();

export async function pageDates(products: Product[]): Promise<PageDates> {
  const [imported, productLog, categoryLog, moves] = await Promise.all([
    catalogueImportDate(),
    listAudit({ targetType: "product", limit: 10_000 }),
    listAudit({ targetType: "category", limit: 10_000 }),
    listMoves(undefined, 10_000),
  ]);
  const base = imported ? iso(`${imported}T00:00:00Z`) : undefined;
  const byProduct = new Map<string, string>();
  const bump = (id: string | undefined, at: string) => { if (id) byProduct.set(id, later(byProduct.get(id), iso(at))!); };

  const idByName = new Map(products.map((p) => [p.name.trim(), p.id]));
  for (const e of productLog) {
    if (e.targetId) { bump(e.targetId, e.createdAt); continue; }
    // Bulk price fills record the products by name: "HP Laptop 15 ...: 5400".
    const prices = (e.after as { prices?: unknown } | undefined)?.prices;
    if (Array.isArray(prices)) for (const line of prices) {
      const s = String(line), cut = s.lastIndexOf(": ");
      bump(idByName.get((cut > 0 ? s.slice(0, cut) : s).trim()), e.createdAt);
    }
  }
  for (const m of moves) bump(m.productId, m.createdAt);

  const byCategory = new Map<string, string>();
  for (const e of categoryLog) if (e.targetId) byCategory.set(e.targetId, later(byCategory.get(e.targetId), iso(e.createdAt))!);

  return {
    product: (p) => later(base, byProduct.get(p.id)),
    category: (slug) => byCategory.get(slug),
  };
}

/** The most recent of several dates (undefined when there are none). */
export const latest = (dates: (string | undefined)[]) => dates.reduce<string | undefined>((a, b) => later(a, b), undefined);
