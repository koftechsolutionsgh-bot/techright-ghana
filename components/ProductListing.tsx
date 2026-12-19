import type { Product } from "@/lib/types";
import { discountPct } from "@/lib/format";
import { dailyRank, todayKey } from "@/lib/collections";
import { SortSelect } from "./FilterPanel";
import Link from "next/link";
import ProductCard from "./ProductCard";
import { T } from "./I18n";

export type RawParams = { [k: string]: string | string[] | undefined };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

const PAGE = 24;

/**
 * Applies the URL filters/sort to a product list and renders the grid (the filter sidebar is not shown).
 * `daily` adds "Today's picks" (a fresh order each day) to the sort menu.
 */
export default function ProductListing({ products, params, emptyText, daily }: { products: Product[]; params: RawParams; emptyText?: React.ReactNode; daily?: boolean }) {
  const selected = one(params.brand).split(",").filter(Boolean);
  const min = one(params.min), max = one(params.max), rating = one(params.rating);
  const sort = one(params.sort) || "popular";
  const day = todayKey();
  const rank = (p: Product) => dailyRank(p.id, day);

  const list = products
    .filter((p) => (!selected.length || selected.includes(p.brand)) && (!min || p.price >= +min) && (!max || p.price <= +max) && (!rating || p.rating >= +rating))
    .sort((a, b) => {
      switch (sort) {
        case "price-asc": return a.price - b.price;
        case "price-desc": return b.price - a.price;
        case "rating": return b.rating - a.rating;
        case "discount": return discountPct(b.price, b.oldPrice) - discountPct(a.price, a.oldPrice);
        case "daily": return rank(a) - rank(b);
        default: return b.reviews - a.reviews;
      }
    });

  // Big lists show 24 at a time (pages stay light and fast); "Show more" re-opens the page with 24 more.
  const shown = Math.min(Math.max(PAGE, Math.floor(+one(params.show)) || PAGE), 480);
  const more = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (k !== "show" && typeof v === "string") more.set(k, v);
  more.set("show", String(shown + PAGE));

  return (
    <div>
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-card bg-white px-4 py-2.5 shadow-card">
          <span className="text-sm text-gray-600"><T k="nProducts" vars={{ n: list.length }} /></span>
          <SortSelect value={sort} daily={daily} />
        </div>
        {list.length === 0 ? (
          <div className="rounded-card bg-white p-10 text-center text-sm text-gray-500 shadow-card">{emptyText ?? <T k="noFilterMatch" />}</div>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {list.slice(0, shown).map((p) => <ProductCard key={p.id} product={p} showStock={p.flash} />)}
          </div>
        )}
        {list.length > shown && (
          <div className="mt-5 text-center">
            <Link href={`?${more}`} scroll={false} className="inline-block rounded-full bg-ink px-6 py-2.5 text-sm font-bold text-white shadow-card transition hover:bg-brand hover:text-ink"><T k="showMore" vars={{ n: list.length - shown }} /></Link>
          </div>
        )}
      </div>
    </div>
  );
}
