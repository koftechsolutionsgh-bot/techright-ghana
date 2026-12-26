"use client";
import { startTransition, useActionState, useEffect, useState } from "react";
import { askPricesAction, raisePricesAction, undoPricesAction, type PriceState } from "../price-actions";
import { Card, btn, btnGhost, input, label as labelCls, money, when } from "@/components/admin/ui";
import type { Advice, CategoryPrices } from "@/lib/priceAdvice";
import { DEFAULT_RISE, MAX_RISE, MIN_RISE, raisedPrice } from "@/lib/priceMath";

interface Props { categories: CategoryPrices[]; advice: Advice | null; canEdit: boolean; aiOn: boolean; last: { at: string; by: string; label: string; count: number } | null }

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-GH")} ${n === 1 ? one : many}`;

function Result({ state }: { state: PriceState }) {
  if (!state) return null;
  const bad = "err" in state;
  return <p role={bad ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-sm font-medium ${bad ? "bg-red-50 text-red-700" : "bg-green-50 text-green-800"}`}>{bad ? state.err : state.ok}</p>;
}

/** Submits without React's automatic form reset, which would untick boxes when the server asks for a fix. */
const send = (action: (f: FormData) => void) => (e: React.FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const data = new FormData(e.currentTarget);
  startTransition(() => action(data));
};

export default function PriceList({ categories, advice, canEdit, aiOn, last }: Props) {
  const [asked, ask, asking] = useActionState<PriceState, FormData>(askPricesAction, null);
  const [raised, raise, raising] = useActionState<PriceState, FormData>(raisePricesAction, null);
  const [undone, undo, undoing] = useActionState<PriceState, FormData>(undoPricesAction, null);
  const [ticked, setTicked] = useState<string[]>([]);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [sure, setSure] = useState(false);

  // After a rise or fresh advice, start with a clean list.
  useEffect(() => { if (raised && "ok" in raised) { setTicked([]); setTyped({}); setSure(false); } }, [raised]);
  useEffect(() => { if (asked && "ok" in asked) { setTicked([]); setTyped({}); setSure(false); } }, [asked]);

  // Advice is spent once the category has gone up after it was given.
  const adviceFor = (c: CategoryPrices) => (advice && Object.hasOwn(advice.items, c.slug) && !(c.raised && c.raised.at > advice.at) ? advice.items[c.slug] : undefined);
  const percentOf = (c: CategoryPrices) => typed[c.slug] ?? String(adviceFor(c)?.percent || DEFAULT_RISE);
  const valid = (s: string) => s !== "" && Number(s) >= MIN_RISE && Number(s) <= MAX_RISE;
  const suggested = categories.filter((c) => adviceFor(c)?.up);
  const rows = [...suggested, ...categories.filter((c) => !suggested.includes(c))];
  const picked = categories.filter((c) => ticked.includes(c.slug));
  const count = picked.reduce((n, c) => n + c.products.length, 0);
  const ready = picked.length > 0 && picked.every((c) => valid(percentOf(c)));
  const toggle = (slug: string) => { setSure(false); setTicked((t) => (t.includes(slug) ? t.filter((x) => x !== slug) : [...t, slug])); };

  return (
    <div className="space-y-4">
      <Card title="What the AI says">
        {advice ? (
          <div className="text-sm">
            <p className="font-semibold">{advice.summary || `${plural(suggested.length, "category", "categories")} suggested to go up.`}</p>
            <p className="mt-1 text-[12px] text-gray-500">Asked by {advice.by}, {when(advice.at)}{advice.note && <> · Note: &ldquo;{advice.note}&rdquo;</>}</p>
          </div>
        ) : <p className="text-sm text-gray-500">Nobody has asked the AI yet.</p>}
        {canEdit && (
          <form onSubmit={send(ask)} className="mt-4 space-y-3">
            <div>
              <label className={labelCls} htmlFor="note">Anything the AI should know? (optional)</label>
              <input id="note" name="note" maxLength={500} placeholder="e.g. The supplier raised HP toner prices by 8%" className={input} />
              <p className="mt-1 text-[12px] text-gray-500">The AI doesn&apos;t know the dollar rate, supplier costs or other shops&apos; prices unless you write them here. Category totals and this note go to Google Gemini, so don&apos;t write customer details.</p>
            </div>
            <button disabled={asking || !aiOn} className={btn}>{asking ? "Asking the AI…" : advice ? "Ask the AI again" : "Ask the AI"}</button>
            {!aiOn && <p className="text-[13px] text-amber-800">The AI isn&apos;t set up on this server (GEMINI_API_KEY is missing). You can still pick categories yourself below.</p>}
            <Result state={asked} />
          </form>
        )}
      </Card>

      {last && (
        <Card title="Last price rise">
          <form onSubmit={send(undo)} className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <input type="hidden" name="at" value={last.at} />
            <span className="min-w-0"><b>{last.label}</b><span className="block text-[12px] text-gray-500">{plural(last.count, "product")} · {last.by}, {when(last.at)}</span></span>
            {canEdit && <button disabled={undoing || raising} className={btnGhost}>{undoing ? "Undoing…" : "Undo this rise"}</button>}
          </form>
        </Card>
      )}
      <Result state={undone} />

      <form noValidate onSubmit={send(raise)} className="space-y-4">
        <Card title="Categories" action={canEdit && suggested.length > 0 ? <button type="button" onClick={() => { setSure(false); setTicked(suggested.map((c) => c.slug)); }} className={`${btnGhost} !px-3.5 !py-1.5 text-[13px]`}>Tick the AI&apos;s picks</button> : undefined}>
          <ul className="divide-y divide-gray-100">
            {rows.map((c) => {
              const a = adviceFor(c), on = ticked.includes(c.slug), pct = percentOf(c), good = valid(pct);
              const showNew = good && (canEdit || !!a?.up);
              return (
                <li key={c.slug} className="py-4">
                  <div className="flex items-start gap-3">
                    {canEdit && <input type="checkbox" name="slug" value={c.slug} checked={on} onChange={() => toggle(c.slug)} aria-label={`Raise ${c.label}`} className="mt-1 h-5 w-5 shrink-0 accent-brand" />}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <b className="text-[15px]">{c.label}</b>
                        {a && <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-bold ${a.up ? "bg-amber-100 text-amber-900" : "bg-gray-100 text-gray-600"}`}>{a.up ? `Go up ${a.percent}%` : "Keep"}</span>}
                      </div>
                      {a?.reason && <p className="mt-0.5 text-sm text-gray-700">{a.reason}</p>}
                      <p className="mt-0.5 text-[12px] text-gray-500">
                        {c.stock.toLocaleString("en-GH")} in stock{c.soldOut > 0 && ` · ${plural(c.soldOut, "product")} sold out`} · {c.sold} sold in 30 days ({c.soldBefore} in the 30 before){c.raised && ` · Raised ${c.raised.percent}% on ${when(c.raised.at)}`}
                      </p>
                      <details className="mt-1.5 text-sm">
                        <summary className="w-fit cursor-pointer text-[13px] font-semibold text-gray-600 hover:text-ink">{showNew ? "Price list" : "Current prices"} ({plural(c.products.length, "product")})</summary>
                        <ul className="mt-2 max-h-80 divide-y divide-gray-100 overflow-y-auto rounded-xl ring-1 ring-black/5">
                          {c.products.map((p) => (
                            <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-x-4 px-3 py-2">
                              <span className="min-w-0 flex-1 basis-48">{p.name}</span>
                              <span className="shrink-0 tabular-nums text-gray-500">{money(p.price)}{showNew && <> → <b className="text-ink">{money(raisedPrice(p.price, Number(pct)))}</b></>}</span>
                            </li>
                          ))}
                        </ul>
                      </details>
                    </div>
                    {canEdit && (
                      <span className="flex shrink-0 items-center gap-1.5 text-sm">
                        <input type="number" name={`percent:${c.slug}`} value={pct} min={MIN_RISE} max={MAX_RISE} step="0.5" onChange={(e) => { setSure(false); setTyped((t) => ({ ...t, [c.slug]: e.target.value })); }}
                          aria-label={`Percent to raise ${c.label}`} aria-invalid={!good} className={`${input} !w-20 !px-2.5 !py-2 text-right`} />%
                        <input type="hidden" name={`stamp:${c.slug}`} value={c.stamp} />
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
            {rows.length === 0 && <li className="py-6 text-center text-sm text-gray-500">No product has a price yet. Add prices on the Stock page first.</li>}
          </ul>
        </Card>

        {canEdit && rows.length > 0 && (
          <Card title="Apply">
            <div className="space-y-3">
              <p className="text-sm">{picked.length ? <><b>{plural(picked.length, "category", "categories")}, {plural(count, "product")}</b> will go up: {picked.map((c) => `${c.label} +${percentOf(c)}%`).join(", ")}.</> : "Tick the categories that should go up."}</p>
              <label className="flex items-start gap-2.5 text-sm"><input type="checkbox" name="confirm" value="yes" checked={sure} disabled={!ready} onChange={(e) => setSure(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand" /><span>Yes, change these prices in the shop. Customers see them straight away.</span></label>
              <button disabled={!ready || !sure || raising || undoing} className={btn}>{raising ? "Raising prices…" : "Raise prices"}</button>
              <p className="text-[12px] text-gray-500">New prices are rounded up to a tidy amount. Products showing &ldquo;Ask for price&rdquo; and gift cards are left out. Orders already placed keep their price.</p>
            </div>
          </Card>
        )}
        <Result state={raised} />
      </form>
    </div>
  );
}
