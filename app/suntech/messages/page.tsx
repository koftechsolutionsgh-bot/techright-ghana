import Link from "next/link";
import { findUserById } from "@/lib/auth";
import { listSupportThreads, supportStamp } from "@/lib/inbox";
import LiveRefresh from "@/components/admin/LiveRefresh";
import { requireStaff } from "@/lib/admin/session";
import { Avatar, Card, Notice, PageHeader, one, when } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

/** Inbox list: one row per customer with their name, their latest message and how many they have sent. */
export default async function MessagesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff("messages.reply");
  const sp = await searchParams;
  const view = one(sp.view) === "all" ? "all" : "waiting";
  const threads = await listSupportThreads();
  const shown = (view === "all" ? threads : threads.filter((t) => t.waitingForTeam)).slice(0, 100);
  const waiting = threads.filter((t) => t.waitingForTeam).length;
  const users = new Map(await Promise.all(shown.map(async (t) => [t.userId, await findUserById(t.userId)] as const)));
  const fromCustomer = (m: { by?: string; dir: string }) => (m.by ?? (m.dir === "out" ? "customer" : "staff")) === "customer";
  return (
    <div className="space-y-4">
      <LiveRefresh stamp={await supportStamp(threads)} url="/api/admin/messages/stamp" />
      <PageHeader title="Customer messages" sub="Open a conversation to read it in full and reply. New messages appear here by themselves." />
      <Notice ok={one(sp.ok)} err={one(sp.err)} />
      <div className="flex flex-wrap gap-2">
        <Link href="/suntech/messages" className={`rounded-full px-4 py-2 text-[13px] font-semibold ring-1 transition hover:-translate-y-0.5 ${view === "waiting" ? "bg-ink text-white shadow-lg shadow-ink/20 ring-ink" : "bg-white ring-black/10"}`}>Needs a reply ({waiting})</Link>
        <Link href="/suntech/messages?view=all" className={`rounded-full px-4 py-2 text-[13px] font-semibold ring-1 transition hover:-translate-y-0.5 ${view === "all" ? "bg-ink text-white shadow-lg shadow-ink/20 ring-ink" : "bg-white ring-black/10"}`}>All conversations ({threads.length})</Link>
      </div>
      <Card>
        {shown.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-500">{view === "waiting" ? "Nothing is waiting for you. The assistant is handling the rest." : "No customer messages yet."}</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {shown.map((t) => {
              const u = users.get(t.userId);
              const theirs = t.messages.filter(fromCustomer);
              const last = theirs[theirs.length - 1];
              return (
                <li key={t.userId}>
                  <Link href={`/suntech/messages/${t.userId}`} className="flex items-center gap-3.5 rounded-2xl px-2 py-3 transition hover:bg-gray-50">
                    <span className="relative shrink-0">
                      <Avatar name={u?.name ?? "?"} />
                      {t.waitingForTeam && <span title="Needs a reply" className="absolute -end-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-white bg-brand" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <b className="truncate text-sm">{u?.name ?? "Unknown customer"}</b>
                        <span className="shrink-0 text-[11.5px] text-gray-500">{when(last?.createdAt ?? t.lastAt)}</span>
                      </span>
                      <span className="mt-0.5 flex items-center justify-between gap-3">
                        <span className={`truncate text-[13px] ${t.waitingForTeam ? "font-medium text-ink" : "text-gray-500"}`}>{last?.text ?? "—"}</span>
                        <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-bold text-gray-600" title={`${theirs.length} message${theirs.length === 1 ? "" : "s"} sent`}>{theirs.length}</span>
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
