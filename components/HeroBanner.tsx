"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Product } from "@/lib/types";
import { formatGHS } from "@/lib/format";
import ProductArt from "./ProductArt";
import BrandLogo from "./BrandLogo";
import { useT } from "./I18n";

// Used only when the catalogue has no gaming product.
const FALLBACK = [
  { n: 1, href: "/category/student", art: "laptop" as const, color: "#9AA5B8" },
  { n: 2, href: "/search?q=gaming", art: "gaming" as const, color: "#7c3aed" },
  { n: 3, href: "/category/office", art: "monitor" as const, color: "#4C6FBF" },
];

/** "HP Laptop - Gaming - HP Victus 15 - FA2082WM, ..." -> "HP Victus 15" */
function shortTitle(p: Product) {
  const m = p.name.match(/\b(victus|omen|legion|nitro|tuf|rog|predator|loq)\b[\s-]*(?:gaming\s*)?(\d{2}(?:\.\d)?)?/i);
  if (m) return `${p.brand ? p.brand + " " : ""}${m[1].toUpperCase()}${m[2] ? " " + m[2] : ""}`.trim();
  return p.name.split(/[,(]/)[0].slice(0, 48).trim();
}
function chips(p: Product) {
  const gpu = (p.name + " " + p.description).match(/RTX\s?(\d{4})|(\d{4})\s?RTX/i);
  const out: string[] = [];
  const cpu = p.specs["Processor"]?.replace(/Intel |Core /g, "").replace(/\s*-\s*/, " ").replace(/,?\s*\d+th gen/i, "").trim();
  if (cpu) out.push(cpu);
  if (gpu) out.push(`RTX ${gpu[1] ?? gpu[2]}`);
  if (p.specs["Memory"]) out.push(`${p.specs["Memory"]} RAM`);
  if (p.specs["Storage"]) out.push(p.specs["Storage"]);
  if (p.specs["Screen"]) out.push(`${p.specs["Screen"]} display`);
  return out.slice(0, 5);
}

export default function HeroBanner({ gaming = [] }: { gaming?: Product[] }) {
  const t = useT();
  const count = gaming.length || FALLBACK.length;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || count < 2) return;
    const timer = setInterval(() => setI((x) => (x + 1) % count), 6000);
    return () => clearInterval(timer);
  }, [paused, count]);

  const shell = "relative flex min-h-[400px] items-center overflow-hidden rounded-[28px] bg-ink p-6 text-white md:min-h-[480px] md:p-12";

  if (!gaming.length) {
    const s = FALLBACK[i % FALLBACK.length];
    return (
      <section aria-roledescription="carousel" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} className={shell}>
        <div className="pointer-events-none absolute -right-24 top-1/2 h-[480px] w-[480px] -translate-y-1/2 animate-glow rounded-full bg-brand opacity-30 blur-[90px] md:h-[620px] md:w-[620px]" />
        <div key={i} className="relative z-10 flex max-w-[58%] animate-[fadeUp_.6s_ease-out] flex-col items-start sm:max-w-[52%]">
          <span className="rounded-full border border-brand/60 px-3 py-1 text-[11px] font-semibold tracking-widest text-brand">{t(`heroTag${s.n}`)}</span>
          <h2 className="mt-4 text-3xl font-bold leading-[1.05] tracking-tight sm:text-4xl md:text-6xl">{t(`heroTitle${s.n}`)}</h2>
          <p className="mt-4 max-w-md text-sm text-white/70 md:text-base">{t(`heroSub${s.n}`)}</p>
          <Link href={s.href} className="mt-7 rounded-full bg-brand px-7 py-3 text-sm font-bold text-ink shadow-lg shadow-brand/20 transition hover:scale-105 hover:bg-white">{t(`heroCta${s.n}`)}</Link>
        </div>
        <div key={`art${i}`} className="absolute -right-6 top-1/2 w-[52%] max-w-[560px] -translate-y-1/2 animate-[fadeUp_.7s_ease-out] sm:right-4 md:right-10">
          <ProductArt kind={s.art} color={s.color} className="w-full animate-float drop-shadow-[0_30px_40px_rgba(0,0,0,0.6)]" />
        </div>
      </section>
    );
  }

  const p = gaming[i % gaming.length];
  // Prefer an angled shot (second picture) for the hero; fall back to the main one.
  const photo = p.images?.[1] ?? p.images?.[0];
  const specs = chips(p);
  // Phones keep the original hero layout (tag, title, one line of text, button, picture on the right);
  // from the sm breakpoint up it shows the spec chips, price and extra link as well.
  return (
    <section aria-roledescription="carousel" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} className={shell}>
      <div className="pointer-events-none absolute -right-24 top-1/2 h-[480px] w-[480px] -translate-y-1/2 animate-glow rounded-full bg-brand opacity-30 blur-[90px] md:h-[620px] md:w-[620px]" />

      <div key={p.id} className="relative z-10 flex max-w-[58%] animate-[fadeUp_.6s_ease-out] flex-col items-start sm:max-w-[48%]">
        <span className="flex items-center gap-2 rounded-full border border-brand/60 px-3 py-1 text-[11px] font-semibold tracking-widest text-brand">
          <span className="hidden h-1.5 w-1.5 animate-pulse rounded-full bg-brand sm:block" />{t("heroGamingTag")}
        </span>
        <div className="mt-4 flex items-center gap-3">
          {p.brand && <span className="hidden sm:block"><BrandLogo brand={p.brand} round pad="p-1.5" size="h-9 w-9" textClass="text-xs font-bold" /></span>}
          <h2 className="text-3xl font-bold leading-[1.05] tracking-tight sm:text-4xl sm:font-extrabold sm:uppercase md:text-6xl">{shortTitle(p)}</h2>
        </div>
        <p className="mt-4 max-w-md text-sm text-white/70 sm:hidden">{specs.slice(0, 2).join(" · ")}</p>
        <ul className="mt-4 hidden flex-wrap gap-2 sm:flex">
          {specs.map((s) => <li key={s} className="rounded-full bg-white/10 px-3 py-1 text-[12px] font-medium text-white/85 ring-1 ring-white/15">{s}</li>)}
        </ul>
        <div className="mt-5 hidden text-lg font-bold text-brand sm:block md:text-2xl">{p.price > 0 ? formatGHS(p.price) : t("askPrice")}</div>
        <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-2 sm:mt-5">
          <Link href={`/product/${p.slug}`} className="rounded-full bg-brand px-7 py-3 text-sm font-bold text-ink shadow-lg shadow-brand/20 transition hover:scale-105 hover:bg-white">{t("heroShopNow")}</Link>
          <Link href="/search?q=gaming" className="hidden text-sm font-semibold text-white/80 underline-offset-4 hover:text-brand hover:underline sm:inline">{t("heroAllGaming")}</Link>
        </div>
      </div>

      <Link key={`art${p.id}`} href={`/product/${p.slug}`} aria-label={p.name} className="absolute -right-2 top-1/2 w-[50%] max-w-[560px] -translate-y-1/2 animate-[fadeUp_.7s_ease-out] sm:right-4 md:right-10">
        {p.heroImage ? (
          // Background-removed picture: the laptop floats straight on the dark hero.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.heroImage} alt={p.name} className="w-full animate-float object-contain drop-shadow-[0_30px_40px_rgba(0,0,0,0.6)] sm:mx-auto sm:max-h-[400px] sm:w-[88%]" />
        ) : (
          <div className="animate-float rounded-3xl bg-white p-2 shadow-[0_24px_60px_rgba(0,0,0,0.45)] ring-1 ring-white/40 sm:rounded-[32px] sm:p-4 md:p-6">
            {photo
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={photo} alt={p.name} className="aspect-[4/3] w-full object-contain mix-blend-multiply" />
              : <ProductArt kind="gaming" color="#7c3aed" className="w-full" />}
          </div>
        )}
      </Link>

      {gaming.length > 1 && (
        <div className="absolute bottom-5 left-6 flex gap-2 md:left-12">
          {gaming.map((g, n) => (
            <button key={g.id} onClick={() => setI(n)} aria-label={g.name} className={`h-1.5 rounded-full transition-all ${n === i % gaming.length ? "w-8 bg-brand" : "w-3 bg-white/30"}`} />
          ))}
        </div>
      )}
    </section>
  );
}
