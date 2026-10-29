import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getOrdersByUser } from "@/lib/db";
import { listMessages } from "@/lib/inbox";
import { aiEnabled } from "@/lib/ai/provider";
import { MSG_ICON } from "@/lib/inboxTypes";
import { T } from "@/components/I18n";
import OrderTimeline from "@/components/OrderTimeline";
import StatusBadge from "@/components/StatusBadge";
import CopyButton from "@/components/CopyButton";
import Reveal from "@/components/Reveal";
import CountUp from "@/components/CountUp";
import Greeting from "@/components/Greeting";
import MessageLine from "@/components/MessageLine";
import OrdersList from "@/components/OrdersList";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/signin?next=/account");
  const [orders, messages] = await Promise.all([getOrdersByUser(user.id), listMessages(user.id)]);
  const recent = messages.filter((m) => m.type === "system" || m.dir === "in").slice(-3).reverse();
  const unread = messages.filter((m) => m.dir === "in" && !m.read).length;

  const spent = orders.filter((o) => o.paymentStatus === "paid").reduce((s, o) => s + o.total, 0);
  const inTransit = orders.filter((o) => o.status !== "delivered" && o.status !== "cancelled").length;
  const latest = orders.find((o) => o.status !== "delivered" && o.status !== "cancelled") ?? orders[0];

  const stats = [
    { k: "statOrders", v: orders.length, icon: "🛍️", money: false },
    { k: "statSpent", v: spent, icon: "💰", money: true },
    { k: "statTransit", v: inTransit, icon: "🚚", money: false },
  ];
  const actions = [
    { href: "/", k: "qaShop", icon: "🛒" },
    { href: "/track", k: "qaTrack", icon: "📍" },
    { href: "/account/inbox", k: "qaSupport", icon: "💬" },
    { href: "/wishlist", k: "wishlist", icon: "❤️" },
  ];

  return (
    <div className="space-y-4">
        {/* Overview */}
        <section id="overview" className="relative scroll-mt-28 overflow-hidden rounded-card bg-ink p-6 text-white shadow-card">
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 animate-glow rounded-full bg-brand opacity-30 blur-[70px]" />
          <div className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 animate-float rounded-full bg-brand/20 blur-[60px]" />
          <h1 className="relative text-xl font-bold tracking-tight sm:text-2xl md:text-3xl"><Greeting name={user.name.split(" ")[0]} /> <span className="inline-block origin-bottom-right animate-[wiggle_1.6s_ease-in-out_1]">👋</span></h1>
          <p className="relative mt-1 text-sm text-white/70"><T k="dashSub" /></p>
          <div className="relative mt-5 grid grid-cols-3 gap-2 sm:gap-3">
            {stats.map((s, i) => (
              <div key={s.k} className="animate-[fadeUp_.6s_ease-out_both] min-w-0 rounded-2xl bg-white/10 p-2.5 backdrop-blur sm:p-3 transition hover:-translate-y-1 hover:bg-white/15" style={{ animationDelay: `${150 + i * 120}ms` }}>
                <div className="text-lg">{s.icon}</div>
                <div className="whitespace-nowrap text-[15px] font-bold text-brand sm:text-lg md:text-2xl"><CountUp value={s.v} money={s.money} /></div>
                <div className="text-[11px] text-white/70"><T k={s.k} /></div>
              </div>
            ))}
          </div>
        </section>

        {/* Quick actions */}
        <Reveal>
          <section aria-label="Quick actions" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {actions.map((a) => (
              <Link key={a.k} href={a.href} className="group flex flex-col items-center gap-1.5 rounded-card bg-white p-4 text-center shadow-card transition duration-300 hover:-translate-y-1 hover:bg-brand hover:shadow-lg">
                <span className="text-2xl transition group-hover:scale-125">{a.icon}</span>
                <span className="text-[13px] font-semibold text-ink"><T k={a.k} /></span>
              </Link>
            ))}
          </section>
        </Reveal>

        {/* AI support assistant */}
        {aiEnabled() && (
          <Reveal>
            <section className="relative overflow-hidden rounded-card bg-gradient-to-br from-ink via-[#2a2f3a] to-[#3a3f4c] p-5 text-white shadow-card md:p-6">
              <div className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 animate-glow rounded-full bg-brand opacity-30 blur-[60px]" />
              <div className="relative flex flex-wrap items-center gap-4">
                <span className="grid h-14 w-14 shrink-0 animate-float place-items-center rounded-2xl bg-brand text-3xl shadow-lg shadow-brand/30">🤖</span>
                <div className="min-w-0 flex-1 basis-48">
                  <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight"><T k="dashAiTitle" /><span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-70" /><span className="relative inline-flex h-2 w-2 rounded-full bg-green-400" /></span></h2>
                  <p className="mt-0.5 text-sm text-white/70"><T k="dashAiSub" /></p>
                </div>
                <Link href="/account/inbox?ask=" className="rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-ink shadow-lg shadow-brand/20 transition hover:scale-105 hover:bg-white"><T k="dashAiCta" /></Link>
              </div>
              <div className="relative mt-4 flex flex-wrap gap-2">
                {([["chatS2", "Where is my order?"], ["chatS1", "Help me choose a laptop"], ["chatS3", "What are your delivery and returns terms?"]] as const).map(([k, q]) => (
                  <Link key={k} href={`/account/inbox?ask=${encodeURIComponent(q)}`} className="rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold ring-1 ring-white/20 transition hover:bg-brand hover:text-ink"><T k={k} /></Link>
                ))}
              </div>
            </section>
          </Reveal>
        )}

        {/* Latest order tracking */}
        {latest && (
          <Reveal><section className="rounded-card bg-white p-5 shadow-card">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-bold text-ink"><T k="activeOrder" /> · <span className="font-normal text-gray-500">{latest.id}</span></h2>
              <StatusBadge status={latest.status} />
            </div>
            <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl bg-page p-3">
              <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
                <div className="text-[11px] uppercase tracking-widest text-gray-500"><T k="trackingNumber" /></div>
                <div className="break-all font-mono font-bold text-ink">{latest.trackingNumber}</div>
              </div>
              <CopyButton value={latest.trackingNumber} />
              <Link href={`/order/${latest.id}`} className="rounded-full border border-gray-300 px-3.5 py-1.5 text-xs font-bold text-ink hover:bg-white"><T k="viewOrder" /></Link>
            </div>
            <OrderTimeline order={latest} />
          </section></Reveal>
        )}

        {/* Orders */}
        {/* Recent orders */}
        <Reveal>
          <section className="rounded-card bg-white p-5 shadow-card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold text-ink"><T k="dashOrders" /></h2>
              {orders.length > 3 && <Link href="/account/orders" className="text-sm font-semibold text-brand-dark hover:underline"><T k="viewAll" /></Link>}
            </div>
            <OrdersList orders={orders.slice(0, 3)} />
          </section>
        </Reveal>

        {/* Recent messages */}
        <Reveal>
          <section className="rounded-card bg-white p-5 shadow-card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-bold text-ink"><T k="recentMessages" />{unread > 0 && <span className="grid h-5 min-w-5 animate-pop place-items-center rounded-full bg-brand px-1.5 text-[11px] font-bold text-ink">{unread}</span>}</h2>
              <Link href="/account/inbox" className="text-sm font-semibold text-brand-dark hover:underline"><T k="viewAll" /></Link>
            </div>
            {recent.length === 0 ? <p className="py-4 text-center text-sm text-gray-500"><T k="inboxEmpty" /></p> : (
              <ul className="divide-y">{recent.map((m) => <MessageLine key={m.id} m={m} icon={MSG_ICON[m.code ?? "welcome"] ?? "💬"} />)}</ul>
            )}
          </section>
        </Reveal>
    </div>
  );
}
