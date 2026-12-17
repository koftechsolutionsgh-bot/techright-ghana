import Link from "next/link";
import { getCatalogue } from "@/lib/db";
import { listCategories } from "@/lib/categoryStore";
import { requireStaff } from "@/lib/admin/session";
import { Card, Notice, PageHeader, Progress, btn, btnDanger, input, label, money, one } from "@/components/admin/ui";
import { ExternalIcon, SearchIcon, TrashIcon } from "@/components/admin/Icons";
import { can } from "@/lib/admin/perms";
import { LOW_STOCK_DEFAULT } from "@/lib/types";
import { bulkProductsAction } from "../delete-actions";
import { fillPricesAction } from "../inventory-actions";
import PRICE_LIST from "@/lib/priceLists/2026-11-01.json";

export const dynamic = "force-dynamic";

export default async function InventoryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const staff = await requireStaff("inventory.view");
  const sp = await searchParams;
  const view = ["in", "low"].includes(one(sp.view) ?? "") ? one(sp.view) : undefined; // in: has stock, low: at or under its alert level
  const onlyLow = view === "low", onlyIn = view === "in";
  const cat = one(sp.cat) ?? "";
  const q = (one(sp.q) ?? "").trim().toLowerCase();
  const [{ products, source }, cats] = await Promise.all([getCatalogue(), listCategories()]);
  const catLabel = (slug: string) => cats.find((c) => c.slug === slug)?.label ?? slug;
  const inCat = (slug: string) => products.filter((p) => p.category === slug).length;
  const qs = (o: { view?: string; cat?: string; q?: string }) => { const u = new URLSearchParams(); if (o.view) u.set("view", o.view); if (o.cat) u.set("cat", o.cat); if (o.q) u.set("q", o.q); const s = u.toString(); return `/suntech/inventory${s ? `?${s}` : ""}`; };
  const isLow = (p: { left: number; lowStockThreshold?: number }) => p.left <= (p.lowStockThreshold ?? LOW_STOCK_DEFAULT);
  const listPrices = PRICE_LIST.prices as Record<string, number>;
  const toPrice = products.filter((p) => !(p.price > 0) && listPrices[p.id] > 0).length;
  const rows = products
    .filter((p) => (!onlyLow || isLow(p)) && (!onlyIn || p.left > 0) && (!cat || p.category === cat) && (!q || `${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(q)))
    .sort((a, b) => Number(isLow(b)) - Number(isLow(a)) || a.left - b.left);

  return (
    <div className="space-y-4">
      <PageHeader title="Stock" sub={`${products.length} products. Low items are listed first.`} right={
        <div className="flex flex-wrap items-center gap-2">
          <a href="/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold ring-1 ring-black/10 transition hover:-translate-y-0.5 hover:bg-gray-50"><ExternalIcon className="h-4 w-4" />Open the live shop</a>
          {can(staff, "inventory.edit") && source !== "wc" && <Link href={`/suntech/inventory/new${cat ? `?cat=${encodeURIComponent(cat)}` : ""}`} className={btn}><span aria-hidden="true" className="-ms-0.5 text-lg leading-none">+</span>Add product</Link>}
        </div>
      } />
      <Notice ok={one(sp.ok)} err={one(sp.err)} />
      {source === "wc" && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">Products and stock are managed in WooCommerce right now, so editing is switched off here.</p>}
      {can(staff, "inventory.edit") && source !== "wc" && toPrice > 0 && (
        <form action={fillPricesAction} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-brand-light px-4 py-3 ring-1 ring-brand/30">
          <p className="text-sm text-ink"><b>{PRICE_LIST.title}:</b> {toPrice} product{toPrice === 1 ? "" : "s"} still showing “Ask for price” {toPrice === 1 ? "has a price" : "have prices"} on it ({PRICE_LIST.note.split(".")[0]}). Prices you&apos;ve already set won&apos;t change.</p>
          <button className={btn}>Fill in {toPrice} price{toPrice === 1 ? "" : "s"}</button>
        </form>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Link href={qs({ cat })} className={`rounded-full px-4 py-2 text-[13px] font-semibold ring-1 transition hover:-translate-y-0.5 ${!view ? "bg-ink text-white shadow-lg shadow-ink/20 ring-ink" : "bg-white ring-black/10"}`}>All products <span className={`ml-1 rounded-full px-1.5 py-0.5 text-[11px] ${!view ? "bg-white/20" : "bg-gray-100 text-gray-600"}`}>{products.length}</span></Link>
        <Link href={qs({ view: "in", cat })} className={`rounded-full px-4 py-2 text-[13px] font-semibold ring-1 transition hover:-translate-y-0.5 ${onlyIn ? "bg-ink text-white shadow-lg shadow-ink/20 ring-ink" : "bg-white ring-black/10"}`}>In stock <span className={`ml-1 rounded-full px-1.5 py-0.5 text-[11px] ${onlyIn ? "bg-white/20" : "bg-emerald-100 text-emerald-700"}`}>{products.filter((p) => p.left > 0).length}</span></Link>
        <Link href={qs({ view: "low", cat })} className={`rounded-full px-4 py-2 text-[13px] font-semibold ring-1 transition hover:-translate-y-0.5 ${onlyLow ? "bg-ink text-white shadow-lg shadow-ink/20 ring-ink" : "bg-white ring-black/10"}`}>Low stock <span className={`ml-1 rounded-full px-1.5 py-0.5 text-[11px] ${onlyLow ? "bg-white/20" : "bg-amber-100 text-amber-800"}`}>{products.filter(isLow).length}</span></Link>
        <form className="relative ml-auto"><SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><input name="q" defaultValue={q} placeholder="Search products" className="rounded-full border border-gray-200 bg-white py-2 pl-10 pr-4 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/25" />{view && <input type="hidden" name="view" value={view} />}{cat && <input type="hidden" name="cat" value={cat} />}</form>
      </div>
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" aria-label="Filter by category">
        <Link href={qs({ view, q })} className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold ring-1 transition ${!cat ? "bg-brand text-ink ring-brand" : "bg-white text-gray-600 ring-black/10 hover:bg-gray-50"}`}>All categories</Link>
        {cats.filter((c) => inCat(c.slug) > 0 || c.slug === cat).map((c) => (
          <Link key={c.slug} href={qs({ view, cat: c.slug, q })} className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold ring-1 transition ${cat === c.slug ? "bg-brand text-ink ring-brand" : "bg-white text-gray-600 ring-black/10 hover:bg-gray-50"}`}>{c.label} <span className="opacity-60">{inCat(c.slug)}</span></Link>
        ))}
      </div>
      <Card>
        <ul className="divide-y divide-gray-100">
          {rows.map((p) => (
            <li key={p.id} className="flex items-center gap-1">
              <Link href={`/suntech/inventory/${p.id}`} className="flex min-w-0 flex-1 items-center gap-3.5 rounded-2xl px-2 py-3 transition hover:bg-gray-50">
                <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-base font-extrabold ${p.left === 0 ? "bg-red-100 text-red-600" : isLow(p) ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}`}>{p.name[0]}</span>
                <span className="min-w-0 flex-1 text-sm"><b className="block truncate">{p.flash && <span className="mr-2 rounded bg-sale px-1.5 py-0.5 text-[10px] font-bold text-white">FLASH</span>}{p.name}</b><span className="mb-1.5 block text-[12px] text-gray-500">{p.brand} · {catLabel(p.category)}</span><Progress value={(p.left / Math.max(p.stockTotal, 1)) * 100} tone={p.left === 0 ? "out" : isLow(p) ? "low" : "ok"} /></span>
                <span className="w-28 shrink-0 text-right"><b className="block text-sm tabular-nums">{money(p.price)}</b><span className={`text-[12px] font-bold ${p.left === 0 ? "text-red-600" : isLow(p) ? "text-amber-700" : "text-emerald-700"}`}>{p.left === 0 ? "Sold out" : `${p.left} left`}</span></span>
              </Link>
              <a href={`/product/${p.slug}`} target="_blank" rel="noopener noreferrer" title="View on the live shop" aria-label={`View ${p.name} on the live shop`} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-ink"><ExternalIcon className="h-[18px] w-[18px]" /></a>
            </li>
          ))}
          {rows.length === 0 && <li className="py-6 text-center text-sm text-gray-500">No products match.</li>}
        </ul>
      </Card>

      {can(staff, "inventory.bulkdelete") && source !== "wc" && (
        <Card title="Danger zone" className="ring-2 !ring-red-100">
          <p className="mb-4 text-sm text-gray-600">Only the Owner sees this. Deleted products disappear from the shop at once. Orders already placed keep their own record. A copy of everything deleted is saved in the audit log.</p>
          <div className="grid gap-4 md:grid-cols-2">
            <form action={bulkProductsAction} className="space-y-3 rounded-2xl bg-red-50/50 p-4 ring-1 ring-red-100">
              <h3 className="text-sm font-bold">Delete all products in one category</h3>
              <div><label className={label} htmlFor="scope">Category</label>
                <select id="scope" name="scope" required defaultValue="" className={input}><option value="" disabled>Choose a category…</option>{cats.filter((c) => inCat(c.slug) > 0).map((c) => <option key={c.slug} value={`cat:${c.slug}`}>{c.label} ({inCat(c.slug)})</option>)}</select></div>
              <div><label className={label} htmlFor="phrase1">Type DELETE to confirm</label><input id="phrase1" name="phrase" autoComplete="off" required className={input} /></div>
              <button className={btnDanger}><TrashIcon className="h-4 w-4" />Delete that category&apos;s products</button>
            </form>
            <form action={bulkProductsAction} className="space-y-3 rounded-2xl bg-red-50/50 p-4 ring-1 ring-red-100">
              <h3 className="text-sm font-bold">Delete ALL {products.length} products (every category)</h3>
              <input type="hidden" name="scope" value="all" />
              <p className="text-[13px] text-gray-600">Empties the whole shop. Categories stay, so you can start adding products again.</p>
              <div><label className={label} htmlFor="phrase2">Type DELETE ALL to confirm</label><input id="phrase2" name="phrase" autoComplete="off" required className={input} /></div>
              <button className={btnDanger}><TrashIcon className="h-4 w-4" />Delete every product</button>
            </form>
          </div>
        </Card>
      )}
    </div>
  );
}
