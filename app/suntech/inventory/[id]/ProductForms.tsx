"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { editProductAction, editSpecsAction, type FormState } from "../../inventory-actions";
import SpecsEditor from "@/components/admin/SpecsEditor";
import { FieldError, FixNotice, btn, input, inputBad, label } from "@/components/admin/ui";
import { LOW_STOCK_DEFAULT } from "@/lib/types";

type Cat = { slug: string; label: string; visible: boolean };

/**
 * Price, stock, low-stock level and category. A mistake comes back marked under the field with everything that was
 * typed still in place; only a clean save reloads the page with the saved values.
 */
export function StockForm({ id, price, oldPrice, left, threshold, category, spinDeal, categories, reasons, editable }: {
  id: string; price: number; oldPrice: number; left: number; threshold?: number; category: string; spinDeal: boolean; categories: Cat[]; reasons: readonly string[]; editable: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(editProductAction, null);
  const v = state?.values, e = state?.errors ?? {};
  const [stock, setStock] = useState(v?.stock ?? String(left));
  const changingStock = stock.trim() !== "" && Number(stock) !== left;
  const field = (k: string) => `${input} ${e[k] ? inputBad : ""}`;
  const aria = (k: string) => (e[k] ? { "aria-invalid": true, "aria-describedby": `${k}-err` } : {});
  return (
    // Re-mounted after each attempt so the fields show exactly what was sent.
    <form key={JSON.stringify(state)} action={action} className="space-y-3">
      <FixNotice errors={state?.errors} />
      <input type="hidden" name="id" value={id} />
      <div className="grid grid-cols-2 gap-3">
        <div><label className={label} htmlFor="price">Price (GH₵)</label><input id="price" name="price" type="number" step="0.01" min="0" defaultValue={v?.price ?? price} disabled={!editable} required className={field("price")} {...aria("price")} /><FieldError id="price-err" msg={e.price} /></div>
        <div><label className={label} htmlFor="oldPrice">Old price (GH₵)</label><input id="oldPrice" name="oldPrice" type="number" step="0.01" min="0" defaultValue={v?.oldPrice ?? oldPrice} placeholder="Optional" disabled={!editable} className={field("oldPrice")} {...aria("oldPrice")} /><FieldError id="oldPrice-err" msg={e.oldPrice} /></div>
        <div><label className={label} htmlFor="stock">Items in stock</label><input id="stock" name="stock" type="number" step="1" min="0" value={stock} onChange={(ev) => setStock(ev.target.value)} disabled={!editable} required className={field("stock")} {...aria("stock")} /><FieldError id="stock-err" msg={e.stock} /></div>
        <div><label className={label} htmlFor="threshold">Low-stock alert at</label><input id="threshold" name="threshold" type="number" step="1" min="0" defaultValue={v?.threshold ?? threshold ?? LOW_STOCK_DEFAULT} disabled={!editable} className={field("threshold")} {...aria("threshold")} /><FieldError id="threshold-err" msg={e.threshold} /></div>
      </div>
      <p className="-mt-1 text-[12px] text-gray-500">A price of 0 shows “Ask for price”. Leave the old price empty if there&apos;s no discount.</p>
      <div>
        <label className={label} htmlFor="category">Category</label>
        <select id="category" name="category" disabled={!editable} defaultValue={v?.category ?? category} className={field("category")} {...aria("category")}>
          {!categories.some((c) => c.slug === category) && <option value={category}>{category}</option>}
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.label}{c.visible ? "" : " (hidden)"}</option>)}
        </select>
        <FieldError id="category-err" msg={e.category} />
        <p className="mt-1 text-[12px] text-gray-500">Where customers find this product. <Link href="/suntech/categories" className="font-semibold underline">Manage categories</Link></p>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="spinDeal" defaultChecked={v ? v.spinDeal === "on" : spinDeal} disabled={!editable} className="mt-1 h-4 w-4 accent-brand" />
        <span><b>Spin &amp; Win deal</b><span className="block text-[12px] text-gray-500">Customers who win on the app&apos;s Spin &amp; Win wheel (after a delivered order of GH₵10,000 or more) get their prize discount on this product.</span></span>
      </label>
      <div>
        <label className={label} htmlFor="reason">Reason for a stock change</label>
        <select id="reason" name="reason" disabled={!editable} defaultValue={v?.reason ?? ""} className={`${field("reason")} ${changingStock && !e.reason ? "!border-brand ring-4 ring-brand/25" : ""}`} {...aria("reason")}>
          <option value="">Not changing stock</option>
          {reasons.map((r) => <option key={r} value={r}>{r[0].toUpperCase() + r.slice(1)}</option>)}
        </select>
        <FieldError id="reason-err" msg={e.reason} />
        <p className="mt-1 text-[12px] text-gray-500">{changingStock && !e.reason ? <b className="text-ink">Stock goes from {left} to {stock}: choose why.</b> : "Required whenever the stock number changes. Every change is logged with your name."}</p>
      </div>
      {editable && <button disabled={pending} className={btn}>{pending ? "Saving…" : "Save changes"}</button>}
    </form>
  );
}

/** Description and specification rows; same keep-what-was-typed behaviour as StockForm. */
export function SpecsForm({ id, description, specs, specNames, editable }: { id: string; description: string; specs: Record<string, string>; specNames: string[]; editable: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(editSpecsAction, null);
  const e = state?.errors ?? {};
  return (
    <form key={JSON.stringify(state)} action={action} className="space-y-4">
      <FixNotice errors={state?.errors} />
      <input type="hidden" name="id" value={id} />
      <div>
        <label className={label} htmlFor="description">Description</label>
        <textarea id="description" name="description" rows={3} maxLength={2000} defaultValue={state?.values.description ?? description} disabled={!editable} className={`${input} ${e.description ? inputBad : ""}`} />
        <FieldError id="description-err" msg={e.description} />
        <p className="mt-1 text-[12px] text-gray-500">The short paragraph under the price on the product page.</p>
      </div>
      <div>
        <span className={label}>Specifications</span>
        <div className={e.specs ? "rounded-2xl p-2 ring-2 ring-red-200" : ""}><SpecsEditor initial={state?.specRows ?? specs} suggestions={specNames} disabled={!editable} /></div>
        <FieldError id="specs-err" msg={e.specs} />
        <p className="mt-2 text-[12px] text-gray-500">Shown as a table on the product page, in this order. Empty rows are skipped.</p>
      </div>
      {editable && <button disabled={pending} className={btn}>{pending ? "Saving…" : "Save specification"}</button>}
    </form>
  );
}
