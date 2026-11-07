import { getAllProducts, getFlashSaleProducts, getFeaturedProducts, getGamingProducts, getAudioProduct, getMonitorProduct, getProductsByCategory } from "@/lib/db";
import { getMenuCategories } from "@/lib/categoryStore";
import { groupByDept } from "@/lib/departments";
import { catalogLd, productListLd } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { T } from "@/components/I18n";
import { budgetBands, inBand } from "@/lib/collections";
import HeroBanner from "@/components/HeroBanner";
import Ticker from "@/components/Ticker";
import CategoryRail from "@/components/CategoryRail";
import PromoCards from "@/components/PromoCards";
import Perks from "@/components/Perks";
import FeaturedProducts from "@/components/FeaturedProducts";
import FlashSales from "@/components/FlashSales";
import BudgetStrip from "@/components/BudgetStrip";
import AccessoryTiles from "@/components/AccessoryTiles";
import BrandTiles from "@/components/BrandTiles";
import Reveal from "@/components/Reveal";
import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default async function Home() {
  const [flash, featured, gaming, audio, monitor, laptops, all, categories] = await Promise.all([getFlashSaleProducts(), getFeaturedProducts(), getGamingProducts(), getAudioProduct(), getMonitorProduct(), getProductsByCategory("laptops"), getAllProducts(), getMenuCategories()]);
  // Four laptop budgets from today's prices, so each card always opens laptops that are actually in that range.
  const budgets = budgetBands(laptops.map((p) => p.price), 4).map((b) => ({ ...b, count: laptops.filter((p) => inBand(p.price, b)).length }));
  // What the shop sells and the featured products with their prices, as structured data for search engines and agents.
  const count = (slug: string) => all.filter((p) => p.category === slug).length;
  const catalog = groupByDept(categories).map(({ dept, cats }) => ({
    name: dept.label, path: `/department/${dept.slug}`, products: cats.reduce((n, c) => n + count(c.slug), 0),
    categories: cats.map((c) => ({ name: c.label, path: `/category/${c.slug}`, products: count(c.slug) })),
  }));
  return (
    <div className="space-y-6 md:space-y-8">
      <JsonLd data={[productListLd("Featured products", "/", featured), catalogLd(catalog)]} />
      {/* The page's one main heading, for screen readers, search engines and agents; the hero banners carry the visible headlines. */}
      <h1 className="sr-only"><T k="homeTitle" /></h1>
      <HeroBanner gaming={gaming} />
      <Ticker />
      <Reveal><CategoryRail /></Reveal>
      <Reveal><Perks /></Reveal>
      <Reveal><FeaturedProducts products={featured} /></Reveal>
      {flash.length > 0 && <Reveal><FlashSales products={flash} /></Reveal>}
      {budgets.length > 0 && <Reveal><BudgetStrip bands={budgets} /></Reveal>}
      <Reveal><PromoCards audio={audio} monitor={monitor} /></Reveal>
      <Reveal><AccessoryTiles /></Reveal>
      <Reveal><BrandTiles /></Reveal>
    </div>
  );
}
