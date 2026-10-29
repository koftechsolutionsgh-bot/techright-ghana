"use client";
import Link from "next/link";
import { useT } from "./I18n";
import { ACCESSORY_TILES } from "@/lib/categories";
import ProductArt from "./ProductArt";

const TINTS = ["#4C6FBF", "#5A6B7E", "#E8742A", "#2D3436", "#F2C94C", "#7F8C9B", "#B8C1CC", "#1F6F5C"];

export default function AccessoryTiles() {
  const t = useT();
  return (
    <section className="rounded-card bg-white p-4 shadow-card">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-bold tracking-tight text-ink md:text-2xl">{t("accTitle")}</h2>
        <Link href="/category/all" className="text-sm font-semibold text-brand-dark hover:underline">{t("viewAll")}</Link>
      </div>
      <div className="grid grid-cols-4 gap-3 sm:gap-4 lg:grid-cols-8">
        {ACCESSORY_TILES.map((tile, i) => (
          <Link key={tile.label} href={`/category/${tile.slug}`} className="group flex flex-col items-center gap-2 text-center">
            <span className="grid aspect-square w-full max-w-[96px] place-items-center rounded-full bg-page transition group-hover:-translate-y-1 group-hover:bg-brand-light">
              <ProductArt kind={tile.art} color={TINTS[i]} className="w-4/5" />
            </span>
            <span className="text-[12px] font-medium text-gray-700 group-hover:text-brand-dark">{tile.key ? t(tile.key) : tile.label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
