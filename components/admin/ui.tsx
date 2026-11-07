import Link from "next/link";
import type { OrderStatus } from "@/lib/db";
import { STATUS_TONE } from "@/lib/orderUi";

/** Small shared pieces for the staff admin (English only). */
export const input = "w-full rounded-xl border border-gray-200 bg-gray-50/70 px-3.5 py-2.5 text-sm outline-none transition placeholder:text-gray-400 focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/25 disabled:cursor-not-allowed disabled:opacity-60";
export const btn = "inline-flex items-center justify-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-ink shadow-[0_8px_18px_-8px_rgba(255,193,7,.95)] transition hover:-translate-y-0.5 hover:bg-brand-dark hover:text-white active:translate-y-0 active:scale-[.99] disabled:opacity-60";
export const btnGhost = "inline-flex items-center justify-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink ring-1 ring-black/10 transition hover:-translate-y-0.5 hover:bg-gray-50 hover:shadow-sm";
export const btnDanger = "inline-flex items-center justify-center gap-2 rounded-full bg-red-600 px-5 py-2.5 text-sm font-bold text-white shadow-[0_8px_18px_-8px_rgba(220,38,38,.9)] transition hover:-translate-y-0.5 hover:bg-red-700";
export const label = "mb-1.5 block text-[13px] font-medium text-gray-700";

export const money = (n: number) => `GH₵ ${n.toLocaleString("en-GH", { maximumFractionDigits: 2 })}`;
export const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC";
export const STATUS_LABEL: Record<OrderStatus, string> = { placed: "Placed", confirmed: "Confirmed", packed: "Packed", out_for_delivery: "Out for delivery", delivered: "Delivered", cancelled: "Cancelled" };
export const METHOD_LABEL = { paystack: "Paystack", pod: "Pay on delivery", momo: "Mobile Money (old demo)", card: "Card (old demo)" } as const;

export function Card({ title, children, className = "", action }: { title?: string; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <section className={`rounded-3xl bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,.04),0_8px_24px_-12px_rgba(16,24,40,.12)] ring-1 ring-black/[.04] sm:p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-3.5 flex items-center justify-between gap-3">
          {title && <h2 className="text-[13px] font-bold uppercase tracking-[0.08em] text-gray-500">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** Title row at the top of an admin page. */
export function PageHeader({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 animate-[fadeUp_.45s_ease-out_both]">
      <div><h1 className="text-[26px] font-extrabold tracking-tight">{title}</h1>{sub && <p className="mt-0.5 text-sm text-gray-500">{sub}</p>}</div>
      {right}
    </div>
  );
}

const AV = ["bg-amber-200 text-amber-900", "bg-sky-200 text-sky-900", "bg-emerald-200 text-emerald-900", "bg-rose-200 text-rose-900", "bg-violet-200 text-violet-900", "bg-orange-200 text-orange-900"];
/** Round initials badge; the colour is picked from the name so a person always gets the same one. */
export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
  const tone = AV[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AV.length];
  return <span className={`grid shrink-0 place-items-center rounded-full font-bold ${tone} ${size === "sm" ? "h-8 w-8 text-[11px]" : "h-10 w-10 text-sm"}`}>{initials}</span>;
}

/** Thin progress bar (stock left, etc.). */
export function Progress({ value, tone }: { value: number; tone: "ok" | "low" | "out" }) {
  const c = { ok: "bg-emerald-500", low: "bg-amber-500", out: "bg-red-500" }[tone];
  return <span className="block h-1.5 w-full overflow-hidden rounded-full bg-gray-100"><span className={`block h-full origin-left rounded-full ${c} adm-anim animate-[growX_.8s_ease-out_both]`} style={{ width: `${Math.max(3, Math.min(100, value))}%` }} /></span>;
}

export function StatusPill({ status }: { status: OrderStatus }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${STATUS_TONE[status]}`}><span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />{STATUS_LABEL[status]}</span>;
}
export function PayPill({ paid }: { paid: boolean }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${paid ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-800"}`}><span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />{paid ? "Paid" : "Unpaid"}</span>;
}

/** Success / error message passed back in ?ok= / ?err= after an action. */
export function Notice({ ok, err }: { ok?: string; err?: string }) {
  if (!ok && !err) return null;
  return <p role={err ? "alert" : "status"} className={`mb-4 animate-[fadeUp_.35s_ease-out_both] rounded-2xl px-4 py-3 text-sm font-semibold ring-1 ${err ? "bg-red-50 text-red-700 ring-red-100" : "bg-green-50 text-green-800 ring-green-100"}`}>{err ?? ok}</p>;
}

/** Extra classes for an input whose value needs fixing. */
export const inputBad = "!border-red-400 !bg-red-50/40 focus:!ring-red-200";

/** The reason a field was not accepted, right under it. */
export function FieldError({ id, msg }: { id: string; msg?: string }) {
  return msg ? <p id={id} className="mt-1 text-[12px] font-medium text-red-600">{msg}</p> : null;
}

/** Above a form that came back with mistakes: says how many, and that nothing typed was thrown away. */
export function FixNotice({ errors }: { errors?: Record<string, string> }) {
  if (!errors) return null;
  const n = Object.keys(errors).filter((k) => k !== "form").length;
  return (
    <div role="alert" className="mb-3 animate-[fadeUp_.35s_ease-out_both] rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-100">
      {errors.form && <p className="font-semibold">{errors.form}</p>}
      {n > 0 && <p><b>Not saved yet: {n === 1 ? "1 thing needs" : `${n} things need`} fixing</b> (marked in red below). Everything you typed is still here.</p>}
    </div>
  );
}

export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function Stat({ label, value, sub, href, tone = "", icon, accent = "bg-gray-100 text-gray-600" }: { label: string; value: string | number; sub?: string; href?: string; tone?: string; icon?: React.ReactNode; accent?: string }) {
  const body = (
    <div className={`group h-full rounded-3xl bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,.04),0_8px_24px_-12px_rgba(16,24,40,.12)] ring-1 ring-black/[.04] transition duration-300 ${href ? "hover:-translate-y-1 hover:shadow-[0_16px_32px_-14px_rgba(16,24,40,.25)]" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[12.5px] font-semibold text-gray-500">{label}</p>
        {icon && <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-2xl transition group-hover:scale-110 ${accent}`}>{icon}</span>}
      </div>
      <p className={`mt-2 text-[28px] font-extrabold leading-none tracking-tight ${tone || "text-ink"}`}>{value}</p>
      {sub && <p className="mt-1.5 text-[12px] text-gray-500">{sub}</p>}
    </div>
  );
  return href ? <Link href={href} className="block h-full">{body}</Link> : body;
}
