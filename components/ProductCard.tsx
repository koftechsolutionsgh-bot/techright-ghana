import Link from "next/link";
import type { Product } from "@/lib/types";
import { discountPct, formatGHS } from "@/lib/format";
import ProductVisual from "./ProductVisual";
import Stars from "./Stars";
import WishlistButton from "./WishlistButton";
import AddToCartButton from "./AddToCartButton";
import { T } from "./I18n";
import BrandLogo from "./BrandLogo";

export default function ProductCard({ product: p, showStock = false }: { product: Product; showStock?: boolean }) {
  const off = p.oldPrice > p.price ? discountPct(p.price, p.oldPrice) : 0;
  const pct = p.stockTotal ? Math.min(100, Math.round((p.left / p.stockTotal) * 100)) : 0;
  return (
    <div className="group relative flex flex-col rounded-card bg-white p-3 shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-xl">
      {off > 0 && (
        <span className="absolute right-4 top-4 z-10 rounded-full bg-ink px-2 py-0.5 text-[11px] font-bold text-brand">-{off}%</span>
      )}
      <WishlistButton id={p.id} className="absolute left-4 top-4 z-10 h-8 w-8" />
      <div className="relative mb-3 overflow-hidden rounded-2xl" style={{ backgroundColor: `${p.color}22` }}>
        <Link href={`/product/${p.slug}`} tabIndex={-1} aria-hidden className="grid aspect-[4/3] place-items-center">
          <ProductVisual image={p.images?.[0]} art={p.art} color={p.color} alt={p.name} className="h-full w-full transition duration-500 group-hover:scale-105" />
        </Link>
        {/* Desktop: slides up over the photo on hover/focus. */}
        <AddToCartButton product={p} labelKey="quickAdd" className="absolute inset-x-3 bottom-3 hidden translate-y-[140%] shadow-lg transition duration-300 focus-visible:translate-y-0 group-hover:translate-y-0 group-focus-within:translate-y-0 md:block" />
      </div>
      <Link href={`/product/${p.slug}`} className="flex flex-1 flex-col">
        {p.brand && <div className="mb-1 flex h-6 items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-gray-400"><BrandLogo brand={p.brand} round pad="p-1" size="h-6 w-6" textClass="" /></div>}
        <h3 className="line-clamp-2 min-h-[2.5rem] text-[13px] font-medium leading-5 text-gray-900">{p.name}</h3>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-base font-bold text-ink">{p.price > 0 ? formatGHS(p.price) : <T k="askPrice" />}</span>
          {off > 0 && <span className="text-xs text-gray-400 line-through">{formatGHS(p.oldPrice)}</span>}
        </div>
        <Stars rating={p.rating} reviews={p.reviews} className="mt-1" />
        {showStock && p.stockTotal > 0 && (
          <div className="mt-2">
            <div className="h-1.5 overflow-hidden rounded-full bg-ink/10">
              <div className="bar-stripes h-full animate-shimmer rounded-full bg-brand" style={{ width: `${pct}%` }} />
            </div>
            <div className="mt-1 text-[11px] text-gray-500"><T k="itemsLeft" vars={{ n: p.left }} /></div>
          </div>
        )}
      </Link>
      <AddToCartButton product={p} className="mt-3 w-full md:hidden" />
    </div>
  );
}
