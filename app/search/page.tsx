import { searchProducts } from "@/lib/db";
import ProductListing, { RawParams } from "@/components/ProductListing";
import { T } from "@/components/I18n";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Search", robots: { index: false, follow: true } };

export default async function SearchPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q) ?? "";
  const cat = (Array.isArray(sp.cat) ? sp.cat[0] : sp.cat) ?? "";
  let products = await searchProducts(q);
  if (cat) products = products.filter((p) => p.category === cat);
  return (
    <div>
      <h1 className="mb-4 text-xl font-bold text-navy">{q ? <T k="resultsFor" vars={{ q }} /> : <T k="search" />}</h1>
      <ProductListing products={products} params={sp} emptyText={q ? <T k="noProductsFor" vars={{ q }} /> : <T k="typeSomething" />} />
    </div>
  );
}
