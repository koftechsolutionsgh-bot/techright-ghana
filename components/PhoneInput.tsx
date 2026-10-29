"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useT } from "./I18n";
import { DEFAULT_COUNTRY, countryFlag, dialCode, examplePhone, formatTyped, joinPhone, orderedCountries, splitPhone, type CountryCode } from "@/lib/phone";

interface Props {
  /** Full international number such as "+233240986467", or "" when empty. */
  value: string;
  onChange: (value: string) => void;
  id?: string;
  invalid?: boolean;
  /** Fix the country (used for Mobile Money numbers, which are Ghana-only). */
  lockCountry?: CountryCode;
  onBlur?: () => void;
  className?: string;
}

/** Phone box with a searchable country picker (flag + dial code). Ghana is the default and listed first. */
export default function PhoneInput({ value, onChange, id, invalid, lockCountry, onBlur, className = "" }: Props) {
  const t = useT();
  const { locale } = useLocale();
  const init = splitPhone(value, lockCountry ?? DEFAULT_COUNTRY);
  const [country, setCountry] = useState<CountryCode>(lockCountry ?? init.country);
  const [national, setNational] = useState(init.national);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const last = useRef(value);
  const box = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);

  const names = useMemo(() => {
    let dn: Intl.DisplayNames | null = null;
    try { dn = new Intl.DisplayNames([locale, "en"], { type: "region" }); } catch {}
    return (c: CountryCode) => dn?.of(c) ?? c;
  }, [locale]);
  const countries = useMemo(() => orderedCountries(names), [names]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^\+/, "");
    return q ? countries.filter((c) => names(c).toLowerCase().includes(q) || c.toLowerCase() === q || dialCode(c).startsWith(q)) : countries;
  }, [countries, names, query]);

  // Follow outside changes (e.g. details prefilled after sign-in) without fighting the user's typing.
  useEffect(() => {
    if (value === last.current) return;
    last.current = value;
    const s = splitPhone(value, lockCountry ?? DEFAULT_COUNTRY);
    if (value) { setCountry(lockCountry ?? s.country); setNational(s.national); } else setNational("");
  }, [value, lockCountry]);

  useEffect(() => {
    if (!open) return;
    search.current?.focus();
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  const emit = (c: CountryCode, typed: string) => {
    const v = joinPhone(c, typed);
    last.current = v;
    onChange(v);
  };
  const type = (raw: string) => { const pretty = formatTyped(country, raw); setNational(pretty); emit(country, pretty); };
  const pick = (c: CountryCode) => { setCountry(c); setNational(formatTyped(c, national)); emit(c, national); setOpen(false); setQuery(""); };

  return (
    <div ref={box} className={`relative ${className}`}>
      <div className={`flex items-stretch rounded-xl border bg-white transition focus-within:ring-4 ${invalid ? "border-sale focus-within:ring-sale/15" : "border-gray-200 focus-within:border-brand focus-within:ring-brand/20"}`}>
        <button
          type="button"
          disabled={!!lockCountry}
          onClick={() => setOpen((o) => !o)}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`${t("selectCountry")}: ${names(country)} +${dialCode(country)}`}
          className="flex shrink-0 items-center gap-1.5 rounded-s-xl border-e border-gray-200 px-3 text-sm transition enabled:hover:bg-page disabled:cursor-default"
        >
          <span className="text-lg leading-none" aria-hidden>{countryFlag(country)}</span>
          <span className="font-medium text-gray-700">+{dialCode(country)}</span>
          {!lockCountry && <svg viewBox="0 0 24 24" className={`h-3.5 w-3.5 text-gray-400 transition ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="m6 9 6 6 6-6" /></svg>}
        </button>
        <input
          id={id}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          value={national}
          onChange={(e) => type(e.target.value)}
          onBlur={onBlur}
          aria-invalid={invalid || undefined}
          placeholder={examplePhone(country)}
          className="min-w-0 flex-1 bg-transparent px-3 py-3 text-sm outline-none placeholder:text-gray-400"
        />
      </div>

      {open && (
        <div className="absolute start-0 top-full z-50 mt-1 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-xl">
          <div className="border-b p-2">
            <input ref={search} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("phoneSearch")} aria-label={t("phoneSearch")} className="w-full rounded-lg bg-page px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand/40" />
          </div>
          <ul role="listbox" className="max-h-64 overflow-y-auto py-1">
            {shown.length === 0 && <li className="px-4 py-3 text-sm text-gray-500">{t("noCountry")}</li>}
            {shown.map((c, i) => (
              <li key={c} role="option" aria-selected={c === country}>
                <button type="button" onClick={() => pick(c)} className={`flex w-full items-center gap-3 px-3 py-2 text-start text-sm transition hover:bg-brand-light ${c === country ? "bg-brand-light font-semibold" : ""} ${!query && i === 6 ? "border-b border-gray-100" : ""}`}>
                  <span className="text-lg leading-none" aria-hidden>{countryFlag(c)}</span>
                  <span className="min-w-0 flex-1 truncate">{names(c)}</span>
                  <span className="text-gray-400">+{dialCode(c)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
