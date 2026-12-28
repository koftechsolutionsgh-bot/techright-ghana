import type { MetadataRoute } from "next";
import { getAllProducts } from "@/lib/db";
import { listCategories } from "@/lib/categoryStore";
import { COLLECTIONS } from "@/lib/collections";
import { groupByDept } from "@/lib/departments";
import { latest, pageDates } from "@/lib/lastModified";
import { PAGE_UPDATED } from "@/lib/pageDates";
import { adSlot } from "@/lib/ads";
import { SITE_URL } from "@/lib/siteUrl";

// Built on each request (it only reads the catalogue), so new products and categories are listed without a redeploy.
export const dynamic = "force-dynamic";

const day = (d: string) => `${d}T00:00:00.000Z`;

/**
 * Every public page search engines and agents should know about, each with the date it last changed: a product page
 * when that product last changed, a category or department page when anything in it changed, the home page when anything
 * in the shop did, and the fixed pages on the date in lib/pageDates.ts.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories] = await Promise.all([getAllProducts(), listCategories()]);
  const dates = await pageDates(products);
  const url = (p: string) => `${SITE_URL}${p}`;
  const inCategory = (slug: string) => latest([dates.category(slug), ...products.filter((p) => p.category === slug).map(dates.product)]);
  const collections = Object.keys(COLLECTIONS).filter((s) => !categories.some((c) => c.slug === s));
  const shop = latest([...products.map(dates.product), ...categories.map((c) => dates.category(c.slug))]);
  return [
    { url: url("/"), lastModified: shop, changeFrequency: "daily", priority: 1 },
    ...groupByDept(categories).map(({ dept, cats }) => ({
      url: url(`/department/${dept.slug}`), lastModified: latest(cats.map((c) => inCategory(c.slug))), changeFrequency: "daily" as const, priority: 0.8,
    })),
    ...categories.map((c) => ({ url: url(`/category/${c.slug}`), lastModified: inCategory(c.slug), changeFrequency: "daily" as const, priority: 0.8 })),
    // Collections are filled by rules over the whole catalogue, so any product change can change them.
    ...collections.map((s) => ({ url: url(`/category/${s}`), lastModified: shop, changeFrequency: "daily" as const, priority: 0.8 })),
    ...products.map((p) => ({ url: url(`/product/${p.slug}`), lastModified: dates.product(p), changeFrequency: "weekly" as const, priority: 0.7 })),
    ...([["/about", PAGE_UPDATED.about], ["/contact", PAGE_UPDATED.contact], ["/terms", PAGE_UPDATED.terms], ["/refund-policy", PAGE_UPDATED.refund], ["/privacy", adSlot() ? PAGE_UPDATED.privacyAds : PAGE_UPDATED.privacy], ["/data-deletion", PAGE_UPDATED.dataDeletion]] as const)
      .map(([p, d]) => ({ url: url(p), lastModified: day(d), changeFrequency: "monthly" as const, priority: 0.3 })),
  ];
}
