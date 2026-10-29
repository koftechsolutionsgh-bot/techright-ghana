import Link from "next/link";
import { notFound } from "next/navigation";
import { getCatalogue } from "@/lib/db";
import { listMoves } from "@/lib/inventory";
import { listCategories } from "@/lib/categoryStore";
import { MAX_PER_PRODUCT, UPLOAD_URL } from "@/lib/uploads";
import { requireStaff } from "@/lib/admin/session";
import { can, STOCK_REASONS } from "@/lib/admin/perms";
import { Card, Notice, PageHeader, btn, btnDanger, btnGhost, input, label, money, one, when } from "@/components/admin/ui";
import { editProductAction, editSpecsAction } from "../../inventory-actions";
import SpecsEditor from "@/components/admin/SpecsEditor";
import { imageOpAction, uploadImagesAction } from "../../image-actions";
import { ExternalIcon, ImageIcon, TrashIcon, UploadIcon } from "@/components/admin/Icons";
import { deleteProductAction } from "../../delete-actions";
import { listOrders } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function ProductEdit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const staff = await requireStaff("inventory.view");
  const { id } = await params;
  const sp = await searchParams;
  const { products, source } = await getCatalogue();
  const p = products.find((x) => x.id === id);
  if (!p) notFound();
  const moves = await listMoves(id, 30);
  const cats = await listCategories();
  const images = p.images ?? [];
  const canDelete = can(staff.role, "inventory.delete") && source !== "wc";
  const openOrders = canDelete ? (await listOrders()).filter((o) => o.status !== "delivered" && o.status !== "cancelled" && o.lines.some((l) => l.id === p.id)).length : 0;
  const editable = can(staff.role, "inventory.edit") && source !== "wc";
  const dis = !editable;
  // Names already used across the catalogue, most common first, so staff reuse "Memory" rather than inventing "RAM size".
  const nameCount = new Map<string, number>();
  for (const x of products) for (const k of Object.keys(x.specs ?? {})) nameCount.set(k, (nameCount.get(k) ?? 0) + 1);
  const specNames = [...new Set([...[...nameCount].sort((a, b) => b[1] - a[1]).map(([k]) => k), "Processor", "Memory", "Storage", "Display", "Graphics", "Operating system", "Battery", "Ports", "Weight", "Colour", "Warranty"])];

  return (
    <div className="space-y-4">
      <Link href="/admin/inventory" className="text-sm font-semibold text-gray-500 hover:text-ink">← Inventory</Link>
      <PageHeader title={p.name} sub={`${p.brand} · ${cats.find((c) => c.slug === p.category)?.label ?? p.category}`} right={<a href={`/product/${p.slug}`} target="_blank" rel="noopener noreferrer" className={`${btn} !bg-white !text-ink !shadow-none ring-1 ring-black/10 hover:!bg-gray-50 hover:!text-ink`}><ExternalIcon className="h-4 w-4" />View on live shop</a>} />
      <Notice ok={one(sp.ok)} err={one(sp.err)} />
      {source === "wc" && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">This product lives in WooCommerce. Edit it there.</p>}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card title="Price and stock">
          <form action={editProductAction} className="space-y-3">
            <input type="hidden" name="id" value={p.id} />
            <div className="grid grid-cols-2 gap-3">
              <div><label className={label} htmlFor="price">Price (GH₵)</label><input id="price" name="price" type="number" step="0.01" min="0.01" defaultValue={p.price} disabled={dis} required className={input} /></div>
              <div><label className={label} htmlFor="oldPrice">Old price (GH₵)</label><input id="oldPrice" name="oldPrice" type="number" step="0.01" min="0.01" defaultValue={p.oldPrice} disabled={dis} required className={input} /></div>
              <div><label className={label} htmlFor="stock">Items in stock</label><input id="stock" name="stock" type="number" step="1" min="0" defaultValue={p.left} disabled={dis} required className={input} /></div>
              <div><label className={label} htmlFor="threshold">Low-stock alert at</label><input id="threshold" name="threshold" type="number" step="1" min="0" defaultValue={p.lowStockThreshold ?? 5} disabled={dis} required className={input} /></div>
            </div>
            <div>
              <label className={label} htmlFor="category">Category</label>
              <select id="category" name="category" disabled={dis} defaultValue={p.category} className={input}>
                {!cats.some((c) => c.slug === p.category) && <option value={p.category}>{p.category}</option>}
                {cats.map((c) => <option key={c.slug} value={c.slug}>{c.label}{c.visible ? "" : " (hidden)"}</option>)}
              </select>
              <p className="mt-1 text-[12px] text-gray-500">Where customers find this product. <Link href="/admin/categories" className="font-semibold underline">Manage categories</Link></p>
            </div>
            <div>
              <label className={label} htmlFor="reason">Reason for a stock change</label>
              <select id="reason" name="reason" disabled={dis} className={input} defaultValue="">
                <option value="">Not changing stock</option>
                {STOCK_REASONS.map((r) => <option key={r} value={r}>{r[0].toUpperCase() + r.slice(1)}</option>)}
              </select>
              <p className="mt-1 text-[12px] text-gray-500">Required whenever the stock number changes. Every change is logged with your name.</p>
            </div>
            {editable && <button className={btn}>Save changes</button>}
          </form>
          <p className="mt-3 text-[12px] text-gray-500">Customers see {money(p.price)} and "{p.left} left" now.</p>
        </Card>
        <Card title="Pictures" className="order-last lg:col-span-2" action={<span className="text-[12px] font-semibold text-gray-500">{images.length} of {MAX_PER_PRODUCT}</span>}>
          <div id="pictures" className="scroll-mt-24" />
          {images.length === 0 ? (
            <div className="grid place-items-center rounded-2xl bg-gray-50 px-4 py-8 text-center text-sm text-gray-500"><ImageIcon className="mb-2 h-8 w-8 text-gray-400" />No pictures yet. Customers see a drawing of the product until you add one.</div>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {images.map((src, i) => (
                <li key={src} className="overflow-hidden rounded-2xl bg-gray-50 ring-1 ring-black/5">
                  <div className="relative grid aspect-square place-items-center bg-white p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt={`${p.name}, picture ${i + 1}`} className="max-h-full max-w-full object-contain" />
                    {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-ink">MAIN</span>}
                  </div>
                  {editable && (
                    <div className="flex gap-1.5 p-2">
                      {i !== 0 && <form action={imageOpAction} className="flex-1"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="url" value={src} /><input type="hidden" name="op" value="main" /><button className={`${btnGhost} w-full !px-2 !py-1.5 text-[12px]`}>Make main</button></form>}
                      <form action={imageOpAction} className="flex-1"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="url" value={src} /><input type="hidden" name="op" value="remove" /><button className={`${btnDanger} w-full !px-2 !py-1.5 text-[12px]`}>Remove</button></form>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          {editable && images.length < MAX_PER_PRODUCT && (
            <form action={uploadImagesAction} encType="multipart/form-data" className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border-2 border-dashed border-gray-200 p-4">
              <input type="hidden" name="id" value={p.id} />
              <UploadIcon className="h-6 w-6 text-gray-400" />
              <label className="min-w-0 flex-1 text-sm"><span className="sr-only">Choose pictures</span>
                <input type="file" name="files" accept="image/jpeg,image/png,image/webp" multiple required className="block w-full text-[13px] text-gray-600 file:mr-3 file:rounded-full file:border-0 file:bg-ink file:px-4 file:py-2 file:text-[13px] file:font-semibold file:text-white" />
                <span className="mt-1 block text-[12px] text-gray-500">JPG, PNG or WebP, up to 3 MB each, 3 at a time. The first picture is the main one.</span>
              </label>
              <button className={btn}>Upload</button>
            </form>
          )}
          {source === "wc" && <p className="mt-3 text-[12px] text-gray-500">Pictures are managed in WooCommerce for this shop.</p>}
        </Card>
        <Card title="Product specification" className="lg:order-1 lg:col-span-2" action={<span className="text-[12px] font-semibold text-gray-500">{Object.keys(p.specs ?? {}).length} rows</span>}>
          <div id="specs" className="scroll-mt-24" />
          <form action={editSpecsAction} className="space-y-4">
            <input type="hidden" name="id" value={p.id} />
            <div>
              <label className={label} htmlFor="description">Description</label>
              <textarea id="description" name="description" rows={3} maxLength={2000} defaultValue={p.description} disabled={dis} className={input} />
              <p className="mt-1 text-[12px] text-gray-500">The short paragraph under the price on the product page.</p>
            </div>
            <div>
              <span className={label}>Specifications</span>
              <SpecsEditor initial={p.specs ?? {}} suggestions={specNames} disabled={dis} />
              <p className="mt-2 text-[12px] text-gray-500">Shown as a table on the product page, in this order. Empty rows are skipped.</p>
            </div>
            {editable && <button className={btn}>Save specification</button>}
          </form>
        </Card>
        <Card title="Stock history">
          {moves.length === 0 ? <p className="text-sm text-gray-500">No stock changes recorded yet.</p> : (
            <ul className="divide-y divide-gray-100 text-sm">
              {moves.map((m) => (
                <li key={m.id} className="flex items-start justify-between gap-3 py-2">
                  <span><b>{m.reason.replaceAll("_", " ")}</b>{m.ref ? <span className="text-gray-500"> · {m.ref}</span> : null}<br /><span className="text-[12px] text-gray-500">{when(m.createdAt)}{m.actor ? ` · ${m.actor}` : ""}</span></span>
                  <span className="shrink-0 text-right"><b className={m.delta < 0 ? "text-red-600" : "text-green-700"}>{m.delta > 0 ? "+" : ""}{m.delta}</b><br /><span className="text-[12px] text-gray-500">now {m.qtyAfter}</span></span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {canDelete && (
        <Card title="Delete this product" className="ring-2 !ring-red-100">
          <form action={deleteProductAction} className="space-y-3">
            <input type="hidden" name="id" value={p.id} />
            <p className="text-sm text-gray-600">Removes it from the shop straight away, along with any pictures you uploaded. Orders already placed keep their own record of what was bought. A copy is saved in the audit log.</p>
            {openOrders > 0 && <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm font-medium text-amber-900 ring-1 ring-amber-100">{openOrders} order{openOrders === 1 ? " that includes" : "s that include"} this product {openOrders === 1 ? "is" : "are"} still open. They will still go through, but you may want to finish them first.</p>}
            <label className="flex items-start gap-2.5 text-sm font-medium"><input type="checkbox" name="confirm" required className="mt-0.5 h-4 w-4 accent-red-600" />I understand this product will be removed from the shop.</label>
            <button className={btnDanger}><TrashIcon className="h-4 w-4" />Delete product</button>
          </form>
        </Card>
      )}
    </div>
  );
}
