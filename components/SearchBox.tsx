"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Search, Chevron } from "./Icons";
import { catName } from "@/lib/categories";
import { deptName, groupByDept } from "@/lib/departments";
import { useCategories } from "./CategoriesProvider";
import { formatGHS } from "@/lib/format";
import type { Product } from "@/lib/types";
import ProductVisual from "./ProductVisual";
import { useT } from "./I18n";
import VoiceSearch from "./VoiceSearch";

/** `voice` shows the microphone (only when Khaya is set up on the server). */
export default function SearchBox({ voice = false }: { voice?: boolean }) {
  const router = useRouter();
  const t = useT();
  const categories = useCategories();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (q.trim().length < 2) { setResults([]); return; }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((d) => { setResults(d.products ?? []); setOpen(true); })
        .catch(() => {});
    }, 200);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q]);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setOpen(false);
    router.push(`/search?q=${encodeURIComponent(q)}${cat ? `&cat=${cat}` : ""}`);
  };

  return (
    <form ref={box} onSubmit={submit} role="search" className="relative flex w-full items-stretch rounded-full bg-white p-1 text-ink ring-2 ring-transparent focus-within:ring-brand">
      <label className="relative hidden shrink-0 items-center border-r border-gray-200 pl-2 sm:flex">
        <span className="sr-only">{t("categories")}</span>
        <select value={cat} onChange={(e) => setCat(e.target.value)} className="h-full appearance-none bg-transparent py-2 pl-3 pr-7 text-[13px] text-gray-700 outline-none">
          <option value="">{t("allCategoriesOpt")}</option>
          {groupByDept(categories).map(({ dept, cats }) => (
            <optgroup key={dept.slug} label={deptName(dept, t)}>
              {cats.map((c) => <option key={c.slug} value={c.slug}>{catName(c.slug, c.label, t)}</option>)}
            </optgroup>
          ))}
        </select>
        <Chevron className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-gray-500" />
      </label>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => results.length && setOpen(true)}
        placeholder={t("searchPlaceholder")}
        aria-label={t("search")}
        className="min-w-0 flex-1 bg-transparent px-4 py-2 text-sm outline-none"
      />
      {voice && <VoiceSearch onOpen={() => setOpen(false)} />}
      <button type="submit" className="flex items-center gap-1 rounded-full bg-brand px-4 text-sm font-bold text-ink transition hover:bg-ink hover:text-brand sm:px-6">
        <Search className="h-4 w-4 sm:hidden" /><span className="hidden sm:inline">{t("search")}</span>
      </button>
      {open && q.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-xl">
          {results.length === 0 ? (
            <div className="px-4 py-3 text-sm text-gray-500">{t("noMatchesFor", { q })}</div>
          ) : (
            <>
              {results.map((p) => (
                <Link key={p.id} href={`/product/${p.slug}`} onClick={() => setOpen(false)} className="flex items-center gap-3 px-3 py-2 hover:bg-page">
                  <ProductVisual image={p.images?.[0]} art={p.art} color={p.color} className="h-10 w-12 shrink-0" pad="p-0" />
                  <span className="min-w-0 flex-1 truncate text-[13px]">{p.name}</span>
                  <span className="text-[13px] font-semibold text-navy">{p.price > 0 ? formatGHS(p.price) : t("askPrice")}</span>
                </Link>
              ))}
              <Link href={`/search?q=${encodeURIComponent(q)}`} onClick={() => setOpen(false)} className="block border-t px-4 py-2 text-center text-[13px] font-semibold text-brand-dark hover:bg-page">
                {t("seeAllResults")}
              </Link>
            </>
          )}
        </div>
      )}
    </form>
  );
}
