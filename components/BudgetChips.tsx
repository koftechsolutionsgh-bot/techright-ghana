import Link from "next/link";
import { T } from "./I18n";
import { formatGHS } from "@/lib/format";
import { budgetBands, type Band } from "@/lib/collections";
import type { RawParams } from "./ProductListing";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Translation key and values for a price band's label: "Under X", "X – Y" or "Over Y". */
export const bandLabel = (b: Band): { k: string; vars: Record<string, string> } =>
  b.lo === undefined ? { k: "budgetUnder", vars: { v: formatGHS(b.hi!) } }
  : b.hi === undefined ? { k: "budgetOver", vars: { v: formatGHS(b.lo) } }
  : { k: "budgetRange", vars: { a: formatGHS(b.lo), b: formatGHS(b.hi) } };

/** "Shop by budget" buttons above a product list: three budgets worked out from the listed products' own prices. */
export default function BudgetChips({ path, prices, params }: { path: string; prices: number[]; params: RawParams }) {
  const bands = budgetBands(prices, 3);
  if (!bands.length) return null;
  const min = one(params.min), max = one(params.max);
  const href = (b: Band) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (typeof v === "string" && !["min", "max", "show"].includes(k)) q.set(k, v);
    if (b.lo !== undefined) q.set("min", String(b.lo));
    if (b.hi !== undefined) q.set("max", String(b.hi));
    return q.size ? `${path}?${q}` : path;
  };
  const chips = [{ band: {} as Band, k: "budgetAll", vars: {} as Record<string, string> }, ...bands.map((band) => ({ band, ...bandLabel(band) }))];

  return (
    <div className="no-scrollbar -mx-4 mb-4 flex items-center gap-2 overflow-x-auto px-4 pb-1">
      <span className="shrink-0 text-[13px] font-semibold text-ink">💰 <T k="budgetChipsTitle" /></span>
      {chips.map(({ band, k, vars }) => {
        const on = min === String(band.lo ?? "") && max === String(band.hi ?? "");
        return (
          <Link key={k + (band.lo ?? "") + (band.hi ?? "")} href={href(band)} scroll={false} aria-current={on ? "true" : undefined}
            className={`shrink-0 rounded-full px-4 py-2 text-[13px] font-semibold shadow-card ring-1 ring-black/5 transition duration-300 hover:-translate-y-0.5 hover:shadow-lg ${on ? "bg-brand text-ink" : "bg-white text-ink hover:bg-brand-light"}`}>
            <T k={k} vars={vars} />
          </Link>
        );
      })}
    </div>
  );
}
