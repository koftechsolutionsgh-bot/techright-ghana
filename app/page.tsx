import { getFlashSaleProducts, getFeaturedProducts, getGamingProducts, getAudioProduct, getMonitorProduct, getProductsByCategory } from "@/lib/db";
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
  const [flash, featured, gaming, audio, monitor, laptops] = await Promise.all([getFlashSaleProducts(), getFeaturedProducts(), getGamingProducts(), getAudioProduct(), getMonitorProduct(), getProductsByCategory("laptops")]);
  // Four laptop budgets from today's prices, so each card always opens laptops that are actually in that range.
  const budgets = budgetBands(laptops.map((p) => p.price), 4).map((b) => ({ ...b, count: laptops.filter((p) => inBand(p.price, b)).length }));
  return (
    <div className="space-y-6 md:space-y-8">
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
