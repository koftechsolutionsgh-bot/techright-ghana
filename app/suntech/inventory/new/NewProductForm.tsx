"use client";
import { useActionState } from "react";
import { createProductAction, type FormState } from "../../inventory-actions";
import SpecsEditor from "@/components/admin/SpecsEditor";
import { Card, FieldError, FixNotice, btn, input, inputBad, label } from "@/components/admin/ui";
import { LOW_STOCK_DEFAULT } from "@/lib/types";

/** The "Add product" form. Mistakes come back marked under each field with what was typed, so nothing is entered twice. */
export default function NewProductForm({ categories, brands, specNames, initialCategory }: { categories: { slug: string; label: string; visible: boolean }[]; brands: string[]; specNames: string[]; initialCategory?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createProductAction, null);
  const v = state?.values ?? {}, e = state?.errors ?? {};
  const field = (k: string) => `${input} ${e[k] ? inputBad : ""}`;
  const aria = (k: string) => (e[k] ? { "aria-invalid": true, "aria-describedby": `${k}-err` } : {});
  return (
    // Re-mounted after each failed attempt so every field (and the specification rows) shows what was sent.
    <form key={JSON.stringify(state)} action={action} className="space-y-4">
      <FixNotice errors={state?.errors} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card title="Product">
          <div className="space-y-3">
            <div><label className={label} htmlFor="name">Product name</label><input id="name" name="name" required minLength={3} maxLength={200} defaultValue={v.name} placeholder="e.g. HP ProBook 450 G10, Core i5, 8GB RAM, 512GB SSD" className={field("name")} {...aria("name")} /><FieldError id="name-err" msg={e.name} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className={label} htmlFor="brand">Brand</label><input id="brand" name="brand" list="brand-names" maxLength={60} defaultValue={v.brand} placeholder="e.g. HP" className={field("brand")} {...aria("brand")} /><datalist id="brand-names">{brands.map((b) => <option key={b} value={b} />)}</datalist><FieldError id="brand-err" msg={e.brand} /></div>
              <div><label className={label} htmlFor="category">Category</label>
                <select id="category" name="category" required defaultValue={v.category ?? initialCategory ?? ""} className={field("category")} {...aria("category")}>
                  <option value="" disabled>Choose…</option>
                  {categories.map((c) => <option key={c.slug} value={c.slug}>{c.label}{c.visible ? "" : " (hidden)"}</option>)}
                </select>
                <FieldError id="category-err" msg={e.category} />
              </div>
            </div>
            <div>
              <label className={label} htmlFor="description">Description</label>
              <textarea id="description" name="description" rows={3} maxLength={2000} defaultValue={v.description} className={field("description")} {...aria("description")} />
              <FieldError id="description-err" msg={e.description} />
              <p className="mt-1 text-[12px] text-gray-500">The short paragraph under the price on the product page.</p>
            </div>
          </div>
        </Card>
        <Card title="Price and stock">
          <div className="grid grid-cols-2 gap-3">
            <div><label className={label} htmlFor="price">Price (GH₵)</label><input id="price" name="price" type="number" step="0.01" min="0" required defaultValue={v.price} className={field("price")} {...aria("price")} /><FieldError id="price-err" msg={e.price} /></div>
            <div><label className={label} htmlFor="oldPrice">Old price (GH₵)</label><input id="oldPrice" name="oldPrice" type="number" step="0.01" min="0" defaultValue={v.oldPrice} placeholder="Optional" className={field("oldPrice")} {...aria("oldPrice")} /><FieldError id="oldPrice-err" msg={e.oldPrice} /></div>
            <div><label className={label} htmlFor="stock">Items in stock</label><input id="stock" name="stock" type="number" step="1" min="0" required defaultValue={v.stock ?? "0"} className={field("stock")} {...aria("stock")} /><FieldError id="stock-err" msg={e.stock} /></div>
            <div><label className={label} htmlFor="threshold">Low-stock alert at</label><input id="threshold" name="threshold" type="number" step="1" min="0" defaultValue={v.threshold ?? String(LOW_STOCK_DEFAULT)} className={field("threshold")} {...aria("threshold")} /><FieldError id="threshold-err" msg={e.threshold} /></div>
          </div>
          <ul className="mt-3 space-y-1 text-[12px] text-gray-500">
            <li>A price of 0 shows “Ask for price” to customers.</li>
            <li>Set an old price above the price to show a discount.</li>
            <li>Low-stock alert at 0 means you&apos;re only alerted when it sells out.</li>
            <li>The opening stock is recorded in the stock history with your name.</li>
          </ul>
        </Card>
        <Card title="Specification" className="lg:col-span-2">
          <div className={e.specs ? "rounded-2xl p-2 ring-2 ring-red-200" : ""}><SpecsEditor initial={state?.specRows ?? {}} suggestions={specNames} /></div>
          <FieldError id="specs-err" msg={e.specs} />
          <p className="mt-2 text-[12px] text-gray-500">Optional. Shown as a table on the product page. Empty rows are skipped.</p>
        </Card>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className={btn}>{pending ? "Adding…" : "Add product"}</button>
        <span className="text-[12px] text-gray-500">Next you&apos;ll add its pictures.</span>
      </div>
    </form>
  );
}
