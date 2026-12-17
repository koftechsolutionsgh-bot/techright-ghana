import Link from "next/link";
import { expireUnpaidOrders, getCatalogue, listOrders } from "@/lib/db";
import { requireStaff } from "@/lib/admin/session";
import { can } from "@/lib/admin/perms";
import { LOW_STOCK_DEFAULT } from "@/lib/types";
import { VIEWS } from "@/lib/admin/orderViews";
import { Avatar, Card, METHOD_LABEL, PayPill, Progress, Stat, StatusPill, btn, btnGhost, money, one, when } from "@/components/admin/ui";
import { MixBar, RevenueBars, type Day } from "@/components/admin/Charts";
import CountUp from "@/components/admin/CountUp";
import LiveClock from "@/components/admin/LiveClock";
import { AlertIcon, ArrowIcon, BoxIcon, ClockIcon, TrendDownIcon, TrendUpIcon, TruckIcon } from "@/components/admin/Icons";
import { stillUnpaid } from "@/lib/paystack";

export const dynamic = "force-dynamic";

const DAY = 864e5;
const short = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const greet = () => { const h = new Date().getUTCHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };

export default async function AdminHome({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const staff = await requireStaff();
  const sp = await searchParams;
  const canOrders = can(staff, "orders.view"), canStock = can(staff, "inventory.view");

  const expired = canOrders ? await expireUnpaidOrders(stillUnpaid) : [];
  const orders = canOrders ? await listOrders() : [];

  // Paid revenue per day (UTC = Ghana time) for the last 7 days.
  const days: Day[] = Array.from({ length: 7 }, (_, i) => {
    const t = new Date(Date.now() - (6 - i) * DAY);
    const date = t.toISOString().slice(0, 10);
    const paid = orders.filter((o) => o.paidAt?.startsWith(date));
    return { date, label: t.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }), total: paid.reduce((s, o) => s + o.total, 0), orders: paid.length };
  });
  const today = days[6], yesterday = days[5];
  const delta = yesterday.total > 0 ? ((today.total - yesterday.total) / yesterday.total) * 100 : null;
  const paidToday = orders.filter((o) => o.paidAt?.startsWith(today.date));
  const byMethod = (m: keyof typeof METHOD_LABEL) => paidToday.filter((o) => o.payment.method === m).reduce((s, o) => s + o.total, 0);
  const count = (k: keyof typeof VIEWS) => orders.filter(VIEWS[k].test).length;
  const recent = orders.slice(0, 6);

  const { products, source } = canStock ? await getCatalogue() : { products: [], source: "json" as const };
  const low = products.filter((p) => p.left <= (p.lowStockThreshold ?? LOW_STOCK_DEFAULT)).sort((a, b) => Number(b.flash) - Number(a.flash) || a.left - b.left);

  return (
    <div className="space-y-5">
      {one(sp.err) === "noaccess" && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 ring-1 ring-red-100">Your role doesn&apos;t have access to that page.</p>}
      {expired.length > 0 && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900 ring-1 ring-amber-100">{expired.length} unpaid order{expired.length > 1 ? "s were" : " was"} cancelled automatically and the stock was returned.</p>}

      {/* Hero */}
      <section className="relative overflow-hidden rounded-[28px] bg-ink p-5 text-white shadow-[0_20px_40px_-20px_rgba(47,51,59,.7)] sm:p-7 animate-[fadeUp_.5s_ease-out_both]">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-brand opacity-35 blur-[90px]" />
        <div className="pointer-events-none absolute -bottom-28 left-1/3 h-60 w-60 rounded-full bg-orange-500 opacity-20 blur-[90px]" />
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm text-white/60">{greet()}, <b className="text-white">{staff.name.split(" ")[0]}</b></p>
            <h1 className="mt-0.5 text-[13px] font-bold uppercase tracking-[0.14em] text-brand">Today&apos;s takings</h1>
          </div>
          <LiveClock />
        </div>
        {canOrders ? (
          <>
            <div className="relative mt-3 flex flex-wrap items-end gap-x-4 gap-y-2">
              <p className="text-[44px] font-extrabold leading-none tracking-tight sm:text-[56px]"><CountUp value={today.total} prefix="GH₵ " /></p>
              {delta !== null ? (
                <span className={`mb-1.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold ${delta >= 0 ? "bg-green-400/15 text-green-300" : "bg-red-400/15 text-red-300"}`}>
                  {delta >= 0 ? <TrendUpIcon className="h-4 w-4" /> : <TrendDownIcon className="h-4 w-4" />}{Math.abs(Math.round(delta))}% vs yesterday
                </span>
              ) : <span className="mb-1.5 rounded-full bg-white/10 px-3 py-1 text-[12px] font-semibold text-white/60">No sales yesterday to compare</span>}
            </div>
            <div className="relative mt-5 grid grid-cols-3 gap-2 sm:max-w-xl sm:gap-3">
              {[
                ["Paid orders", String(paidToday.length)],
                ["Average order", paidToday.length ? money(Math.round(today.total / paidToday.length)) : "—"],
                ["Waiting on you", String(count("confirm") + count("paidNotDispatched"))],
              ].map(([k, v]) => (
                <div key={k} className="rounded-2xl bg-white/8 px-3 py-2.5 ring-1 ring-white/10 backdrop-blur"><p className="text-[11px] text-white/55">{k}</p><p className="mt-0.5 text-[15px] font-bold sm:text-lg">{v}</p></div>
              ))}
            </div>
            <div className="relative mt-5 flex flex-wrap gap-2.5">
              <Link href="/suntech/orders" className={btn}>Open orders <ArrowIcon className="h-4 w-4" /></Link>
              {canStock && <Link href="/suntech/inventory?view=low" className="inline-flex items-center gap-2 rounded-full bg-white/10 px-5 py-2.5 text-sm font-semibold text-white ring-1 ring-white/15 transition hover:-translate-y-0.5 hover:bg-white/20">Check stock</Link>}
            </div>
          </>
        ) : <p className="relative mt-4 text-white/70">Use the menu to open the part of the admin your role covers.</p>}
      </section>

      {canOrders && (
        <>
          <section className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <div className="animate-[fadeUp_.55s_.05s_ease-out_both]"><RevenueBars days={days} /></div>
            <div className="animate-[fadeUp_.55s_.1s_ease-out_both]">
              <MixBar slices={[
                { key: "paystack", label: METHOD_LABEL.paystack, total: byMethod("paystack"), color: "#2a78d6" },
                { key: "pod", label: METHOD_LABEL.pod, total: byMethod("pod"), color: "#1baf7a" },
                // Orders from the old demo checkout only show up if one was paid today.
                ...(["momo", "card"] as const).filter((m) => byMethod(m) > 0).map((m) => ({ key: m, label: METHOD_LABEL[m], total: byMethod(m), color: "#eb6834" })),
              ]} />
            </div>
          </section>

          <section>
            <h2 className="mb-2.5 text-[13px] font-bold uppercase tracking-[0.08em] text-gray-500">Needs your attention</h2>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label="Needs confirming" value={count("confirm")} href="/suntech/orders?view=confirm" icon={<ClockIcon className="h-5 w-5" />} accent="bg-blue-100 text-blue-700" tone={count("confirm") ? "text-blue-700" : ""} sub="New, not yet confirmed" />
              <Stat label="Paid, not dispatched" value={count("paidNotDispatched")} href="/suntech/orders?view=paidNotDispatched" icon={<BoxIcon className="h-5 w-5" />} accent="bg-amber-100 text-amber-700" tone={count("paidNotDispatched") ? "text-amber-700" : ""} sub="Ready to pack and send" />
              <Stat label="Unpaid after 2 hrs" value={count("unpaid2h")} href="/suntech/orders?view=unpaid2h" icon={<AlertIcon className="h-5 w-5" />} accent="bg-red-100 text-red-600" tone={count("unpaid2h") ? "text-red-600" : ""} sub="MoMo / card, still waiting" />
              <Stat label="Out for delivery (COD)" value={count("podOut")} href="/suntech/orders?view=podOut" icon={<TruckIcon className="h-5 w-5" />} accent="bg-emerald-100 text-emerald-700" sub="Cash to collect" />
            </div>
          </section>

          <section className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
            <Card title="Latest orders" action={<Link href="/suntech/orders" className="text-[13px] font-semibold text-brand-dark hover:underline">See all</Link>}>
              {recent.length === 0 ? <p className="py-6 text-center text-sm text-gray-500">No orders yet.</p> : (
                <ul className="-mx-1 divide-y divide-gray-100">
                  {recent.map((o) => (
                    <li key={o.id}>
                      <Link href={`/suntech/orders/${o.id}`} className="flex items-center gap-3 rounded-2xl px-2 py-3 transition hover:bg-gray-50">
                        <Avatar name={o.customer.name} />
                        <span className="min-w-0 flex-1"><b className="block truncate text-sm">{o.customer.name}</b><span className="block truncate text-[12px] text-gray-500">{o.id} · {short(o.createdAt)}</span></span>
                        <span className="flex shrink-0 flex-col items-end gap-1.5"><b className="text-sm tabular-nums">{money(o.total)}</b><span className="flex flex-wrap justify-end gap-1"><StatusPill status={o.status} />{o.paymentStatus !== "paid" && <PayPill paid={false} />}</span></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            {canStock && (
              <Card title="Low stock" action={source !== "wc" && low.length > 6 ? <Link href="/suntech/inventory?view=low" className="text-[13px] font-semibold text-brand-dark hover:underline">See all {low.length}</Link> : undefined}>
                {source === "wc" ? <p className="text-sm text-gray-600">Stock is managed in WooCommerce, so low-stock alerts live there.</p>
                  : low.length === 0 ? <p className="rounded-2xl bg-green-50 px-4 py-6 text-center text-sm font-medium text-green-800">Every product is above its low-stock level.</p> : (
                    <ul className="-mx-1 divide-y divide-gray-100">
                      {low.slice(0, 6).map((p) => (
                        <li key={p.id}>
                          <Link href={`/suntech/inventory/${p.id}`} className="block rounded-2xl px-2 py-3 transition hover:bg-gray-50">
                            <span className="flex items-center justify-between gap-3 text-sm">
                              <span className="min-w-0 truncate font-semibold">{p.flash && <span className="mr-2 rounded bg-sale px-1.5 py-0.5 text-[10px] font-bold text-white">FLASH</span>}{p.name}</span>
                              <b className={`shrink-0 ${p.left === 0 ? "text-red-600" : "text-amber-700"}`}>{p.left === 0 ? "Sold out" : `${p.left} left`}</b>
                            </span>
                            <span className="mt-2 block"><Progress value={(p.left / Math.max(p.stockTotal, 1)) * 100} tone={p.left === 0 ? "out" : "low"} /></span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
              </Card>
            )}
          </section>
        </>
      )}
      <p className="text-center text-[12px] text-gray-400">Coming next: rider cash, returns and warranty claims, vendor approvals.</p>
    </div>
  );
}
