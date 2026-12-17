import Link from "next/link";
import { listChats } from "@/lib/ai/chatlog";
import { aiEnabled } from "@/lib/ai/provider";
import { requireStaff } from "@/lib/admin/session";
import { Card, PageHeader, Stat, one, when } from "@/components/admin/ui";

export const dynamic = "force-dynamic";
const FILTERS = [["all", "All"], ["handoff", "Handed to the team"], ["orders", "Order lookups"], ["products", "Product searches"]] as const;
const TOOL_LABEL: Record<string, string> = { search_products: "product search", get_product: "product details", track_order: "order lookup", request_human: "handed to team" };

export default async function ChatsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff("chats.view");
  const sp = await searchParams;
  const f = FILTERS.some(([k]) => k === one(sp.f)) ? one(sp.f)! : "all";
  const all = await listChats();
  const day = new Date().toISOString().slice(0, 10);
  const rows = all.filter((c) => f === "all" || (f === "handoff" && c.tools.includes("request_human")) || (f === "orders" && c.tools.includes("track_order")) || (f === "products" && (c.tools.includes("search_products") || c.tools.includes("get_product")))).slice(0, 200);
  return (
    <div className="space-y-4">
      <PageHeader title="Support chats" sub="What customers asked the website assistant and how it answered. Customers are told an AI is replying; the last 500 exchanges are kept." />
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Assistant" value={aiEnabled() ? "On" : "Off"} sub={aiEnabled() ? `Model: ${process.env.GEMINI_API_KEY ? process.env.GEMINI_MODEL || "gemini-3.1-flash-lite" : "test mode"}` : "Set GEMINI_API_KEY to turn on"} />
        <Stat label="Messages today" value={all.filter((c) => c.at.startsWith(day)).length} sub={`Daily cap ${process.env.AI_DAILY_LIMIT || 400}`} />
        <Stat label="Handed to the team" value={all.filter((c) => c.tools.includes("request_human")).length} sub="Also in Contact messages" />
      </div>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map(([k, label]) => (
          <Link key={k} href={k === "all" ? "/suntech/chats" : `/suntech/chats?f=${k}`} className={`rounded-full px-4 py-2 text-[13px] font-semibold ring-1 transition hover:-translate-y-0.5 ${f === k ? "bg-ink text-white shadow-lg shadow-ink/20 ring-ink" : "bg-white ring-black/10"}`}>{label}</Link>
        ))}
      </div>
      <Card>
        <ul className="divide-y divide-gray-100 text-sm">
          {rows.map((c) => (
            <li key={c.id} className="space-y-2 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-gray-500">
                <span>{when(c.at)} · visitor <span className="font-mono">{c.visitor.slice(0, 6)}</span></span>
                <span className="flex flex-wrap gap-1.5">{c.tools.map((t, i) => <b key={i} className={`rounded-full px-2.5 py-0.5 text-[11px] ${t === "request_human" ? "bg-brand text-ink" : "bg-gray-100 text-gray-600"}`}>{TOOL_LABEL[t] ?? t}</b>)}</span>
              </div>
              <p className="rounded-2xl bg-brand/25 px-3.5 py-2 font-medium">{c.question}</p>
              <p className="whitespace-pre-wrap rounded-2xl bg-gray-50 px-3.5 py-2 text-gray-700">{c.reply}</p>
            </li>
          ))}
          {rows.length === 0 && <li className="py-8 text-center text-gray-500">No chats here yet.</li>}
        </ul>
      </Card>
    </div>
  );
}
