"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useStore } from "@/components/Providers";
import ProductCard from "@/components/ProductCard";
import type { Product } from "@/lib/types";
import { useT } from "@/components/I18n";
import { catName } from "@/lib/categories";

export interface Pick { category: { slug: string; label: string }; product: Product }

export default function WishlistView({ picks }: { picks: Pick[] }) {
  const { wishlist } = useStore();
  const t = useT();
  const [products, setProducts] = useState<Product[]>([]);
  const [loaded, setLoaded] = useState(false);
  const key = wishlist.join(",");

  useEffect(() => {
    if (!key) { setProducts([]); setLoaded(true); return; }
    fetch(`/api/products?ids=${key}`).then((r) => r.json()).then((d) => { setProducts(d.products); setLoaded(true); });
  }, [key]);

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold text-navy">{t("myWishlist")}</h1>
      {!loaded ? null : products.length === 0 ? (
        <>
          <div className="rounded-card bg-white p-10 text-center text-sm text-gray-500 shadow-card">{t("wishEmpty")} <Link href="/" className="font-semibold text-brand-dark">{t("browseProducts")}</Link></div>
          {picks.length > 0 && (
            <section className="mt-8">
              <h2 className="text-lg font-bold text-navy">{t("wishRecoTitle")}</h2>
              <p className="mb-4 mt-0.5 text-sm text-gray-500">{t("wishRecoSub")}</p>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5">
                {picks.map(({ category, product }) => (
                  <div key={category.slug} className="flex min-w-0 flex-col gap-1.5">
                    <Link href={`/category/${category.slug}`} className="group flex items-center justify-between gap-2 px-1 text-[12px] font-semibold text-gray-600 hover:text-ink">
                      <span className="truncate">{catName(category.slug, category.label, t)}</span>
                      <span className="shrink-0 text-brand-dark group-hover:text-ink">{t("seeAll")}</span>
                    </Link>
                    <ProductCard product={product} showStock={product.flash} />
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5">{products.map((p) => <ProductCard key={p.id} product={p} showStock={p.flash} />)}</div>
      )}
    </div>
  );
}
