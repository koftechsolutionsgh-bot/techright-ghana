"use client";
import { useState } from "react";
import Link from "next/link";
import { useT } from "./I18n";
import { catName } from "@/lib/categories";
import { deptName, groupByDept } from "@/lib/departments";
import { useCategories } from "./CategoriesProvider";
import { Chevron } from "./Icons";
import ProductArt from "./ProductArt";

const tile = "group flex w-[76px] shrink-0 flex-col items-center gap-2 text-center md:w-auto md:min-w-0 md:flex-1";
const circle = "grid aspect-square w-full max-w-[92px] place-items-center rounded-full p-3 ring-2 transition duration-300 group-hover:-translate-y-1 group-hover:scale-105 group-hover:ring-brand";

/** The name with a small arrow glued to its last word (last character in languages without spaces), so it never wraps alone. */
function WithChevron({ text, on }: { text: string; on: boolean }) {
  const cut = text.includes(" ") ? text.lastIndexOf(" ") + 1 : text.length - 1;
  return (
    <>
      {text.slice(0, cut)}
      <span className="whitespace-nowrap">{text.slice(cut)}<Chevron className={`ml-0.5 inline h-3 w-3 align-[-2px] transition ${on ? "rotate-180" : ""}`} /></span>
    </>
  );
}

/**
 * Home-page "shop by department" row. Each tile is a department; tapping it opens a panel with just that department's
 * categories and a link to see everything in it. A department with a single category links straight to it.
 */
export default function CategoryRail() {
  const t = useT();
  const groups = groupByDept(useCategories());
  const [open, setOpen] = useState<string | null>(null);
  const current = groups.find((g) => g.dept.slug === open);
  return (
    <section aria-label={t("categories")}>
      <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 pb-1 md:mx-0 md:gap-3 md:overflow-visible md:px-0">
        {groups.map(({ dept, cats }) => {
          const on = dept.slug === open;
          const face = (
            <>
              <span className={`${circle} ${on ? "ring-brand" : "ring-transparent"}`} style={{ backgroundColor: `${dept.color}2b` }}>
                <ProductArt kind={dept.art} color={dept.color} className="w-full" />
              </span>
              <span className={`text-[11px] font-medium leading-tight group-hover:text-ink ${on ? "text-ink" : "text-gray-700"}`}>
                {cats.length > 1 ? <WithChevron text={deptName(dept, t)} on={on} /> : deptName(dept, t)}
              </span>
            </>
          );
          return cats.length === 1 ? (
            <Link key={dept.slug} href={`/category/${cats[0].slug}`} className={tile}>{face}</Link>
          ) : (
            <button key={dept.slug} type="button" onClick={() => setOpen(on ? null : dept.slug)} aria-expanded={on} aria-controls="dept-panel" className={tile}>{face}</button>
          );
        })}
      </div>
      {current && (
        <div id="dept-panel" key={current.dept.slug} className="mt-3 rounded-card bg-white p-4 shadow-card motion-safe:animate-drop">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-ink">{deptName(current.dept, t)}</h2>
            <Link href={`/department/${current.dept.slug}`} className="shrink-0 text-[13px] font-semibold text-brand-dark hover:underline">{t("viewAll")}</Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {current.cats.map((c) => (
              <Link key={c.slug} href={`/category/${c.slug}`} className="rounded-full bg-page px-3.5 py-2 text-[13px] text-gray-700 ring-1 ring-black/5 transition hover:bg-brand-light hover:text-brand-dark hover:ring-brand">
                {catName(c.slug, c.label, t)}
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
