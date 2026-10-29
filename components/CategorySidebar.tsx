"use client";
import Link from "next/link";
import { catName } from "@/lib/categories";
import { useCategories } from "./CategoriesProvider";
import { useT } from "./I18n";

export default function CategorySidebar({ active = "laptops", onNavigate, className = "" }: { active?: string; onNavigate?: () => void; className?: string }) {
  const t = useT();
  const categories = useCategories();
  return (
    <nav aria-label={t("categories")} className={`overflow-hidden rounded-card bg-white py-2 shadow-card ${className}`}>
      {categories.map((c) => {
        const on = c.slug === active;
        return (
          <Link
            key={c.slug}
            href={`/category/${c.slug}`}
            onClick={onNavigate}
            className={`block border-l-4 px-4 py-2 text-[13px] transition ${on ? "border-brand bg-brand-light font-semibold text-brand-dark" : "border-transparent text-gray-700 hover:bg-page hover:text-brand-dark"}`}
          >
            {catName(c.slug, c.label, t)}
          </Link>
        );
      })}
    </nav>
  );
}
