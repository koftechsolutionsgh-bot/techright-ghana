"use client";
import Link from "next/link";
import { useT } from "./I18n";
import WhatsAppIcon from "./WhatsAppIcon";
import { DEVELOPER_WHATSAPP } from "@/lib/whatsapp";
import { MoMoLogo, TelecelCashLogo, ATMoneyLogo, VisaLogo, MastercardLogo, SecuredByPaystack } from "./PaymentLogos";

/** `online` is true when Paystack (Mobile Money and cards) is switched on; the root layout works it out on the server. */
export default function Footer({ online = false }: { online?: boolean }) {
  const t = useT();
  return (
    <footer className="mt-4 bg-ink pb-16 text-white md:pb-0">
      <div className="mx-auto flex max-w-[1240px] flex-col items-start justify-between gap-4 px-4 py-6 max-md:pe-20 md:pe-24 min-[1440px]:pe-4 md:flex-row md:items-center">
        <div className="text-sm"><b className="text-base">Techright</b> <span className="text-white/70"> · {t("footerTag")}</span> · <Link href="/about" className="whitespace-nowrap font-semibold text-brand hover:underline">{t("aboutTitle")}</Link> · <Link href="/contact" className="whitespace-nowrap font-semibold text-brand hover:underline">{t("contactTitle")}</Link> · <Link href="/privacy" className="whitespace-nowrap font-semibold text-brand hover:underline">{t("privacyTitle")}</Link> · <Link href="/data-deletion" className="whitespace-nowrap font-semibold text-brand hover:underline">{t("dataDeletionTitle")}</Link> · <Link href="/refund-policy" className="whitespace-nowrap font-semibold text-brand hover:underline">{t("refundTitle")}</Link> · <Link href="/terms" className="whitespace-nowrap font-semibold text-brand hover:underline">{t("termsTitle")}</Link></div>
        <div className="flex flex-wrap items-center gap-2">
          <MoMoLogo /><TelecelCashLogo /><ATMoneyLogo />
          {online && <><VisaLogo /><MastercardLogo /></>}
          {online && <SecuredByPaystack dark className="h-8 rounded-md" />}
          <span className="inline-flex h-8 items-center rounded-md border border-white/30 px-2.5 text-xs">{t("payOnDelivery")}</span>
        </div>
      </div>
      {/* Copyright and credit stay in English in every language, like the legal pages. */}
      <div className="border-t border-white/10">
        <div lang="en" className="mx-auto flex max-w-[1240px] flex-col gap-1 px-4 py-4 text-xs text-white/50 max-md:pe-20 md:pe-24 min-[1440px]:pe-4 md:flex-row md:items-center md:justify-between">
          <p dir="ltr">© {new Date().getFullYear()} Tech Right Ghana. All rights reserved.</p>
          <p dir="ltr">Designed and developed by <a href={DEVELOPER_WHATSAPP} target="_blank" rel="noopener noreferrer" aria-label="Koftech Solutions on WhatsApp (opens in a new tab)" className="inline-flex items-center gap-1 whitespace-nowrap py-1 font-semibold text-white/80 underline-offset-2 hover:text-white hover:underline">Koftech Solutions <WhatsAppIcon className="h-3.5 w-3.5 text-[#25D366]" /></a></p>
        </div>
      </div>
    </footer>
  );
}
