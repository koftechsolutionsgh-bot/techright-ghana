"use client";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useT } from "./I18n";

export const SORTS = [
  { value: "popular", key: "sortPopular" },
  { value: "price-asc", key: "sortPriceAsc" },
  { value: "price-desc", key: "sortPriceDesc" },
  { value: "rating", key: "sortRating" },
  { value: "discount", key: "sortDiscount" },
] as const;

function useUpdate() {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  return (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(changes)) (v === null || v === "" ? next.delete(k) : next.set(k, v));
    router.push(`${path}?${next.toString()}`, { scroll: false });
  };
}

/** `daily` puts "Today's picks" first, for lists that open in a new order each day (Today's Deals). */
export function SortSelect({ value, daily }: { value: string; daily?: boolean }) {
  const update = useUpdate();
  const t = useT();
  const sorts = daily || value === "daily" ? [{ value: "daily", key: "sortDaily" } as const, ...SORTS] : SORTS;
  return (
    <label className="flex items-center gap-2 text-sm text-gray-600">
      {t("sortBy")}
      <select value={value} onChange={(e) => update({ sort: e.target.value })} className="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-sm">
        {sorts.map((s) => <option key={s.value} value={s.value}>{t(s.key)}</option>)}
      </select>
    </label>
  );
}

export default function FilterPanel({ brands, selectedBrands, min, max, rating }: { brands: string[]; selectedBrands: string[]; min: string; max: string; rating: string }) {
  const update = useUpdate();
  const t = useT();
  const [lo, setLo] = useState(min);
  const [hi, setHi] = useState(max);

  const toggleBrand = (b: string) => {
    const next = selectedBrands.includes(b) ? selectedBrands.filter((x) => x !== b) : [...selectedBrands, b];
    update({ brand: next.join(",") });
  };
  const hasAny = selectedBrands.length || min || max || rating;
  const hasAnyCount = selectedBrands.length + (min || max ? 1 : 0) + (rating ? 1 : 0);
  const [show, setShow] = useState(false);

  return (
    <div className="rounded-card bg-white p-4 shadow-card lg:self-start" id="filters">
      <button type="button" onClick={() => setShow(!show)} aria-expanded={show} className="flex w-full items-center justify-between text-sm font-bold text-ink lg:hidden">
        {t("filters")} <span className="text-brand-dark">{show ? t("hide") : hasAnyCount ? t("nActive", { n: hasAnyCount }) : t("show")}</span>
      </button>
      <div className={`space-y-5 pt-3 lg:block lg:pt-0 ${show ? "block" : "hidden"}`}>
        <div className="flex items-center justify-between">
          <h2 className="hidden text-sm font-bold text-ink lg:block">{t("filters")}</h2>
          {hasAny ? <button onClick={() => { setLo(""); setHi(""); update({ brand: null, min: null, max: null, rating: null }); }} className="text-xs font-semibold text-brand-dark">{t("clearAll")}</button> : null}
        </div>
        <fieldset>
          <legend className="mb-2 text-[13px] font-semibold text-gray-800">{t("price")}</legend>
          <form onSubmit={(e) => { e.preventDefault(); update({ min: lo, max: hi }); }} className="flex items-center gap-2">
            <input inputMode="numeric" value={lo} onChange={(e) => setLo(e.target.value.replace(/\D/g, ""))} placeholder={t("min")} aria-label={t("min")} className="w-full rounded-lg border border-gray-200 px-2 py-1.5 text-sm" />
            <span>–</span>
            <input inputMode="numeric" value={hi} onChange={(e) => setHi(e.target.value.replace(/\D/g, ""))} placeholder={t("max")} aria-label={t("max")} className="w-full rounded-lg border border-gray-200 px-2 py-1.5 text-sm" />
            <button className="rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-ink">{t("go")}</button>
          </form>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-[13px] font-semibold text-gray-800">{t("brand")}</legend>
          <div className="space-y-1.5">
            {brands.map((b) => (
              <label key={b} className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={selectedBrands.includes(b)} onChange={() => toggleBrand(b)} className="accent-[#FFC107]" /> {b}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-[13px] font-semibold text-gray-800">{t("rating")}</legend>
          <div className="space-y-1.5">
            {["4", "3", "2"].map((r) => (
              <label key={r} className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
                <input type="radio" name="rating" checked={rating === r} onChange={() => update({ rating: r })} className="accent-[#FFC107]" /> {t("andUp", { n: r })}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </div>
  );
}

const CHIPS: { key: string; set: Record<string, string>; on: (p: { min: string; max: string; rating: string }) => boolean }[] = [
  { key: "chipUnder1000", set: { min: "", max: "1000" }, on: (p) => !p.min && p.max === "1000" },
  { key: "chipMid", set: { min: "1000", max: "5000" }, on: (p) => p.min === "1000" && p.max === "5000" },
  { key: "chipOver5000", set: { min: "5000", max: "" }, on: (p) => p.min === "5000" && !p.max },
  { key: "chip4", set: { rating: "4" }, on: (p) => p.rating === "4" },
];

/** One-tap budget/rating chips shown above the product grid. */
export function QuickChips({ min, max, rating }: { min: string; max: string; rating: string }) {
  const update = useUpdate();
  const t = useT();
  return (
    <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
      {CHIPS.map((c) => {
        const active = c.on({ min, max, rating });
        const reset: Record<string, string | null> = c.set.rating !== undefined ? { rating: null } : { min: null, max: null };
        return (
          <button key={c.key} onClick={() => update(active ? reset : c.set)} aria-pressed={active}
            className={`shrink-0 rounded-full px-4 py-1.5 text-[13px] font-medium transition ${active ? "bg-ink text-brand" : "bg-white text-gray-700 hover:bg-ink/5"}`}>
            {t(c.key)}
          </button>
        );
      })}
    </div>
  );
}
