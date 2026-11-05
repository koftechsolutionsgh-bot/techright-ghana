"use client";
import Link from "next/link";
import { useT } from "./I18n";
import { formatGHS } from "@/lib/format";
import type { Band } from "@/lib/collections";

/** Home-page "Shop laptops by budget": budgets worked out from the laptops in stock, each opening those laptops. */
export default function BudgetStrip({ bands }: { bands: (Band & { count: number })[] }) {
  const t = useT();
  if (!bands.length) return null;
  const label = (b: Band) =>
    b.lo === undefined ? t("budgetUnder", { v: formatGHS(b.hi!) })
    : b.hi === undefined ? t("budgetOver", { v: formatGHS(b.lo) })
    : t("budgetRange", { a: formatGHS(b.lo), b: formatGHS(b.hi) });
  const href = (b: Band) => `/category/laptops?${new URLSearchParams({ ...(b.lo !== undefined && { min: String(b.lo) }), ...(b.hi !== undefined && { max: String(b.hi) }) })}`;
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold tracking-tight text-ink md:text-2xl">{t("budgetTitle")}</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {bands.map((b, i) => (
          <Link key={href(b)} href={href(b)} className={`group flex h-24 flex-col justify-between rounded-card p-4 transition hover:-translate-y-0.5 hover:shadow-xl ${i % 2 === 0 ? "bg-ink text-white" : "bg-brand text-ink"}`}>
            <span className="text-[11px] font-semibold uppercase tracking-widest opacity-60">{t("budgetCount", { n: b.count })}</span>
            <span className="flex items-center justify-between gap-2 text-[15px] font-bold leading-tight">
              {label(b)}
              <span className="shrink-0 transition group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1">→</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
