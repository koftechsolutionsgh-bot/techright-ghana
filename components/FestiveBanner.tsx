"use client";
import Link from "next/link";
import type { Festive } from "@/lib/festive";
import { formatGHS } from "@/lib/format";
import { useT } from "./I18n";
import { GiftBoxes } from "./Festive";
import ProductArt from "./ProductArt";

// Fixed positions (no randomness), so the server and the browser draw the same picture.
const FLAKES = Array.from({ length: 24 }, (_, i) => ({ left: (i * 41 + 7) % 100, delay: (i * 0.63) % 8, dur: 7 + ((i * 1.7) % 5), size: 3 + (i % 3) * 1.5 }));
const CONFETTI = ["#FFC107", "#F472B6", "#38BDF8", "#22C55E", "#ffffff", "#E5251B"];
const BAUBLES = [
  { x: 60, len: 34, r: 11, c: "#E5251B" },
  { x: 69, len: 64, r: 9, c: "#FFC107" },
  { x: 78, len: 22, r: 13, c: "#F8FAFC" },
  { x: 87, len: 52, r: 10, c: "#22C55E" },
  { x: 95, len: 30, r: 12, c: "#FFC107" },
];
const BURSTS = [
  { x: 62, y: 28, s: 120, c: "#FFC107", d: 0 },
  { x: 86, y: 22, s: 90, c: "#F472B6", d: 1.3 },
  { x: 76, y: 62, s: 140, c: "#38BDF8", d: 2.4 },
];

/** Home-page banner for Christmas and New Year: greeting, countdown and gift ideas by budget. */
export default function FestiveBanner({ festive, from, budgets }: { festive: Festive; from: number | null; budgets: number[] }) {
  const t = useT();
  const xmas = festive.season === "christmas";
  const { days, year, nyDays } = festive;
  // Christmas counts down to Christmas Day; from the day after, it counts down to the New Year instead.
  const toNY = !xmas || days < 0;
  const n = toNY ? nyDays : days;
  const chip = !toNY
    ? n > 1 ? t("festDaysXmas", { n }) : n === 1 ? t("festXmasEve") : t("festMerry")
    : n > 1 ? t("festDaysNY", { n, year }) : n === 1 ? t("festNYEve") : t("festHappyNY", { year });

  return (
    <section
      aria-labelledby="festive-title"
      className={`relative isolate overflow-hidden rounded-[28px] p-6 text-white md:p-10 ${xmas
        ? "bg-[radial-gradient(130%_140%_at_0%_0%,#166534_0%,#0F3D2E_45%,#2F333B_100%)]"
        : "bg-[radial-gradient(130%_140%_at_0%_0%,#3B2A6B_0%,#1E1B4B_45%,#2F333B_100%)]"}`}
    >
      {/* Falling snow (Christmas) or confetti (New Year). */}
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
        {FLAKES.map((f, i) => (
          <span
            key={i}
            className={`absolute -top-3 block ${xmas ? "rounded-full bg-white" : "rounded-[1px]"}`}
            style={{
              left: `${f.left}%`, width: f.size, height: xmas ? f.size : f.size * 1.8,
              background: xmas ? undefined : CONFETTI[i % CONFETTI.length], opacity: xmas ? 0.7 : 0.9,
              animation: `${xmas ? "snowfall" : "confetti"} ${f.dur}s linear ${f.delay}s infinite`,
            }}
          />
        ))}
      </div>

      {xmas ? (
        // Baubles swinging from the top edge, on the picture's side (inline-start, so they follow right-to-left too).
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-28 origin-top-right scale-75 md:scale-100" aria-hidden="true">
          {BAUBLES.map((b, i) => (
            <span key={i} className={`fest-sway absolute top-0 flex-col items-center ${i === 0 ? "hidden sm:flex" : "flex"}`} style={{ insetInlineStart: `${b.x}%`, animationDelay: `${i * 0.6}s` }}>
              <span className="block w-px bg-white/40" style={{ height: b.len }} />
              <span className="block h-[5px] w-[8px] rounded-[2px] bg-[#D4A017]" />
              <span className="relative block rounded-full" style={{ width: b.r * 2, height: b.r * 2, background: `radial-gradient(circle at 35% 30%, #fff8 0%, ${b.c} 38%, ${b.c} 100%)`, boxShadow: `0 4px 14px ${b.c}55` }} />
            </span>
          ))}
        </div>
      ) : (
        // Fireworks over the year.
        <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
          {BURSTS.map((b, i) => (
            <span
              key={i}
              className="absolute block rounded-full"
              style={{
                insetInlineStart: `${b.x}%`, top: `${b.y}%`, width: b.s, height: b.s,
                background: `repeating-conic-gradient(${b.c} 0 4deg, transparent 4deg 24deg)`,
                WebkitMaskImage: "radial-gradient(circle, transparent 30%, #000 32%, #000 60%, transparent 62%)",
                maskImage: "radial-gradient(circle, transparent 30%, #000 32%, #000 60%, transparent 62%)",
                animation: `burst 2.8s ease-out ${b.d}s infinite`,
              }}
            />
          ))}
        </div>
      )}

      <div className="grid items-center gap-6 md:grid-cols-[1.2fr_1fr]">
        <div className="flex flex-col items-start">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-brand/60 px-3 py-1 text-[11px] font-semibold tracking-widest text-brand">{t("festEyebrow")}</span>
            <span className="rounded-full bg-white/10 px-3 py-1 text-[12px] font-semibold text-white ring-1 ring-white/20">{toNY ? "🎆" : "🎄"} {chip}</span>
          </div>
          <h2 id="festive-title" className="mt-4 max-w-[15ch] text-[28px] font-bold leading-[1.08] tracking-tight sm:max-w-none md:text-5xl">
            {t(xmas ? "festTitleXmas" : "festTitleNY")}
          </h2>
          <p className="mt-3 max-w-md text-sm text-white/75 md:text-base">
            {from ? t("festSub", { price: formatGHS(from) }) : t("festSubNoPrice")} {t("payOnDeliveryAvail")}.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <Link href="/category/gifts" className="rounded-full bg-brand px-6 py-3 text-sm font-bold text-ink shadow-lg shadow-black/20 transition hover:scale-105 hover:bg-white">
              🎁 {t(xmas ? "festCta" : "festCtaNY")}
            </Link>
            {budgets.map((v) => (
              <Link key={v} href={`/category/gifts?max=${v}`} className="rounded-full bg-white/10 px-4 py-2.5 text-[13px] font-semibold text-white ring-1 ring-white/20 transition hover:bg-white/20">
                {t("budgetUnder", { v: formatGHS(v) })}
              </Link>
            ))}
          </div>
        </div>

        <div className="relative hidden h-full min-h-[220px] md:block" aria-hidden="true">
          {xmas ? (
            <>
              <ProductArt kind="laptop" color="#FFC107" className="absolute right-4 top-12 w-[54%] animate-float drop-shadow-[0_24px_30px_rgba(0,0,0,0.45)]" />
              <GiftBoxes className="absolute bottom-0 left-0 w-[78%]" />
            </>
          ) : (
            <div className="absolute inset-0 grid place-items-center">
              <span className="bg-gradient-to-b from-[#FFE58A] via-brand to-[#B58500] bg-clip-text text-[110px] font-extrabold leading-none tracking-tighter text-transparent drop-shadow-[0_10px_30px_rgba(255,193,7,0.35)] lg:text-[140px]">{year}</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
