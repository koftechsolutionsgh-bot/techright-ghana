import en, { type Dict, type Key } from "./en";
import fr from "./fr";
import zh from "./zh";
import ar from "./ar";
import ha from "./ha";
import tw from "./tw";
import ga from "./ga";
import ee from "./ee";

export const LOCALES = [
  { code: "en", label: "English", dir: "ltr" },
  { code: "tw", label: "Twi", dir: "ltr" },
  { code: "ga", label: "Ga", dir: "ltr" },
  { code: "ee", label: "Eʋegbe (Ewe)", dir: "ltr" },
  { code: "ha", label: "Hausa", dir: "ltr" },
  { code: "fr", label: "Français", dir: "ltr" },
  { code: "zh", label: "中文", dir: "ltr" },
  { code: "ar", label: "العربية", dir: "rtl" },
] as const;

export type Locale = (typeof LOCALES)[number]["code"];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "trg-lang";
export const isLocale = (v: unknown): v is Locale => LOCALES.some((l) => l.code === v);
export const dirOf = (l: Locale) => LOCALES.find((x) => x.code === l)?.dir ?? "ltr";

const DICTS: Record<Locale, Dict> = { en, tw, ga, ee, ha, fr, zh, ar };
export type { Key };

export function translate(locale: Locale, key: Key | string, vars?: Record<string, string | number>) {
  const dict = DICTS[locale] as Record<string, string>;
  let s = dict[key] ?? (en as Record<string, string>)[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}
