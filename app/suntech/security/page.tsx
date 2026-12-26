import Link from "next/link";
import { requireStaff } from "@/lib/admin/session";
import { KEEP_DAYS, securityReport, type Visitor } from "@/lib/security/log";
import { hostReportsSince } from "@/lib/security/hostReports";
import { Card, PageHeader, Stat, one, when } from "@/components/admin/ui";
import { AlertIcon, ChatIcon, ShieldIcon, UsersIcon } from "@/components/admin/Icons";

export const dynamic = "force-dynamic";

const PERIODS = [{ days: 1, label: "24 hours" }, { days: 7, label: "7 days" }, { days: KEEP_DAYS, label: `${KEEP_DAYS} days` }];
const SHOWS = [{ key: "all", label: "All" }, { key: "attack", label: "Attackers" }, { key: "ai", label: "AI bots" }] as const;
const MAX_ROWS = 100;

const chip = (on: boolean) => `rounded-full px-4 py-2 text-[13px] font-semibold ring-1 transition hover:-translate-y-0.5 ${on ? "bg-ink text-white shadow-lg shadow-ink/20 ring-ink" : "bg-white ring-black/10"}`;

function Tag({ v }: { v: Visitor }) {
  const [text, tone] = v.kind === "ai" ? ["AI bot", "bg-sky-100 text-sky-800"] : v.high ? ["Attack", "bg-red-100 text-red-700"] : ["Snooping", "bg-amber-100 text-amber-800"];
  return <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${tone}`}>{text}</span>;
}

function Row({ v }: { v: Visitor }) {
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <span className="flex min-w-0 flex-wrap items-center gap-2"><b className="break-all font-mono text-[15px]">{v.ip === "unknown" ? "IP not known" : v.ip}</b><Tag v={v} /></span>
        <span className="text-[12px] text-gray-500">Last seen {when(v.last)}</span>
      </div>
      <p className="mt-1.5 text-sm"><b>{v.system}</b> · {v.program} · {v.device}</p>
      <p className="mt-1 text-sm text-gray-600">{v.what.slice(0, 3).map((w) => `${w.name}: ${w.count.toLocaleString("en-GH")}`).join(" · ")}{v.what.length > 3 && ` · and ${v.what.length - 3} more`}</p>
      <details className="mt-2 text-[13px]">
        <summary className="inline-block cursor-pointer py-1 font-semibold text-gray-700 underline underline-offset-2">Details</summary>
        <dl className="mt-1.5 space-y-2.5 rounded-2xl bg-gray-50 px-4 py-3 text-gray-700">
          <div><dt className="font-semibold">First seen</dt><dd>{when(v.first)}</dd></div>
          {v.what.length > 3 && <div><dt className="font-semibold">Everything it did</dt><dd>{v.what.map((w) => `${w.name}: ${w.count}`).join(" · ")}</dd></div>}
          <div><dt className="font-semibold">Pages it asked for (latest first)</dt>{v.paths.map((p) => <dd key={p} className="break-all font-mono text-[12px]">{p}</dd>)}</div>
          {v.via.length > 0 && <div><dt className="font-semibold">Other addresses it claimed (these can be made up)</dt><dd className="break-all font-mono text-[12px]">{v.via.join(", ")}</dd></div>}
          <div><dt className="font-semibold">How it introduced itself</dt>{v.userAgents.map((u) => <dd key={u} className="break-all font-mono text-[12px]">{u || "(nothing)"}</dd>)}</div>
        </dl>
      </details>
    </li>
  );
}

/** Owner only: who has been attacking the site and which AI bots visit it (lib/security). */
export default async function SecurityPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff("security.view");
  const sp = await searchParams;
  const days = PERIODS.find((p) => String(p.days) === one(sp.days))?.days ?? 1;
  const show = SHOWS.find((s) => s.key === one(sp.show))?.key ?? "all";
  const r = await securityReport(days);
  const rows = r.visitors.filter((v) => show === "all" || v.kind === show);
  const reports = show === "ai" ? [] : hostReportsSince(Date.now() - days * 864e5);
  const link = (d: number, s: string) => `/suntech/security?days=${d}&show=${s}`;
  return (
    <div className="space-y-4">
      <PageHeader title="Security" sub="Hackers and AI bots that came to the site. A listing means they tried, not that they got in." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Attackers (IPs)" value={r.attackers} sub={`${r.highRisk} doing more than snooping`} tone={r.highRisk ? "text-red-600" : ""} icon={<UsersIcon className="h-5 w-5" />} accent="bg-red-100 text-red-600" />
        <Stat label="Attack attempts" value={r.attacks.toLocaleString("en-GH")} icon={<AlertIcon className="h-5 w-5" />} accent="bg-amber-100 text-amber-700" />
        <Stat label="AI bots" value={r.aiBots} sub="Different kinds" icon={<ShieldIcon className="h-5 w-5" />} accent="bg-sky-100 text-sky-700" />
        <Stat label="AI bot visits" value={r.aiVisits.toLocaleString("en-GH")} icon={<ChatIcon className="h-5 w-5" />} accent="bg-sky-100 text-sky-700" />
      </div>
      <div className="flex flex-wrap justify-between gap-3">
        <nav aria-label="Who to show" className="flex flex-wrap gap-2">{SHOWS.map((s) => <Link key={s.key} href={link(days, s.key)} aria-current={show === s.key ? "page" : undefined} className={chip(show === s.key)}>{s.label}</Link>)}</nav>
        <nav aria-label="Period" className="flex flex-wrap gap-2">{PERIODS.map((p) => <Link key={p.days} href={link(p.days, show)} aria-current={days === p.days ? "page" : undefined} className={chip(days === p.days)}>{p.label}</Link>)}</nav>
      </div>
      {r.full && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-100">There was so much traffic on at least one day that recording stopped until the next day. Real numbers are higher.</p>}
      {reports.map((h) => (
        <Card key={h.id} title="Report from Hostinger">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><b className="text-lg">{h.title}</b><span className="text-[12px] text-gray-500">{when(h.start)} to {when(h.end)}</span></div>
          <p className="mt-1 text-sm text-gray-600">{h.summary}</p>
          <dl className="mt-3 divide-y divide-gray-100 text-sm">
            {h.facts.map((f) => <div key={f.label} className="flex justify-between gap-4 py-2"><dt className="text-gray-600">{f.label}</dt><dd className="text-end font-semibold">{f.value}</dd></div>)}
          </dl>
          <p className="mt-2 rounded-2xl bg-gray-50 px-4 py-3 text-[13px] leading-relaxed text-gray-700">{h.note}</p>
        </Card>
      ))}
      <Card title="Seen by this site">
        <ul className="divide-y divide-gray-100">
          {rows.slice(0, MAX_ROWS).map((v) => <Row key={`${v.kind}|${v.ip}`} v={v} />)}
          {rows.length === 0 && <li className="py-6 text-center text-sm text-gray-500">Nothing recorded in this period.</li>}
        </ul>
        {rows.length > MAX_ROWS && <p className="pt-3 text-center text-[12px] text-gray-500">Showing the latest {MAX_ROWS} of {rows.length}.</p>}
      </Card>
      <p className="text-[12px] leading-relaxed text-gray-500">The system comes from what each visitor sends, and a skilled attacker can fake it or hide behind someone else&apos;s IP. Many phones on one mobile network can share an IP. A wrong staff password may just be a colleague&apos;s typing mistake. Records are deleted after {KEEP_DAYS} days. Reports from Hostinger are added by hand and are not counted in the numbers above.</p>
    </div>
  );
}
