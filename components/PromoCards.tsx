"use client";
import Link from "next/link";
import type { Product } from "@/lib/types";
import { useT } from "./I18n";
import ProductArt from "./ProductArt";

/** "Logitech Headphone with Mic ( USB ) H340" -> "Logitech H340" */
function audioTitle(p: Product) {
  const model = p.name.match(/\b[A-Z]{0,2}\d{2,4}[A-Z]?\b/g)?.pop();
  return model ? `${p.brand} ${model}`.trim() : p.name.split(/[,(]/)[0].trim();
}

const BARS = [0.0, 0.35, 0.15, 0.55, 0.25, 0.45, 0.1, 0.4, 0.2];

/** The yellow "Audio week" card: one headset, with sound-wave rings, rising notes and an equalizer around it. */
function AudioCard({ product: p }: { product: Product }) {
  const t = useT();
  return (
    <Link href={`/product/${p.slug}`} className="audio-motion group relative flex min-h-[210px] items-center overflow-hidden rounded-card bg-brand p-6 transition hover:-translate-y-0.5 hover:shadow-xl">
      {/* soft light blobs */}
      <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/30 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-16 left-10 h-40 w-40 rounded-full bg-ink/10 blur-2xl" />

      <div className="relative z-10 max-w-[52%]">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-ink/70">
          <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ink/60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-ink" /></span>
          {t("promoAudioKicker")}
        </div>
        <div className="mt-1 text-2xl font-extrabold leading-tight text-ink md:text-3xl">{audioTitle(p)}</div>
        <div className="mt-1 text-sm font-semibold text-ink/70">{t("promoAudioTag")}</div>
        <span className="mt-4 inline-block rounded-full bg-ink px-4 py-1.5 text-xs font-semibold text-white transition group-hover:scale-105 group-hover:bg-white group-hover:text-ink">{t("promoAudioCta")}</span>
      </div>

      {/* animated scene */}
      <div className="pointer-events-none absolute right-0 top-0 h-full w-[48%]" aria-hidden="true">
        {[0, 0.9, 1.8].map((d) => (
          <span key={d} className="absolute left-1/2 top-[46%] h-40 w-40 rounded-full border-2 border-ink/30 md:h-48 md:w-48" style={{ animation: `ripple 2.7s ease-out ${d}s infinite` }} />
        ))}
        {["♪", "♫", "♬"].map((n, k) => (
          <span key={n} className="absolute text-2xl font-black text-ink/70" style={{ left: `${18 + k * 30}%`, top: "30%", animation: `noteRise 3s ease-out ${k * 1}s infinite` }}>{n}</span>
        ))}
        <div className="absolute inset-x-0 top-[9%] flex h-[76%] justify-center"><div className="h-full w-[72%] animate-float">
          {p.heroImage
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={p.heroImage} alt={p.name} className="h-full w-full object-contain drop-shadow-[0_18px_22px_rgba(0,0,0,0.35)] transition duration-300 group-hover:scale-110" />
            : <ProductArt kind="headphones" color="#2F333B" className="w-full" />}
        </div></div>
        <div className="absolute bottom-3 right-6 flex h-8 items-end gap-1">
          {BARS.map((d, k) => (
            <span key={k} className="h-full w-1.5 origin-bottom rounded-full bg-ink/80" style={{ animation: `eq ${0.7 + (k % 4) * 0.18}s ease-in-out ${d}s infinite` }} />
          ))}
        </div>
      </div>
    </Link>
  );
}

/** "Dell Monitor 24" Inch SE2425HM, HDMI, 1080P, 100HZ" -> "Dell SE2425HM" */
function monitorTitle(p: Product) {
  const model = p.name.match(/\b[A-Z]{1,3}\d{3,4}[A-Z]{0,3}\b/)?.[0];
  return model ? `${p.brand} ${model}`.trim() : p.name.split(/[,(]/)[0].trim();
}
/** The work-from-home card, laid out exactly like the original (white card, kicker, title, yellow button, picture bottom-right) but with a real monitor. */
function MonitorCard({ product: p }: { product: Product }) {
  const t = useT();
  return (
    <Link href={`/product/${p.slug}`} className="group relative flex min-h-[180px] items-center overflow-hidden rounded-card bg-white p-6 ring-1 ring-ink/5 transition hover:-translate-y-0.5 hover:shadow-xl">
      <div className="relative z-10 max-w-[55%]">
        <div className="text-xs font-semibold uppercase tracking-widest text-gray-500">{t("promoWfhKicker")}</div>
        <div className="mt-1 text-xl font-bold leading-tight text-ink md:text-2xl">{monitorTitle(p)}</div>
        <span className="mt-3 inline-block rounded-full bg-brand px-4 py-1.5 text-xs font-semibold text-ink">{t("promoWfhCta")}</span>
      </div>
      {p.heroImage
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={p.heroImage} alt={p.name} className="absolute bottom-3 right-5 h-40 w-48 object-contain object-bottom drop-shadow-[0_10px_14px_rgba(0,0,0,0.2)] transition group-hover:scale-110" />
        : <ProductArt kind="monitor" color="#4C6FBF" className="absolute -right-2 bottom-0 h-44 w-52 transition group-hover:scale-110" />}
    </Link>
  );
}

export default function PromoCards({ audio, monitor }: { audio?: Product | null; monitor?: Product | null }) {
  const t = useT();
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {audio ? (
        <AudioCard product={audio} />
      ) : (
        <Link href="/category/accessories" className="group relative flex min-h-[180px] items-center overflow-hidden rounded-card bg-brand p-6 transition hover:-translate-y-0.5 hover:shadow-xl">
          <div className="relative z-10 max-w-[55%]">
            <div className="text-xs font-semibold uppercase tracking-widest text-ink/60">{t("promoAudioKicker")}</div>
            <div className="mt-1 text-xl font-bold leading-tight text-ink md:text-2xl">{t("promoAudioTitle")}</div>
            <span className="mt-3 inline-block rounded-full bg-ink px-4 py-1.5 text-xs font-semibold text-white">{t("promoAudioCta")}</span>
          </div>
          <ProductArt kind="headphones" color="#2F333B" className="absolute -right-2 bottom-0 h-44 w-52 transition group-hover:scale-110" />
        </Link>
      )}
      {monitor ? (
        <MonitorCard product={monitor} />
      ) : (
              <Link href="/category/monitors" className="group relative flex min-h-[180px] items-center overflow-hidden rounded-card bg-white p-6 ring-1 ring-ink/5 transition hover:-translate-y-0.5 hover:shadow-xl">
          <div className="relative z-10 max-w-[55%]">
            <div className="text-xs font-semibold uppercase tracking-widest text-gray-500">{t("promoWfhKicker")}</div>
            <div className="mt-1 text-xl font-bold leading-tight text-ink md:text-2xl">{t("promoWfhTitle")}</div>
            <span className="mt-3 inline-block rounded-full bg-brand px-4 py-1.5 text-xs font-semibold text-ink">{t("promoWfhCta")}</span>
          </div>
          <ProductArt kind="monitor" color="#4C6FBF" className="absolute -right-2 bottom-0 h-44 w-52 transition group-hover:scale-110" />
        </Link>
      )}
    </div>
  );
}
