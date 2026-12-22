"use client";
import { useT } from "./I18n";
import { WalletLogos } from "./PaymentLogos";
import { Truck, Shield, Phone, Return } from "./Icons";

const PERKS = [
  { icon: Truck, k: "perkDelivery" },
  { icon: Shield, k: "perkGenuine" },
  { icon: Phone, k: "perkMomo" },
  { icon: Return, k: "perkReturns" },
] as const;

export default function Perks() {
  const t = useT();
  return (
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {PERKS.map(({ icon: Icon, k }) => (
        <div key={k} className="flex items-center gap-3 rounded-card bg-white p-3 shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-lg sm:p-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-brand"><Icon /></span>
          <div className="min-w-0"><div className="text-[13px] font-semibold text-navy">{t(`${k}T`)}</div><div className="text-[11px] text-gray-500">{k === "perkMomo" ? <span className="mt-1 block"><WalletLogos label={t("perkMomoS")} /></span> : t(`${k}S`)}</div></div>
        </div>
      ))}
    </section>
  );
}
