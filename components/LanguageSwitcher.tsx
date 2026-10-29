"use client";
import { useLocale, useT } from "./I18n";
import { LOCALES, isLocale } from "@/lib/i18n";

export default function LanguageSwitcher() {
  const { locale, setLocale } = useLocale();
  const t = useT();
  return (
    <label className="relative flex items-center gap-1">
      <span className="sr-only">{t("language")}</span>
      <svg viewBox="0 0 24 24" className="pointer-events-none h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></svg>
      <select
        value={locale}
        onChange={(e) => isLocale(e.target.value) && setLocale(e.target.value)}
        className="cursor-pointer appearance-none rounded-full bg-black/10 py-0.5 pl-2 pr-2 text-[11px] font-semibold outline-none hover:bg-black/20 focus-visible:ring-2 focus-visible:ring-black"
      >
        {LOCALES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
      </select>
    </label>
  );
}
