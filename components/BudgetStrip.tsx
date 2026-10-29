"use client";
import Link from "next/link";
import { useT } from "./I18n";

const BUDGETS = [
  { label: "GH₵ 3,000", kind: "under", href: "/category/all?max=3000" },
  { label: "GH₵ 3,000 – 6,000", kind: "range", href: "/category/all?min=3000&max=6000" },
  { label: "GH₵ 6,000 – 10,000", kind: "range", href: "/category/all?min=6000&max=10000" },
  { label: "GH₵ 10,000", kind: "over", href: "/category/all?min=10000" },
] as const;

export default function BudgetStrip() {
  const t = useT();
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold tracking-tight text-ink md:text-2xl">{t("budgetTitle")}</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {BUDGETS.map((b, i) => (
          <Link key={b.href} href={b.href} className={`group flex h-24 flex-col justify-between rounded-card p-4 transition hover:-translate-y-0.5 hover:shadow-xl ${i % 2 === 0 ? "bg-ink text-white" : "bg-brand text-ink"}`}>
            <span className="text-[11px] font-semibold uppercase tracking-widest opacity-60">{t("budgetKicker")}</span>
            <span className="flex items-center justify-between text-base font-bold">
              {b.kind === "under" ? t("budgetUnder", { v: b.label }) : b.kind === "over" ? t("budgetOver", { v: b.label }) : b.label}
              <span className="transition group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1">→</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
