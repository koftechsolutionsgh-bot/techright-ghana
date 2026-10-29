"use client";
import Link from "next/link";
import { useT } from "./I18n";
import type { Product } from "@/lib/types";
import ProductCard from "./ProductCard";

export default function FeaturedProducts({ products }: { products: Product[] }) {
  const t = useT();
  if (!products.length) return null;
  return (
    <section className="rounded-card bg-white p-3 shadow-card md:p-6">
      <div className="mb-4 flex items-center justify-between px-1">
        <h2 className="text-xl font-bold tracking-tight text-ink md:text-2xl">{t("featuredTitle")}</h2>
        <Link href="/category/all" className="text-sm font-semibold text-brand-dark hover:underline">{t("seeAll")}</Link>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {products.map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
    </section>
  );
}
