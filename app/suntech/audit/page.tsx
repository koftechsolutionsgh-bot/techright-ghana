import { listAudit } from "@/lib/admin/audit";
import { requireStaff } from "@/lib/admin/session";
import { Avatar, Card, PageHeader, one, when } from "@/components/admin/ui";
import Link from "next/link";

export const dynamic = "force-dynamic";
const TYPES = ["order", "product", "staff"];

const fmt = (v: unknown) => (v == null ? "" : JSON.stringify(v));

export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff("audit.view");
  const sp = await searchParams;
  const type = TYPES.includes(one(sp.type) ?? "") ? one(sp.type) : undefined;
  const rows = await listAudit({ limit: 200, targetType: type });
  return (
    <div className="space-y-4">
      <PageHeader title="Audit log" sub="Who changed what, and when. Entries can't be edited or removed from the admin." />
      <div className="flex gap-2">
        {[undefined, ...TYPES].map((t) => (
          <Link key={t ?? "all"} href={t ? `/suntech/audit?type=${t}` : "/suntech/audit"} className={`rounded-full px-4 py-2 text-[13px] font-semibold capitalize ring-1 transition hover:-translate-y-0.5 ${type === t ? "bg-ink text-white shadow-lg shadow-ink/20 ring-ink" : "bg-white ring-black/10"}`}>{t ?? "All"}</Link>
        ))}
      </div>
      <Card>
        <ul className="divide-y divide-gray-100 text-sm">
          {rows.map((a) => (
            <li key={a.id} className="flex gap-3 py-3.5">
              <Avatar name={a.actorName} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2"><b className="rounded-full bg-gray-100 px-2.5 py-0.5 text-[12px]">{a.action}</b><span className="text-[12px] text-gray-500">{when(a.createdAt)}</span></div>
                <p className="mt-1 text-gray-600">{a.actorName}{a.targetType && <> · {a.targetType} <span className="font-semibold text-ink">{a.targetId}</span></>}</p>
                {a.reason && <p className="mt-0.5">“{a.reason}”</p>}
                {(a.before != null || a.after != null) && <p className="mt-1.5 break-words rounded-xl bg-gray-50 px-3 py-2 font-mono text-[12px] text-gray-500">{fmt(a.before)} → {fmt(a.after)}</p>}
              </div>
            </li>
          ))}
          {rows.length === 0 && <li className="py-6 text-center text-gray-500">Nothing recorded yet.</li>}
        </ul>
      </Card>
    </div>
  );
}
