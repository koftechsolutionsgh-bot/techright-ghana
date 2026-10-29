"use client";
import Link from "next/link";
import { useT } from "./I18n";
import { BRANDS } from "@/lib/categories";
import BrandLogo from "./BrandLogo";

/** Round brand logos that glide across the section; each one bobs gently and the row pauses when hovered. */
export default function BrandTiles() {
  const t = useT();
  const row = BRANDS.map((b, i) => (
    <Link key={b} href={`/category/all?brand=${encodeURIComponent(b)}`} aria-label={b} className="group flex w-24 shrink-0 flex-col items-center gap-2 md:w-28">
      <span className="animate-bob motion-reduce:animate-none" style={{ animationDelay: `${(i % 6) * 0.35}s` }}>
        <BrandLogo brand={b} round pad="p-5 md:p-6" size="h-20 w-20 md:h-24 md:w-24 transition duration-300 group-hover:scale-110 group-hover:ring-2 group-hover:ring-brand" textClass="text-[15px] font-bold text-white" />
      </span>
      <span className="text-[12px] font-medium text-white/70 transition group-hover:text-brand">{b}</span>
    </Link>
  ));
  return (
    <section className="overflow-hidden rounded-[28px] bg-ink py-4 md:py-6">
      <div className="mb-3 flex items-center justify-between px-4 md:px-6">
        <h2 className="text-xl font-bold tracking-tight text-white md:text-2xl">{t("brandsTitle")}</h2>
        <Link href="/category/all" className="text-sm font-semibold text-brand hover:underline">{t("allBrands")}</Link>
      </div>
      <div className="overflow-hidden py-3 [direction:ltr]">
        <div className="flex w-max animate-marquee [animation-duration:45s] hover:[animation-play-state:paused] motion-reduce:animate-none">
          <div className="flex gap-5 pr-5">{row}{row}</div>
          <div className="flex gap-5 pr-5" aria-hidden="true">{row}{row}</div>
        </div>
      </div>
    </section>
  );
}
