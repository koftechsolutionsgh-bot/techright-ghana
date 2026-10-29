import { getFlashSaleProducts, getFeaturedProducts, getGamingProducts, getAudioProduct, getMonitorProduct } from "@/lib/db";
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

export default async function Home() {
  const [flash, featured, gaming, audio, monitor] = await Promise.all([getFlashSaleProducts(), getFeaturedProducts(), getGamingProducts(), getAudioProduct(), getMonitorProduct()]);
  return (
    <div className="space-y-6 md:space-y-8">
      <HeroBanner gaming={gaming} />
      <Ticker />
      <Reveal><CategoryRail /></Reveal>
      <Reveal><Perks /></Reveal>
      <Reveal><FeaturedProducts products={featured} /></Reveal>
      {flash.length > 0 && <Reveal><FlashSales products={flash} /></Reveal>}
      <Reveal><BudgetStrip /></Reveal>
      <Reveal><PromoCards audio={audio} monitor={monitor} /></Reveal>
      <Reveal><AccessoryTiles /></Reveal>
      <Reveal><BrandTiles /></Reveal>
    </div>
  );
}
