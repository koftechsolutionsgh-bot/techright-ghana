"use client";
import { useT } from "./I18n";
import LanguageSwitcher from "./LanguageSwitcher";

export default function TopStrip() {
  const t = useT();
  return (
    <div className="bg-brand text-[11px] font-medium text-ink">
      <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-x-6 gap-y-0.5 px-4 py-1.5">
        <span className="truncate">{t("topCall")}</span>
        <span className="flex shrink-0 items-center gap-3">
          <span className="hidden lg:inline">
            {t("payOnDeliveryAvail")} · <a href="/track" className="hover:underline">{t("trackOrder")}</a> · <a href="/contact" className="hover:underline">{t("contactTitle")}</a> · <a href="#" className="hover:underline">{t("sellOnTechRight")}</a>
          </span>
          <LanguageSwitcher />
        </span>
      </div>
    </div>
  );
}
