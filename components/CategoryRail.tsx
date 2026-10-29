"use client";
import Link from "next/link";
import { useT } from "./I18n";
import { catName } from "@/lib/categories";
import { useCategories } from "./CategoriesProvider";
import type { ArtKind } from "@/lib/types";
import ProductArt from "./ProductArt";

const ART: Record<string, [ArtKind, string]> = {
  laptops: ["laptop", "#9AA5B8"], "gaming-laptops": ["gaming", "#7c3aed"], tablets: ["tablet", "#A06CD5"],
  monitors: ["monitor", "#4C6FBF"], "keyboards-mice": ["keyboard", "#3B4252"], audio: ["headphones", "#E8742A"],
  bags: ["backpack", "#1F6F5C"], chargers: ["charger", "#F2C94C"], storage: ["ssd", "#4C6FBF"],
  docks: ["dock", "#7F8C9B"], refurbished: ["laptop", "#8D99AE"], bulk: ["laptop", "#4A5568"],
  "hp-laptops": ["laptop", "#9AA5B8"], "lenovo-laptops": ["laptop", "#3B4252"], "dell-laptops": ["laptop", "#4C6FBF"], "open-box-laptops": ["laptop", "#8D99AE"],
  "microsoft-software": ["giftcard", "#4C6FBF"], antivirus: ["giftcard", "#1F6F5C"], "hp-desktops": ["desktop", "#4C6FBF"], "dell-desktops": ["desktop", "#5A6B7E"],
  apple: ["desktop", "#7F8C9B"], "hp-aio": ["monitor", "#9AA5B8"], "lenovo-aio": ["monitor", "#3B4252"],
  "epson-printers": ["printer", "#4C6FBF"], "hp-printers": ["printer", "#5A6B7E"], "hp-toners": ["printer", "#E8742A"], "hp-ink": ["printer", "#F2C94C"],
  canon: ["printer", "#B8372E"], scanner: ["printer", "#7F8C9B"], projectors: ["monitor", "#2D3436"], "racks-cabinets": ["box", "#5A6B7E"],
  accessories: ["mouse", "#3B4252"], "dlink-tplink": ["dock", "#4C6FBF"], fortinet: ["dock", "#B8372E"], "face-plates": ["dock", "#7F8C9B"],
  pendrives: ["ssd", "#E8742A"], "counting-machines": ["box", "#1F6F5C"], "solid-ups": ["charger", "#F2C94C"], "evi-ups": ["charger", "#E8742A"], "apc-ups": ["charger", "#B8372E"],
  "external-storage": ["ssd", "#4C6FBF"], "internal-ssd": ["ssd", "#5A6B7E"], "laptop-ram": ["ssd", "#1F6F5C"], "desktop-ram": ["ssd", "#7c3aed"], starlink: ["dock", "#2D3436"],
};

/** Story-style horizontal category row; replaces the old sidebar on the home page. */
export default function CategoryRail() {
  const t = useT();
  const categories = useCategories();
  return (
    <section aria-label={t("categories")}>
      <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-6 md:gap-3 md:overflow-visible md:px-0 lg:grid-cols-12">
        {categories.map((c) => {
          const art = ART[c.slug];
          const [kind, color] = art ?? ["laptop", "#9AA5B8"];
          return (
            <Link key={c.slug} href={`/category/${c.slug}`} className="group flex w-[76px] shrink-0 flex-col items-center gap-2 text-center md:w-auto">
              <span className="grid aspect-square w-full place-items-center rounded-full p-3 ring-2 ring-transparent transition duration-300 group-hover:-translate-y-1 group-hover:scale-105 group-hover:ring-brand" style={{ backgroundColor: `${color}2b` }}>
                {art ? <ProductArt kind={kind} color={color} className="w-full" /> : <span className="text-2xl font-extrabold text-ink/70">{c.label[0]?.toUpperCase()}</span>}
              </span>
              <span className="text-[11px] font-medium leading-tight text-gray-700 group-hover:text-ink">{catName(c.slug, c.label, t)}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
