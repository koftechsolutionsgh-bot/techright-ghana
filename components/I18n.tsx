"use client";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { LOCALE_COOKIE, dirOf, translate, type Key, type Locale } from "@/lib/i18n";

interface Ctx { locale: Locale; setLocale: (l: Locale) => void }
const I18nCtx = createContext<Ctx>({ locale: "en", setLocale: () => {} });

export function I18nProvider({ initial, children }: { initial: Locale; children: React.ReactNode }) {
  const [locale, setLoc] = useState<Locale>(initial);
  const setLocale = useCallback((l: Locale) => {
    setLoc(l);
    document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = l;
    document.documentElement.dir = dirOf(l);
  }, []);
  const value = useMemo(() => ({ locale, setLocale }), [locale, setLocale]);
  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>;
}

export const useLocale = () => useContext(I18nCtx);

export function useT() {
  const { locale } = useLocale();
  return useCallback((key: Key | string, vars?: Record<string, string | number>) => translate(locale, key, vars), [locale]);
}

/** Inline translated text; usable from server components, e.g. <T k="specs" />. */
export function T({ k, vars }: { k: Key | string; vars?: Record<string, string | number> }) {
  const t = useT();
  return <>{t(k, vars)}</>;
}
