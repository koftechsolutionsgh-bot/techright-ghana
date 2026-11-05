"use client";
import { useState } from "react";
import Link from "next/link";
import { catName } from "@/lib/categories";
import { deptName, groupByDept } from "@/lib/departments";
import { useCategories } from "./CategoriesProvider";
import { Chevron } from "./Icons";
import ProductArt from "./ProductArt";
import { useT } from "./I18n";

const item = "block border-l-4 py-1.5 pl-[52px] pr-4 text-[13px] transition";
const itemOn = "border-brand bg-brand-light font-semibold text-brand-dark";
const itemOff = "border-transparent text-gray-700 hover:bg-page hover:text-brand-dark";

/**
 * Category menu grouped into departments that fold open. The department holding the page being viewed (`active`
 * category, or `activeDept` on a department page) starts open; the others start closed.
 */
export default function CategorySidebar({ active = "", activeDept, onNavigate, className = "" }: { active?: string; activeDept?: string; onNavigate?: () => void; className?: string }) {
  const t = useT();
  const groups = groupByDept(useCategories());
  const here = activeDept ?? groups.find((g) => g.cats.some((c) => c.slug === active))?.dept.slug;
  // Sections the shopper opened or closed themselves; the rest follow the page being viewed.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  return (
    <nav aria-label={t("categories")} className={`overflow-hidden rounded-card bg-white py-1 shadow-card ${className}`}>
      {groups.map(({ dept, cats }) => {
        const open = toggled[dept.slug] ?? dept.slug === here;
        const id = `dept-menu-${dept.slug}`;
        return (
          <div key={dept.slug} className="border-b border-gray-100 last:border-0">
            <button
              type="button"
              onClick={() => setToggled((s) => ({ ...s, [dept.slug]: !open }))}
              aria-expanded={open}
              aria-controls={id}
              className={`flex w-full items-center justify-between gap-2 px-4 py-2 text-left text-[13px] font-semibold transition hover:bg-page ${dept.slug === here ? "text-brand-dark" : "text-ink"}`}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full p-1" style={{ backgroundColor: `${dept.color}2b` }}>
                  <ProductArt kind={dept.art} color={dept.color} className="w-full" />
                </span>
                <span className="truncate">{deptName(dept, t)}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1 text-[11px] font-medium text-gray-400">
                {cats.length}
                <Chevron className={`h-3.5 w-3.5 transition ${open ? "rotate-180" : ""}`} />
              </span>
            </button>
            {open && (
              <div id={id} className="pb-1.5">
                {cats.map((c) => (
                  <Link key={c.slug} href={`/category/${c.slug}`} onClick={onNavigate} className={`${item} ${c.slug === active ? itemOn : itemOff}`}>
                    {catName(c.slug, c.label, t)}
                  </Link>
                ))}
                <Link href={`/department/${dept.slug}`} onClick={onNavigate} className={`${item} ${activeDept === dept.slug ? itemOn : "border-transparent text-gray-500 hover:bg-page hover:text-brand-dark"}`}>
                  {t("viewAll")}
                </Link>
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
