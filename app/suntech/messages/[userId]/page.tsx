import Link from "next/link";
import { notFound } from "next/navigation";
import { findUserById } from "@/lib/auth";
import { listSupportThreads, supportStamp } from "@/lib/inbox";
import { requireStaff } from "@/lib/admin/session";
import { can } from "@/lib/admin/perms";
import { Avatar, Card, PageHeader, when } from "@/components/admin/ui";
import { ConversationLive } from "./ConversationLive";

export const dynamic = "force-dynamic";
const WHO = { customer: "Customer", ai: "AI assistant", staff: "Team" } as const;

/** One customer's Support conversation in full, with the reply box under it. */
export default async function ConversationPage({ params }: { params: Promise<{ userId: string }> }) {
  const staff = await requireStaff("messages.reply");
  const { userId } = await params;
  const threads = await listSupportThreads();
  const t = threads.find((x) => x.userId === userId);
  if (!t) notFound();
  const u = await findUserById(userId);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/suntech/messages" className="text-sm font-semibold text-gray-500 hover:text-ink">← Customer messages</Link>
        {u && can(staff, "customers.view") && <Link href={`/suntech/customers/${userId}`} className="text-sm font-semibold text-gray-500 hover:text-ink">Customer details →</Link>}
      </div>
      <PageHeader title={u?.name ?? "Unknown customer"} sub={[u?.email, u?.phone].filter(Boolean).join(" · ")} right={
        t.waitingForTeam ? <span className="rounded-full bg-brand px-3 py-1 text-[12px] font-bold text-ink">Needs a reply</span>
          : t.state === "team_active" ? <span className="rounded-full bg-green-100 px-3 py-1 text-[12px] font-bold text-green-700">Team replied</span>
          : <span className="rounded-full bg-gray-100 px-3 py-1 text-[12px] font-bold text-gray-600">AI answering</span>
      } />
      <Card>
        <div className="mb-3 flex items-center gap-3"><Avatar name={u?.name ?? "?"} /><span className="text-[12px] text-gray-500">{t.messages.length} messages · last {when(t.lastAt)}</span></div>
        <ConversationLive userId={t.userId} stamp={await supportStamp(threads)} customerName={u?.name ?? "The customer"}>
          {t.messages.map((m) => {
            const w = m.by ?? (m.dir === "out" ? "customer" : "staff");
            return (
              <li key={m.id} className={`flex ${w === "customer" ? "justify-start" : "justify-end"}`}>
                <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 ${w === "customer" ? "bg-gray-100" : w === "ai" ? "bg-sky-50 text-sky-900" : "bg-brand/30"}`}>
                  <div className="mb-0.5 text-[10px] font-bold uppercase tracking-wide opacity-60">{WHO[w]} · {when(m.createdAt)}{m.needsHuman ? " · handed to team" : ""}</div>
                  <p className="whitespace-pre-wrap break-words">{m.text}</p>
                </div>
              </li>
            );
          })}
        </ConversationLive>
      </Card>
    </div>
  );
}
