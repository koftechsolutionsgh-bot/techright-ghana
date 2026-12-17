import Link from "next/link";
import { listOrders } from "@/lib/db";
import { requireStaff } from "@/lib/admin/session";
import { VIEWS, isView, type ViewKey } from "@/lib/admin/orderViews";
import { Avatar, Card, METHOD_LABEL, PageHeader, PayPill, StatusPill, input, money, one, when } from "@/components/admin/ui";
import { SearchIcon } from "@/components/admin/Icons";

export const dynamic = "force-dynamic";

export default async function OrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff("orders.view");
  const sp = await searchParams;
  const view: ViewKey = isView(one(sp.view)) ? (one(sp.view) as ViewKey) : "all";
  const q = (one(sp.q) ?? "").trim().toLowerCase();
  const all = await listOrders();
  const rows = all
    .filter(VIEWS[view].test)
    .filter((o) => !q || `${o.id} ${o.trackingNumber} ${o.customer.name} ${o.customer.phone}`.toLowerCase().includes(q))
    .slice(0, 100);

  return (
    <div className="space-y-4">
      <PageHeader title="Orders" sub={`${all.length} in total. Pick a view to see what needs doing.`} />
      <div className="flex flex-wrap gap-2">
        {(Object.keys(VIEWS) as ViewKey[]).map((k) => (
          <Link key={k} href={`/suntech/orders?view=${k}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
            className={`rounded-full px-4 py-2 text-[13px] font-semibold ring-1 transition hover:-translate-y-0.5 ${view === k ? "bg-ink text-white shadow-lg shadow-ink/20 ring-ink" : "bg-white text-gray-700 ring-black/10 hover:bg-gray-50"}`}>
            {VIEWS[k].label} <span className={`ml-1 rounded-full px-1.5 py-0.5 text-[11px] ${view === k ? "bg-white/20" : "bg-gray-100 text-gray-600"}`}>{all.filter(VIEWS[k].test).length}</span>
          </Link>
        ))}
      </div>
      <form className="flex gap-2">
        <input type="hidden" name="view" value={view} />
        <div className="relative flex-1"><SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><input name="q" defaultValue={q} placeholder="Search order ID, tracking number, name or phone" className={`${input} !pl-10`} /></div>
        <button className="rounded-full bg-ink px-6 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-ink-soft">Search</button>
      </form>
      <Card>
        {rows.length === 0 ? <p className="py-6 text-center text-sm text-gray-500">No orders match.</p> : (
          <ul className="divide-y divide-gray-100">
            {rows.map((o) => (
              <li key={o.id}>
                <Link href={`/suntech/orders/${o.id}`} className="group flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl px-2 py-3 transition hover:bg-gray-50 sm:flex-nowrap">
                  <Avatar name={o.customer.name} />
                  <span className="min-w-0 flex-1 basis-40"><b className="block truncate text-sm">{o.customer.name}</b><span className="text-[12px] text-gray-500">{o.id} · {when(o.createdAt).replace(" UTC", "")}</span></span>
                  <span className="hidden w-[150px] shrink-0 text-[12px] text-gray-500 lg:block">{o.customer.phone}<br />{METHOD_LABEL[o.payment.method]}</span>
                  <span className="flex gap-1.5"><StatusPill status={o.status} /><PayPill paid={o.paymentStatus === "paid"} /></span>
                  <b className="ml-auto w-28 text-right text-[15px] tabular-nums">{money(o.total)}</b>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {rows.length === 100 && <p className="mt-3 text-center text-[12px] text-gray-500">Showing the newest 100. Use search to narrow down.</p>}
      </Card>
    </div>
  );
}
