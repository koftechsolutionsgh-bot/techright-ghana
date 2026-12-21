import Link from "next/link";
import { notFound } from "next/navigation";
import { ORDER_STEPS, getOrder } from "@/lib/db";
import { requireStaff } from "@/lib/admin/session";
import { can } from "@/lib/admin/perms";
import { listAudit } from "@/lib/admin/audit";
import { Avatar, Card, METHOD_LABEL, Notice, PayPill, STATUS_LABEL, StatusPill, btn, btnDanger, input, label, money, one, when } from "@/components/admin/ui";
import { cancelOrderAction, checkPaystackAction, markPaidAction, setStatusAction } from "../../order-actions";

export const dynamic = "force-dynamic";

export default async function OrderDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const staff = await requireStaff("orders.view");
  const { id } = await params;
  const sp = await searchParams;
  const o = await getOrder(id);
  if (!o) notFound();
  const audits = (await listAudit({ targetType: "order", targetId: id })).filter((a) => a.action === "order.mark_paid");
  const closed = o.status === "delivered" || o.status === "cancelled";
  const later = ORDER_STEPS.filter((s) => ORDER_STEPS.indexOf(s) > ORDER_STEPS.indexOf(o.status as (typeof ORDER_STEPS)[number]));
  const pay = o.payment;

  // One timeline: status changes (with who made them) plus manual payment confirmations.
  const events = [
    ...o.history.map((h) => ({ at: h.at, title: STATUS_LABEL[h.status], note: h.note, by: h.by })),
    ...audits.map((a) => ({ at: a.createdAt, title: "Marked as paid", note: a.reason, by: a.actorName })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  return (
    <div className="space-y-4">
      <Link href="/suntech/orders" className="inline-flex text-sm font-semibold text-gray-500 transition hover:text-ink">← All orders</Link>
      <section className="relative overflow-hidden rounded-[28px] bg-ink p-5 text-white sm:p-6 animate-[fadeUp_.45s_ease-out_both]">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-brand opacity-30 blur-[80px]" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5"><Avatar name={o.customer.name} /><div><p className="text-[12px] text-white/55">Order</p><h1 className="text-xl font-extrabold tracking-tight">{o.id}</h1><p className="text-[12px] text-white/55">{o.customer.name} · {when(o.createdAt)}</p></div></div>
          <div className="text-right"><p className="text-[12px] text-white/55">Total</p><p className="text-3xl font-extrabold tracking-tight">{money(o.total)}</p>
            <div className="mt-1.5 flex flex-wrap justify-end gap-1.5"><StatusPill status={o.status} /><PayPill paid={o.paymentStatus === "paid"} />{o.testPayment && <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold text-white/80">Test payment</span>}</div></div>
        </div>
        {o.status === "cancelled" ? (
          <p className="relative mt-5 rounded-2xl bg-red-500/15 px-4 py-3 text-sm font-semibold text-red-200">This order was cancelled and its stock returned.</p>
        ) : (
          <ol className="relative mt-6 grid grid-cols-5 gap-1.5" aria-label="Order progress">
            {ORDER_STEPS.map((s, i) => {
              // Delivered means finished: every step turns green and nothing pulses.
              const at = ORDER_STEPS.indexOf(o.status as (typeof ORDER_STEPS)[number]), done = i <= at, finished = o.status === "delivered", current = i === at && !finished;
              return (
                <li key={s} className="min-w-0 text-center">
                  <span className={`mx-auto mb-1.5 grid h-8 w-8 place-items-center rounded-full text-[12px] font-bold transition ${finished ? "bg-green-500 text-white" : done ? "bg-brand text-ink" : "bg-white/10 text-white/50"} ${current ? "adm-anim [animation:ringPulse_1.8s_infinite] ring-4 ring-brand/30" : ""}`}>{done ? "✓" : i + 1}</span>
                  <span className={`block truncate text-[10.5px] font-semibold sm:text-[11.5px] ${done ? "text-white" : "text-white/45"}`}>{STATUS_LABEL[s]}</span>
                </li>
              );
            })}
          </ol>
        )}
      </section>
      <Notice ok={one(sp.ok)} err={one(sp.err)} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card title="Items">
            <ul className="divide-y divide-gray-100 text-sm">
              {o.lines.map((l, i) => (<li key={i} className="flex justify-between gap-3 py-2"><span>{l.qty} × {l.name}</span><b>{money(l.price * l.qty)}</b></li>))}
            </ul>
            <dl className="mt-3 space-y-1 border-t border-gray-100 pt-3 text-sm">
              <div className="flex justify-between"><dt className="text-gray-500">Subtotal</dt><dd>{money(o.subtotal)}</dd></div>
              {o.discount && <div className="flex justify-between text-green-700"><dt>Spin &amp; Win {o.discount.percent}% off</dt><dd>-{money(o.discount.amount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-gray-500">Delivery</dt><dd>{o.delivery ? money(o.delivery) : "At a fee"}</dd></div>
              <div className="flex justify-between text-base font-bold"><dt>Total</dt><dd>{money(o.total)}</dd></div>
            </dl>
          </Card>
          <Card title="Timeline">
            <ol className="space-y-3 text-sm">
              {events.map((e, i) => (
                <li key={i} className="border-l-2 border-brand pl-3">
                  <b>{e.title}</b> <span className="text-[12px] text-gray-500">· {when(e.at)}{e.by ? ` · ${e.by}` : ""}</span>
                  {e.note && <p className="text-gray-600">{e.note}</p>}
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="Customer & delivery">
            <p className="text-sm"><b>{o.customer.name}</b><br />{o.customer.phone}{o.customer.email ? <><br />{o.customer.email}</> : null}<br />{o.customer.address}, {o.customer.city}</p>
            <p className="mt-2 text-[12px] text-gray-500">Tracking: {o.trackingNumber}</p>
          </Card>
          <Card title="Payment">
            <p className="text-sm"><b>{METHOD_LABEL[pay.method]}</b>{pay.method === "momo" && <> · {pay.network} · {pay.number}</>}{pay.method === "card" && <> · {pay.brand} ending {pay.last4}</>}{pay.method === "paystack" && pay.detail && <> · {pay.detail}</>}</p>
            <p className="mt-1 break-all text-[13px] text-gray-600">{o.paymentStatus === "paid" ? `Paid ${o.paidAt ? when(o.paidAt) : ""}${o.paymentRef ? ` · Ref ${o.paymentRef}` : ""}` : "Not paid yet"}</p>
            {o.testPayment && <p className="mt-2 rounded-lg bg-brand-light px-3 py-1.5 text-[12px] font-medium text-ink">Test payment: no real money was charged.</p>}
            {pay.method === "paystack" && o.paymentStatus !== "paid" && (
              <>
                <p className="mt-2 text-[12px] text-gray-500">{pay.reference ? <>Last Paystack attempt: <span className="font-mono">{pay.reference}</span></> : "The customer hasn't opened Paystack's payment page yet."}</p>
                {pay.reference && can(staff, "orders.markpaid") && (
                  <form action={checkPaystackAction} className="mt-3">
                    <input type="hidden" name="id" value={o.id} />
                    <button className={btn}>Check with Paystack</button>
                  </form>
                )}
              </>
            )}
          </Card>

          {can(staff, "orders.update") && !closed && (
            <Card title="Move order forward">
              <form action={setStatusAction} className="space-y-3">
                <input type="hidden" name="id" value={o.id} />
                <div><label className={label} htmlFor="status">New status</label>
                  <select id="status" name="status" className={input} required>{later.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></div>
                <div><label className={label} htmlFor="note">Note (optional)</label><input id="note" name="note" maxLength={200} className={input} placeholder="e.g. Rider Kofi, 0244…" /></div>
                <button className={btn}>Update status</button>
              </form>
            </Card>
          )}
          {can(staff, "orders.markpaid") && o.paymentStatus !== "paid" && o.status !== "cancelled" && (
            <Card title="Mark as paid (manual)">
              <form action={markPaidAction} className="space-y-3">
                <input type="hidden" name="id" value={o.id} />
                <div><label className={label} htmlFor="reason">Reason (required)</label><input id="reason" name="reason" required minLength={5} maxLength={200} className={input} placeholder="e.g. MoMo received, checked on statement" /></div>
                <div><label className={label} htmlFor="ref">MoMo / bank transaction ID (optional)</label><input id="ref" name="ref" maxLength={40} className={input} /></div>
                <button className={btn}>Mark as paid</button>
                <p className="text-[12px] text-gray-500">Recorded in the audit log with your name.</p>
              </form>
            </Card>
          )}
          {can(staff, "orders.cancel") && !closed && (
            <Card title="Cancel order">
              <form action={cancelOrderAction} className="space-y-3">
                <input type="hidden" name="id" value={o.id} />
                <div><label className={label} htmlFor="creason">Reason (required)</label><input id="creason" name="reason" required minLength={5} maxLength={200} className={input} /></div>
                <button className={btnDanger}>Cancel and return stock</button>
              </form>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
