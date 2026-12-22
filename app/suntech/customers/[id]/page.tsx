import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/admin/session";
import { can } from "@/lib/admin/perms";
import { getCustomer, usesApp } from "@/lib/customers";
import { getOrdersByUser } from "@/lib/db";
import { listMessages, whoWrote } from "@/lib/inbox";
import { wantsOffers } from "@/lib/offers";
import { pushConfigured } from "@/lib/push";
import { deliverDue, listScheduled, sendWhenBounds } from "@/lib/scheduled";
import ScheduledList from "@/components/admin/ScheduledList";
import { Avatar, Card, PageHeader, StatusPill, PayPill, money, when } from "@/components/admin/ui";
import { ago, ClientBadges } from "../bits";
import MessageCustomer from "./MessageCustomer";

export const dynamic = "force-dynamic";
const WHO = { customer: "Customer", ai: "AI assistant", staff: "Team" } as const;
const PLATFORM: Record<string, string> = { android: "Android phone", ios: "iPhone" };

/** One customer: their details, where they use TechRight, their orders and messages, and a box to message them. */
export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff("customers.view");
  const { id } = await params;
  const c = await getCustomer(id);
  if (!c) notFound();
  const canMessage = can(staff, "messages.reply"), canOrders = can(staff, "orders.view");
  if (canMessage) await deliverDue().catch((e) => console.error("scheduled messages:", e));
  const [orders, messages, offers, scheduled] = await Promise.all([
    canOrders ? getOrdersByUser(id) : [], canMessage ? listMessages(id) : [], wantsOffers(id),
    canMessage ? listScheduled((s) => s.target.kind === "customer" && s.target.userId === id) : [],
  ]);
  const support = messages.filter((m) => m.type === "support");
  const first = c.name.split(" ")[0] || c.name;
  const waPhone = c.phone.replace(/\D/g, "");

  return (
    <div className="space-y-4">
      <Link href="/suntech/customers" className="text-sm font-semibold text-gray-500 hover:text-ink">← Customers</Link>
      <PageHeader title={c.name} sub={`Customer since ${when(c.createdAt).replace(/, .*$/, "")}`} right={<ClientBadges c={c} />} />

      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-4">
          <Card title="Account">
            <div className="mb-3 flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {c.avatarUrl ? <img src={c.avatarUrl} alt="" referrerPolicy="no-referrer" className="h-10 w-10 rounded-full object-cover" /> : <Avatar name={c.name} />}
              <b className="text-sm">{c.name}</b>
            </div>
            <dl className="grid grid-cols-[7.5rem_1fr] gap-x-3 gap-y-2 text-sm">
              <dt className="text-gray-500">Email</dt>
              <dd className="min-w-0 break-words"><a href={`mailto:${c.email}`} className="font-medium hover:underline">{c.email}</a></dd>
              <dt className="text-gray-500">Phone</dt>
              <dd>{c.phone ? <><a href={`tel:${c.phone}`} className="font-medium hover:underline">{c.phone}</a> · <a href={`https://wa.me/${waPhone}`} target="_blank" rel="noopener noreferrer" className="text-green-700 hover:underline">WhatsApp</a></> : <span className="text-gray-400">Not given (signed up with Google)</span>}</dd>
              <dt className="text-gray-500">Joined</dt>
              <dd>{when(c.createdAt)}{c.joinedVia ? ` · ${c.joinedVia === "app" ? "in the app" : "on the website"}` : ""}</dd>
              <dt className="text-gray-500">Product offers</dt>
              <dd>{offers ? "On" : <span className="font-medium text-gray-600">Turned off by the customer</span>}</dd>
              {canOrders && <>
                <dt className="text-gray-500">Orders</dt>
                <dd>{c.orders}{c.spent > 0 ? ` · ${money(c.spent)} paid` : ""}</dd>
              </>}
            </dl>
          </Card>

          <Card title="Where they use TechRight">
            <ul className="space-y-3 text-sm">
              <li className="flex items-start gap-3">
                <span className="mt-0.5 rounded-full bg-violet-100 px-2 py-0.5 text-[10.5px] font-bold text-violet-700">App</span>
                <span className="min-w-0">
                  {usesApp(c) ? <>
                    <span className="block">{c.lastApp ? `Last seen ${ago(c.lastApp)}` : "Signed up in the app"}</span>
                    {c.devices.length > 0
                      ? c.devices.map((d, i) => <span key={i} className="block text-[12.5px] text-gray-500">{PLATFORM[d.platform] ?? d.platform} · notifications on</span>)
                      : <span className="block text-[12.5px] text-gray-500">Notifications not turned on</span>}
                  </> : <span className="text-gray-500">Not seen in the app</span>}
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 rounded-full bg-sky-100 px-2 py-0.5 text-[10.5px] font-bold text-sky-700">Website</span>
                <span className="text-gray-700">{c.lastWeb ? `Last seen ${ago(c.lastWeb)}` : c.joinedVia === "web" ? "Signed up on the website" : <span className="text-gray-500">Not seen on the website</span>}</span>
              </li>
            </ul>
            <p className="mt-3 text-[11.5px] text-gray-400">Visits are counted while the customer is signed in, from December 2026 on.</p>
          </Card>
        </div>

        <div className="space-y-4">
          {canMessage && (
            <Card title={`Message ${first}`} action={support.length > 0 ? <Link href={`/suntech/messages/${c.id}`} className="text-[13px] font-semibold text-gray-500 hover:text-ink">Full conversation →</Link> : undefined}>
              {support.length > 0 && (
                <ul className="mb-4 space-y-2 text-sm">
                  {support.slice(-4).map((m) => {
                    const w = whoWrote(m);
                    return (
                      <li key={m.id} className={`flex ${w === "customer" ? "justify-start" : "justify-end"}`}>
                        <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 ${w === "customer" ? "bg-gray-100" : w === "ai" ? "bg-sky-50 text-sky-900" : "bg-brand/30"}`}>
                          <div className="mb-0.5 text-[10px] font-bold uppercase tracking-wide opacity-60">{WHO[w]} · {when(m.createdAt)}</div>
                          <p className="line-clamp-4 whitespace-pre-wrap break-words">{m.text}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              <MessageCustomer userId={c.id} firstName={first} push={c.devices.length > 0 && pushConfigured()} when={sendWhenBounds()} />
              {scheduled.some((s) => s.status === "scheduled" || s.status === "failed") && (
                <div className="mt-4 border-t border-gray-100 pt-2">
                  <p className="text-[12px] font-semibold uppercase tracking-wide text-gray-500">Scheduled for {first}</p>
                  <ScheduledList items={scheduled.filter((s) => s.status !== "sent" && s.status !== "cancelled")} showTarget={false} />
                </div>
              )}
            </Card>
          )}

          {canOrders && (
            <Card title="Orders">
              {orders.length === 0 ? <p className="py-4 text-center text-sm text-gray-500">No orders yet.</p> : (
                <ul className="divide-y divide-gray-100">
                  {orders.slice(0, 20).map((o) => (
                    <li key={o.id}>
                      <Link href={`/suntech/orders/${o.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-2 py-2.5 text-sm transition hover:bg-gray-50">
                        <b className="tabular-nums">{o.id}</b>
                        <span className="text-[12px] text-gray-500">{when(o.createdAt)}</span>
                        <span className="flex gap-1.5"><StatusPill status={o.status} /><PayPill paid={o.paymentStatus === "paid"} /></span>
                        <b className="ms-auto tabular-nums">{money(o.total)}</b>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {orders.length > 20 && <p className="mt-2 text-[12px] text-gray-500">Showing the latest 20 of {orders.length}.</p>}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
