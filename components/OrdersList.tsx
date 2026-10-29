import Link from "next/link";
import type { Order } from "@/lib/db";
import { formatGHS } from "@/lib/format";
import { fmtDate } from "@/lib/orderUi";
import { T } from "./I18n";
import StatusBadge from "./StatusBadge";
import ReceiptButton from "./ReceiptButton";

export default function OrdersList({ orders }: { orders: Order[] }) {
  if (orders.length === 0)
    return (
      <div className="py-8 text-center text-sm text-gray-500">
        <p><T k="noOrders" /></p>
        <Link href="/" className="mt-3 inline-block rounded-full bg-brand px-5 py-2 font-bold text-ink hover:bg-brand-dark hover:text-white"><T k="startShopping" /></Link>
      </div>
    );
  return (
    <ul className="divide-y">
      {orders.map((o) => (
        <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl px-2 py-4 transition hover:bg-page/60">
          <div className="min-w-0 flex-1 basis-56">
            <div className="flex flex-wrap items-center gap-2">
              <b className="text-ink">{o.id}</b><StatusBadge status={o.status} />
              {o.status === "out_for_delivery" && <span className="flex items-center gap-1 text-[11px] font-semibold text-green-600"><span className="h-2 w-2 animate-pulse rounded-full bg-green-500" /><T k="liveNow" /></span>}
            </div>
            <div className="mt-0.5 text-[12px] text-gray-500"><T k="placedOn" vars={{ date: fmtDate(o.createdAt) }} /> · <T k="itemsCount" vars={{ n: o.lines.reduce((s, l) => s + l.qty, 0) }} /></div>
            <div className="mt-0.5 font-mono text-[12px] text-gray-600">{o.trackingNumber}</div>
          </div>
          <div className="font-bold text-ink">{formatGHS(o.total)}</div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/order/${o.id}`} className="rounded-full border border-gray-300 px-3.5 py-1.5 text-xs font-bold text-ink hover:bg-page"><T k="viewOrder" /></Link>
            <ReceiptButton order={o} compact />
          </div>
        </li>
      ))}
    </ul>
  );
}
