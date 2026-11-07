import Link from "next/link";
import { getOrderByTracking } from "@/lib/db";
import { fmtDate } from "@/lib/orderUi";
import { T } from "@/components/I18n";
import OrderTimeline from "@/components/OrderTimeline";
import StatusBadge from "@/components/StatusBadge";

// Public lookup by tracking number: shows progress only, never the customer's name, phone, address or items.
export default async function TrackResult({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const o = await getOrderByTracking(decodeURIComponent(code));

  if (!o)
    return (
      <div className="mx-auto max-w-md rounded-card bg-white p-8 text-center shadow-card">
        <h1 className="mb-2 text-xl font-bold text-ink"><T k="trackTitle" /></h1>
        <p className="text-gray-600"><T k="trackNotFound" /></p>
        <Link href="/track" className="mt-4 inline-block rounded-full bg-brand px-5 py-2 text-sm font-bold text-ink"><T k="track" /></Link>
      </div>
    );

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="rounded-card bg-ink p-6 text-white shadow-card">
        <div className="text-[11px] uppercase tracking-widest text-white/60"><T k="trackingNumber" /></div>
        <h1 className="font-mono text-2xl font-bold text-brand">{o.trackingNumber}</h1>
        <p className="mt-1 text-sm text-white/70"><T k="lastUpdate" />: {fmtDate(o.history[o.history.length - 1].at, true)}</p>
      </div>
      <section className="rounded-card bg-white p-5 shadow-card">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="font-bold text-ink"><T k="currentStatus" /></h2>
          <StatusBadge status={o.status} />
        </div>
        <OrderTimeline order={o} />
      </section>
    </div>
  );
}
