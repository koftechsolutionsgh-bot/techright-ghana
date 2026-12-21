"use client";
import { useActionState, useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import { sendPicksAction, type PicksState } from "../recommend-actions";
import { btn, btnGhost, input, label, money } from "@/components/admin/ui";

interface Option { id: string; name: string; price: number; left: number; category: string }

function SendButtons({ audience, canSend }: { audience: number; canSend: boolean }) {
  const { pending } = useFormStatus();
  return (
    <div className="flex flex-wrap gap-2">
      <button name="mode" value="test" disabled={pending || !canSend} className={btnGhost}>{pending ? "Sending…" : "Send a test to me"}</button>
      <button name="mode" value="all" disabled={pending || !canSend} className={btn}>{pending ? "Sending…" : `Send to ${audience.toLocaleString()} customers`}</button>
    </div>
  );
}

export default function PicksForm({ products, audience, max }: { products: Option[]; audience: number; max: number }) {
  const [state, action] = useActionState<PicksState, FormData>(sendPicksAction, null);
  const [picked, setPicked] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [title, setTitle] = useState("Picked for you ✨");
  const [body, setBody] = useState("");
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return products.filter((p) => words.every((w) => p.name.toLowerCase().includes(w) || p.category.includes(w))).slice(0, 60);
  }, [products, q]);
  const toggle = (id: string) => setPicked((v) => (v.includes(id) ? v.filter((x) => x !== id) : v.length < max ? [...v, id] : v));
  const autoBody = picked.map((id) => byId.get(id)?.name).filter(Boolean).join(" · ");

  return (
    <form action={action} className="space-y-5">
      {picked.map((id) => <input key={id} type="hidden" name="pid" value={id} />)}

      {state && "err" in state && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{state.err}</p>}
      {state && "sent" in state && (
        <p role="status" className="rounded-xl bg-green-50 px-4 py-3 text-sm font-medium text-green-800">
          {state.mode === "test" ? "Test sent to your account. Check the app or your inbox on the website." : `Sent to ${state.sent.toLocaleString()} customers.`}
        </p>
      )}

      <div>
        <span className={label}>Products ({picked.length}/{max})</span>
        {picked.length > 0 ? (
          <ol className="mb-3 space-y-1.5">
            {picked.map((id, i) => {
              const p = byId.get(id);
              return (
                <li key={id} className="flex items-center gap-3 rounded-xl bg-brand/10 px-3 py-2 text-sm">
                  <b className="w-5 text-center">{i + 1}</b>
                  <span className="min-w-0 flex-1 truncate">{p?.name}</span>
                  <span className="shrink-0 text-gray-600">{p ? money(p.price) : ""}</span>
                  <button type="button" onClick={() => toggle(id)} className="shrink-0 text-[13px] font-semibold text-red-600 hover:underline">Remove</button>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="mb-3 text-sm text-gray-500">No products picked yet. Search below and tick up to {max}.</p>
        )}
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products by name" className={input} aria-label="Search products" />
        <ul className="mt-2 max-h-80 divide-y divide-gray-100 overflow-y-auto rounded-xl ring-1 ring-black/5">
          {shown.map((p) => {
            const on = picked.includes(p.id), full = !on && picked.length >= max;
            return (
              <li key={p.id}>
                <label className={`flex items-center gap-3 px-3 py-2 text-sm ${full ? "opacity-50" : "cursor-pointer hover:bg-gray-50"}`}>
                  <input type="checkbox" checked={on} disabled={full} onChange={() => toggle(p.id)} className="h-4 w-4 accent-brand" />
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  <span className="shrink-0 text-gray-600">{money(p.price)}</span>
                  <span className={`shrink-0 text-[12px] ${p.left > 0 ? "text-gray-500" : "font-semibold text-red-600"}`}>{p.left > 0 ? `${p.left} left` : "Out of stock"}</span>
                </label>
              </li>
            );
          })}
          {shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-gray-500">No products match.</li>}
        </ul>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <label className="block">
          <span className={label}>Title</span>
          <input name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} className={input} />
        </label>
        <label className="block">
          <span className={label}>Message (optional)</span>
          <input name="body" value={body} onChange={(e) => setBody(e.target.value)} maxLength={300} placeholder={autoBody || "Leave empty to list the product names"} className={input} />
        </label>
      </div>

      <div className="rounded-2xl bg-gray-50 p-4 text-sm">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-gray-500">Customers will see</p>
        <p className="mt-1 font-bold">{title || "…"}</p>
        <p className="text-gray-600">{body || autoBody || "…"}</p>
      </div>

      <label className="flex items-start gap-2.5 text-sm">
        <input type="checkbox" name="confirm" value="yes" className="mt-0.5 h-4 w-4 accent-brand" />
        <span>Yes, send it to every customer ({audience.toLocaleString()} people). Customers who turned off product offers are left out.</span>
      </label>

      <SendButtons audience={audience} canSend={picked.length > 0 && title.trim().length > 0} />
    </form>
  );
}
