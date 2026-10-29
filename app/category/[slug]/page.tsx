import { notFound } from "next/navigation";
import Link from "next/link";
import { getProductsByCategory } from "@/lib/db";
import { findCategory } from "@/lib/categoryStore";
import CatName from "@/components/CatName";
import ProductListing, { RawParams } from "@/components/ProductListing";
import CategorySidebar from "@/components/CategorySidebar";
import { T } from "@/components/I18n";

export default async function CategoryPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<RawParams> }) {
  const { slug } = await params;
  const cat = await findCategory(slug);
  if (!cat) notFound();
  const products = await getProductsByCategory(slug);
  return (
    <div>
      <nav className="mb-3 text-xs text-gray-500"><Link href="/" className="hover:underline"><T k="home" /></Link> / <span className="text-gray-800"><CatName slug={cat.slug} label={cat.label} /></span></nav>
      <h1 className="mb-4 text-2xl font-bold text-ink"><CatName slug={cat.slug} label={cat.label} /></h1>
      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <CategorySidebar active={slug} className="hidden lg:block lg:self-start" />
        <ProductListing products={products} params={await searchParams} />
      </div>
    </div>
  );
}
