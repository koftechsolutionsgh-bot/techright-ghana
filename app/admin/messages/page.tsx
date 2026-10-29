import Link from "next/link";
import { findUserById } from "@/lib/auth";
import { listSupportThreads } from "@/lib/inbox";
import { requireStaff } from "@/lib/admin/session";
import { Avatar, Card, Notice, PageHeader, btn, input, one, when } from "@/components/admin/ui";
import { replyToCustomerAction } from "../message-actions";

export const dynamic = "force-dynamic";
const WHO = { customer: "Customer", ai: "AI assistant", staff: "Team" } as const;

export default async function MessagesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff("messages.reply");
  const sp = await searchParams;
  const view = one(sp.view) === "all" ? "all" : "waiting";
  const threads = await listSupportThreads();
  const shown = (view === "all" ? threads : threads.filter((t) => t.waitingForTeam)).slice(0, 60);
  const waiting = threads.filter((t) => t.waitingForTeam).length;
  const users = new Map(await Promise.all(shown.map(async (t) => [t.userId, await findUserById(t.userId)] as const)));
  return (
    <div className="space-y-4">
      <PageHeader title="Customer messages" sub="Conversations from customers' account Support chat. The AI assistant answers first; it flags a conversation here when a person needs to step in, and stays out once you reply." />
      <Notice ok={one(sp.ok)} err={one(sp.err)} />
      <div className="flex flex-wrap gap-2">
        <Link href="/admin/messages" className={`rounded-full px-4 py-2 text-[13px] font-semibold ring-1 transition hover:-translate-y-0.5 ${view === "waiting" ? "bg-ink text-white shadow-lg shadow-ink/20 ring-ink" : "bg-white ring-black/10"}`}>Needs a reply ({waiting})</Link>
        <Link href="/admin/messages?view=all" className={`rounded-full px-4 py-2 text-[13px] font-semibold ring-1 transition hover:-translate-y-0.5 ${view === "all" ? "bg-ink text-white shadow-lg shadow-ink/20 ring-ink" : "bg-white ring-black/10"}`}>All conversations ({threads.length})</Link>
      </div>
      {shown.length === 0 && <Card><p className="py-8 text-center text-sm text-gray-500">{view === "waiting" ? "Nothing is waiting for you. The assistant is handling the rest." : "No customer messages yet."}</p></Card>}
      {shown.map((t) => {
        const u = users.get(t.userId);
        return (
          <Card key={t.userId}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <Avatar name={u?.name ?? "?"} />
                <div className="min-w-0">
                  <b className="block truncate">{u?.name ?? "Unknown customer"}</b>
                  <span className="block truncate text-[12px] text-gray-500">{u?.email}{u?.phone ? ` · ${u.phone}` : ""}</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                {t.waitingForTeam ? <span className="rounded-full bg-brand px-2.5 py-1 text-ink">Needs a reply</span>
                  : t.state === "team_active" ? <span className="rounded-full bg-green-100 px-2.5 py-1 text-green-700">Team replied</span>
                  : <span className="rounded-full bg-gray-100 px-2.5 py-1 text-gray-600">AI answering</span>}
                <span className="font-normal text-gray-500">{when(t.lastAt)}</span>
              </div>
            </div>
            <ul className="mt-4 space-y-2 text-sm">
              {t.messages.slice(-8).map((m) => {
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
            </ul>
            <form action={replyToCustomerAction} className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
              <input type="hidden" name="userId" value={t.userId} />
              <textarea name="text" required minLength={2} maxLength={2000} rows={2} placeholder="Write your reply. The customer sees it in their account inbox." className={`${input} min-h-[44px] flex-1 resize-y`} />
              <button className={btn}>Send reply</button>
            </form>
          </Card>
        );
      })}
    </div>
  );
}
