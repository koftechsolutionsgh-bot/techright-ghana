import Link from "next/link";
import { getCatalogue } from "@/lib/db";
import { listCategories } from "@/lib/categoryStore";
import { requireStaff } from "@/lib/admin/session";
import { PageHeader, one } from "@/components/admin/ui";
import NewProductForm from "./NewProductForm";

export const dynamic = "force-dynamic";

export default async function NewProductPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff("inventory.edit");
  const sp = await searchParams;
  const [{ products, source }, cats] = await Promise.all([getCatalogue(), listCategories()]);
  const brands = [...new Set(products.map((p) => p.brand).filter(Boolean))].sort();
  // Specification names already in use, most common first, so new products describe themselves the same way.
  const nameCount = new Map<string, number>();
  for (const p of products) for (const k of Object.keys(p.specs ?? {})) nameCount.set(k, (nameCount.get(k) ?? 0) + 1);
  const specNames = [...new Set([...[...nameCount].sort((a, b) => b[1] - a[1]).map(([k]) => k), "Processor", "Memory", "Storage", "Display", "Graphics", "Operating system", "Warranty"])];
  const cat = one(sp.cat);

  return (
    <div className="space-y-4">
      <Link href="/suntech/inventory" className="text-sm font-semibold text-gray-500 hover:text-ink">← Stock</Link>
      <PageHeader title="Add product" sub="It goes live in the shop as soon as you add it." />
      {source === "wc"
        ? <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">Products are managed in WooCommerce right now. Add them there.</p>
        : <NewProductForm categories={cats.map(({ slug, label, visible }) => ({ slug, label, visible }))} brands={brands} specNames={specNames} initialCategory={cats.some((c) => c.slug === cat) ? cat : undefined} />}
    </div>
  );
}
