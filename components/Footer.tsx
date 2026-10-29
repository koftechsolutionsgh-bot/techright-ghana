"use client";
import Link from "next/link";
import { useT } from "./I18n";
import { MoMoLogo, VisaLogo, MastercardLogo } from "./PaymentLogos";

export default function Footer() {
  const t = useT();
  return (
    <footer className="mt-4 bg-ink pb-16 text-white md:pb-0">
      <div className="mx-auto flex max-w-[1240px] flex-col items-start justify-between gap-4 px-4 py-6 max-md:pe-20 md:flex-row md:items-center">
        <div className="text-sm"><b className="text-base">techright</b> <span className="text-white/70"> · {t("footerTag")}</span> · <Link href="/contact" className="font-semibold text-brand hover:underline">{t("contactTitle")}</Link></div>
        <div className="flex flex-wrap items-center gap-2">
          <MoMoLogo />
          <VisaLogo />
          <MastercardLogo />
          <span className="inline-flex h-8 items-center rounded-md border border-white/30 px-2.5 text-xs">{t("payOnDelivery")}</span>
        </div>
      </div>
    </footer>
  );
}
