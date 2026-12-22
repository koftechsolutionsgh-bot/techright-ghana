"use client";
import { Bolt } from "./Icons";
import { useT } from "./I18n";
import { WalletLogos } from "./PaymentLogos";

const ITEMS = [
  ["perkDeliveryT", "perkDeliveryS"], ["perkGenuineT", "perkGenuineS"], ["perkMomoT", "perkMomoS"], ["perkReturnsT", "perkReturnsS"],
] as const;

/** Slim scrolling band of selling points under the hero. */
export default function Ticker({ festive = false }: { festive?: boolean }) {
  const t = useT();
  // In the festive season (lib/festive.ts) the band opens with the shop's season's greetings.
  const greeting = festive ? [<span key="fest" className="flex shrink-0 items-center gap-3 px-5 text-[13px] font-semibold">🎄 {t("festTicker")} <span className="font-normal opacity-70">· {t("festTickerS")}</span></span>] : [];
  const row = [...greeting, ...ITEMS.map(([a, b]) => (
    <span key={a} className="flex shrink-0 items-center gap-3 px-5 text-[13px] font-semibold">
      <Bolt className="h-4 w-4" /> {t(a)} {b === "perkMomoS" ? <WalletLogos label={t(b)} /> : <span className="font-normal opacity-70">· {t(b)}</span>}
    </span>
  ))];
  return (
    <div className="overflow-hidden rounded-full bg-brand py-2.5 text-ink [direction:ltr]" aria-hidden="true">
      <div className="flex w-max animate-marquee hover:[animation-play-state:paused]">
        <div className="flex">{row}{row}</div>
        <div className="flex">{row}{row}</div>
      </div>
    </div>
  );
}
