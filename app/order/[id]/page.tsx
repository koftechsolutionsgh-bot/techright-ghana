import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getOrder } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { formatGHS } from "@/lib/format";
import { fmtDate } from "@/lib/orderUi";
import { formatIntl } from "@/lib/phone";
import { T } from "@/components/I18n";
import OrderTimeline from "@/components/OrderTimeline";
import CopyButton from "@/components/CopyButton";
import ReceiptButton from "@/components/ReceiptButton";
import StatusBadge from "@/components/StatusBadge";

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [o, user] = await Promise.all([getOrder(id), getCurrentUser()]);
  if (!user) redirect(`/signin?next=${encodeURIComponent(`/order/${id}`)}`);
  // Orders hold addresses and phone numbers, so only their owner can open them.
  if (!o || o.userId !== user.id) notFound();
  const paid = o.paymentStatus === "paid";

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/account/orders" className="text-sm font-semibold text-brand-dark hover:underline"><T k="backToDashboard" /></Link>

      <div className="rounded-card bg-ink p-6 text-white shadow-card">
        <div className="text-3xl">🎉</div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight"><T k="thankYou" vars={{ name: o.customer.name.split(" ")[0] }} /></h1>
        <p className="mt-1 text-sm text-white/70"><T k="orderNo" vars={{ id: o.id }} /> · <T k="placedOn" vars={{ date: fmtDate(o.createdAt) }} /></p>
        <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-white/10 p-3">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] uppercase tracking-widest text-white/60"><T k="trackingNumber" /></div>
            <div className="break-all font-mono text-lg font-bold text-brand">{o.trackingNumber}</div>
          </div>
          <CopyButton value={o.trackingNumber} />
        </div>
      </div>

      <section className="rounded-card bg-white p-5 shadow-card">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="font-bold text-ink"><T k="currentStatus" /></h2>
          <StatusBadge status={o.status} />
        </div>
        <OrderTimeline order={o} />
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-card bg-white p-5 shadow-card">
          <h2 className="font-bold text-ink"><T k="deliveringTo" /></h2>
          <p className="mt-2 text-sm text-gray-600">{o.customer.name}<br />{o.customer.address}, {o.customer.city}<br />{formatIntl(o.customer.phone)}</p>
        </div>
        <div className="rounded-card bg-white p-5 shadow-card">
          <h2 className="font-bold text-ink"><T k="payStatusLabel" /></h2>
          <p className="mt-2 text-sm">
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${paid ? "bg-green-100 text-green-700" : "bg-brand-light text-brand-dark"}`}>
              <T k={paid ? "payPaid" : o.payment.method === "pod" ? "payOnDelivery" : "payPending"} />
            </span>
            <span className="ms-2 text-gray-500">
              {o.payment.method === "momo" ? o.payment.network : o.payment.method === "card" ? `${o.payment.brand} •••• ${o.payment.last4}` : <T k="payOnDelivery" />}
            </span>
          </p>
          {o.paymentRef && <p className="mt-2 text-[13px] text-gray-600"><T k={o.payment.method === "momo" ? "momoTxnId" : "paymentRefLabel"} />: <b className="font-mono text-ink">{o.paymentRef}</b></p>}
          {o.testPayment && <p className="mt-2 rounded-lg bg-brand-light px-3 py-2 text-[12px] text-ink"><T k="testPayNote" /></p>}
          <div className="mt-4"><ReceiptButton order={o} /></div>
        </div>
      </section>

      <section className="rounded-card bg-white p-5 shadow-card">
        <h2 className="mb-2 font-bold text-ink"><T k="orderSummary" /></h2>
        {o.lines.map((l) => <div key={l.id} className="flex justify-between gap-3 border-b py-2 text-sm"><span>{l.qty} × {l.name}</span><span className="shrink-0">{formatGHS(l.price * l.qty)}</span></div>)}
        <div className="flex justify-between pt-2 text-sm"><span><T k="delivery" /></span><span>{o.delivery ? formatGHS(o.delivery) : <T k="free" />}</span></div>
        <div className="flex justify-between pt-1 text-lg font-bold text-ink"><span><T k="total" /></span><span>{formatGHS(o.total)}</span></div>
      </section>
    </div>
  );
}
