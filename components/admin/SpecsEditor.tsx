"use client";
import { useRef, useState } from "react";
import { TrashIcon } from "./Icons";

type Row = { id: number; k: string; v: string };

/**
 * Name/value rows for a product's specification table. Posts them as parallel `specKey` / `specVal` fields;
 * the server action drops blank rows and checks the rest. "Paste a list" turns lines like "Processor: Intel i5" into rows.
 */
export default function SpecsEditor({ initial, suggestions, disabled }: { initial: Record<string, string> | [string, string][]; suggestions: string[]; disabled?: boolean }) {
  const next = useRef(0);
  const row = (k = "", v = ""): Row => ({ id: next.current++, k, v });
  // Rows come back exactly as typed (half-filled ones too) when the form had a mistake.
  const [rows, setRows] = useState<Row[]>(() => { const r = (Array.isArray(initial) ? initial : Object.entries(initial)).map(([k, v]) => row(k, v)); return r.length ? r : [row(), row(), row()]; });
  const [paste, setPaste] = useState<string | null>(null);
  const set = (id: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const field = "w-full rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2 text-sm outline-none transition placeholder:text-gray-400 focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/25 disabled:cursor-not-allowed disabled:opacity-60";

  const addPasted = () => {
    const parsed = (paste ?? "").split(/\r?\n/).map((l) => l.match(/^\s*([^:\t]+?)\s*[:\t]\s*(.+?)\s*$/)).filter(Boolean).map((m) => row(m![1], m![2]));
    // Pasted values replace rows with the same name; the rest are added below.
    setRows((rs) => {
      const kept = rs.filter((r) => r.k.trim() || r.v.trim()).map((r) => { const hit = parsed.find((p) => p.k.toLowerCase() === r.k.trim().toLowerCase()); return hit ? { ...r, v: hit.v } : r; });
      return [...kept, ...parsed.filter((p) => !kept.some((r) => r.k.trim().toLowerCase() === p.k.toLowerCase()))];
    });
    setPaste(null);
  };

  return (
    <div className="space-y-2">
      <datalist id="spec-names">{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
      <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,3fr)_2.25rem] gap-2 px-1 text-[12px] font-semibold text-gray-500 sm:grid"><span>Name</span><span>Value</span></div>
      <ul className="space-y-2">
        {rows.map((r, i) => (
          <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_2.25rem] gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_2.25rem]">
            <input name="specKey" value={r.k} onChange={(e) => set(r.id, { k: e.target.value })} list="spec-names" placeholder="e.g. Processor" aria-label={`Row ${i + 1} name`} maxLength={60} disabled={disabled} className={`${field} font-medium`} />
            <input name="specVal" value={r.v} onChange={(e) => set(r.id, { v: e.target.value })} placeholder="e.g. Intel Core i5-1335U" aria-label={`Row ${i + 1} value`} maxLength={300} disabled={disabled} className={`${field} col-start-1 sm:col-start-auto`} />
            {!disabled && <button type="button" onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))} aria-label={`Remove row ${i + 1}`} title="Remove row" className="row-span-2 row-start-1 col-start-2 grid h-9 w-9 place-items-center self-center rounded-full text-gray-400 transition hover:bg-red-50 hover:text-red-600 sm:row-span-1 sm:col-start-3"><TrashIcon className="h-4 w-4" /></button>}
          </li>
        ))}
      </ul>
      {rows.length === 0 && <p className="rounded-xl bg-gray-50 px-3.5 py-3 text-sm text-gray-500">No specification rows. Customers won&apos;t see a Specifications section.</p>}
      {!disabled && (
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" onClick={() => setRows((rs) => [...rs, row()])} className="rounded-full bg-white px-3.5 py-1.5 text-[13px] font-semibold ring-1 ring-black/10 transition hover:bg-gray-50">+ Add row</button>
          <button type="button" onClick={() => setPaste(paste === null ? "" : null)} className="rounded-full bg-white px-3.5 py-1.5 text-[13px] font-semibold ring-1 ring-black/10 transition hover:bg-gray-50">{paste === null ? "Paste a list" : "Cancel paste"}</button>
        </div>
      )}
      {paste !== null && (
        <div className="space-y-2 rounded-2xl bg-gray-50 p-3 ring-1 ring-black/5">
          <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={5} placeholder={"One per line, for example:\nProcessor: Intel Core i5-1335U\nMemory: 8 GB DDR4\nStorage: 512 GB SSD"} aria-label="Paste specification lines" className={field} />
          <button type="button" onClick={addPasted} disabled={!paste.trim()} className="rounded-full bg-ink px-4 py-1.5 text-[13px] font-semibold text-white disabled:opacity-50">Add these rows</button>
        </div>
      )}
    </div>
  );
}
