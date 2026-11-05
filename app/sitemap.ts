import type { MetadataRoute } from "next";
import { getAllProducts } from "@/lib/db";
import { listCategories } from "@/lib/categoryStore";
import { COLLECTIONS } from "@/lib/collections";
import { groupByDept } from "@/lib/departments";
import { SITE_URL } from "@/lib/siteUrl";

// Built on each request (it only reads the catalogue), so new products and categories are listed without a redeploy.
export const dynamic = "force-dynamic";

/** Every public page search engines should know about: home, departments, categories and collections, products, policies. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories] = await Promise.all([getAllProducts(), listCategories()]);
  const url = (p: string) => `${SITE_URL}${p}`;
  const slugs = [...new Set([...Object.keys(COLLECTIONS), ...categories.map((c) => c.slug)])];
  return [
    { url: url("/"), changeFrequency: "daily", priority: 1 },
    ...groupByDept(categories).map(({ dept }) => ({ url: url(`/department/${dept.slug}`), changeFrequency: "daily" as const, priority: 0.8 })),
    ...slugs.map((s) => ({ url: url(`/category/${s}`), changeFrequency: "daily" as const, priority: 0.8 })),
    ...products.map((p) => ({ url: url(`/product/${p.slug}`), changeFrequency: "weekly" as const, priority: 0.7 })),
    ...["/contact", "/terms", "/refund-policy", "/privacy", "/data-deletion"].map((p) => ({ url: url(p), changeFrequency: "monthly" as const, priority: 0.3 })),
  ];
}
