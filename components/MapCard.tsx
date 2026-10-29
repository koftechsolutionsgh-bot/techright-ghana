"use client";
import { MAPS_URL, DIRECTIONS_URL } from "@/lib/contactInfo";
import { useT } from "./I18n";

/** Stylised map tile with a bouncing pin. It links to our Google Maps listing rather than embedding a map. */
export default function MapCard() {
  const t = useT();
  return (
    <div className="relative h-full min-h-[260px] overflow-hidden rounded-[28px] bg-ink text-white shadow-card">
      <svg aria-hidden className="absolute inset-0 h-full w-full opacity-60" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice">
        <defs><pattern id="mp" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28 0H0V28" fill="none" stroke="#ffffff" strokeOpacity=".06" /></pattern></defs>
        <rect width="400" height="260" fill="url(#mp)" />
        <path d="M-10 190 C80 150 140 210 220 150 S340 90 420 120" fill="none" stroke="#FFC107" strokeOpacity=".35" strokeWidth="10" strokeLinecap="round" />
        <path d="M60 -10 C90 70 70 130 130 190 S190 250 200 280" fill="none" stroke="#fff" strokeOpacity=".12" strokeWidth="8" strokeLinecap="round" />
        <path d="M300 -10 C280 60 330 120 300 180 S340 240 360 280" fill="none" stroke="#fff" strokeOpacity=".1" strokeWidth="6" strokeLinecap="round" />
        <circle cx="262" cy="118" r="70" fill="#FFC107" fillOpacity=".12" />
      </svg>
      <div className="pointer-events-none absolute right-[18%] top-[26%] z-10">
        <span className="absolute -left-4 top-6 h-8 w-8 animate-ping rounded-full bg-brand/50" />
        <span className="relative block animate-bounce text-4xl drop-shadow-lg" aria-hidden>📍</span>
      </div>
      <div className="relative z-10 flex h-full flex-col justify-end p-5 pt-28 sm:p-6">
        <h2 className="text-xl font-bold tracking-tight">{t("findUs")}</h2>
        <p className="mt-1 max-w-sm text-sm text-white/70">{t("findUsSub")}</p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <a href={DIRECTIONS_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-ink shadow-lg shadow-brand/30 transition hover:-translate-y-0.5 hover:bg-brand-dark hover:text-white">🧭 {t("getDirections")}</a>
          <a href={MAPS_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-white/20">🗺️ {t("viewOnMaps")}</a>
        </div>
      </div>
    </div>
  );
}
