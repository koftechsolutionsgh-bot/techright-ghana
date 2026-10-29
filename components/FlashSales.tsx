"use client";
import Link from "next/link";
import { useT } from "./I18n";
import type { Product } from "@/lib/types";
import { Bolt } from "./Icons";
import Countdown from "./Countdown";
import ProductCard from "./ProductCard";

export default function FlashSales({ products }: { products: Product[] }) {
  const t = useT();
  return (
    <section className="rounded-[28px] bg-ink p-3 md:p-6">
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 px-1 text-white">
        <span className="grid h-9 w-9 animate-pulse place-items-center rounded-full bg-sale"><Bolt className="h-5 w-5 text-white" /></span>
        <h2 className="text-xl font-bold tracking-tight md:text-2xl">{t("flashSales")}</h2>
        <Countdown />
        <Link href="/category/deals" className="ml-auto text-sm font-semibold text-brand hover:underline">{t("seeAll")}</Link>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {products.slice(0, 6).map((p) => <ProductCard key={p.id} product={p} showStock />)}
      </div>
    </section>
  );
}
