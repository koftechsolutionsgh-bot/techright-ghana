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
import PayNowButton from "@/components/PayNowButton";
import { paystackEnabled } from "@/lib/paystack";

/** Messages after coming back from Paystack (?payment=...), by outcome: translation key and colour. */
const OUTCOME: Record<string, [string, string]> = {
  paid: ["payResultPaid", "bg-green-50 text-green-800 ring-green-200"],
  pending: ["payResultPending", "bg-brand-light text-ink ring-brand/40"],
  failed: ["payResultFailed", "bg-red-50 text-sale ring-red-200"],
  cancelled: ["payResultCancelled", "bg-brand-light text-ink ring-brand/40"],
  retry: ["payStartError", "bg-red-50 text-sale ring-red-200"],
};

export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ payment?: string | string[] }> }) {
  const { id } = await params;
  const outcome = String((await searchParams).payment ?? "");
  const [o, user] = await Promise.all([getOrder(id), getCurrentUser()]);
  if (!user) redirect(`/signin?next=${encodeURIComponent(`/order/${id}`)}`);
  // Orders hold addresses and phone numbers, so only their owner can open them.
  if (!o || o.userId !== user.id) notFound();
  const paid = o.paymentStatus === "paid";
  const pay = o.payment;
  // A Paystack order not paid yet can be paid from here (until it is cancelled).
  const canPay = pay.method === "paystack" && !paid && o.status !== "cancelled" && paystackEnabled();
  // Once paid, only the good news is worth showing; before that, whatever happened on Paystack.
  const notice = paid ? (outcome === "paid" ? OUTCOME.paid : undefined) : pay.method === "paystack" && outcome !== "paid" ? OUTCOME[outcome] : undefined;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/account/orders" className="text-sm font-semibold text-brand-dark hover:underline"><T k="backToDashboard" /></Link>
      {notice && <p role="status" className={`rounded-card px-4 py-3 text-sm font-medium ring-1 ${notice[1]}`}><T k={notice[0]} /></p>}
      {canPay && (
        <div className="flex flex-col gap-3 rounded-card bg-white p-5 shadow-card ring-2 ring-brand sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-gray-700"><T k="payAwaiting" vars={{ v: formatGHS(o.total) }} /></p>
          <PayNowButton orderId={o.id} amount={formatGHS(o.total)} />
        </div>
      )}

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
              <T k={paid ? "payPaid" : pay.method === "pod" ? "payOnDelivery" : "payPending"} />
            </span>
            <span className="ms-2 text-gray-500">
              {pay.method === "momo" ? pay.network : pay.method === "card" ? `${pay.brand} •••• ${pay.last4}` : pay.method === "paystack" ? (pay.detail ? `Paystack · ${pay.detail}` : "Paystack") : <T k="payOnDelivery" />}
            </span>
          </p>
          {o.paymentRef && <p className="mt-2 text-[13px] text-gray-600"><T k={pay.method === "momo" ? "momoTxnId" : "paymentRefLabel"} />: <b className="break-all font-mono text-ink">{o.paymentRef}</b></p>}
          {o.testPayment && <p className="mt-2 rounded-lg bg-brand-light px-3 py-2 text-[12px] text-ink"><T k="testPayNote" /></p>}
          <div className="mt-4"><ReceiptButton order={o} /></div>
        </div>
      </section>

      <section className="rounded-card bg-white p-5 shadow-card">
        <h2 className="mb-2 font-bold text-ink"><T k="orderSummary" /></h2>
        {o.lines.map((l) => <div key={l.id} className="flex justify-between gap-3 border-b py-2 text-sm"><span>{l.qty} × {l.name}</span><span className="shrink-0">{formatGHS(l.price * l.qty)}</span></div>)}
        {o.discount && <div className="flex justify-between pt-2 text-sm text-green-700"><span>Spin &amp; Win ({o.discount.percent}% off)</span><span>-{formatGHS(o.discount.amount)}</span></div>}
        <div className="flex justify-between pt-2 text-sm"><span><T k="delivery" /></span><span>{o.delivery ? formatGHS(o.delivery) : <T k="deliveryAtFee" />}</span></div>
        <div className="flex justify-between pt-1 text-lg font-bold text-ink"><span><T k="total" /></span><span>{formatGHS(o.total)}</span></div>
      </section>
    </div>
  );
}
