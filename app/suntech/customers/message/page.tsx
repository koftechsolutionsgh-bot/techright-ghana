import Link from "next/link";
import { requireStaff } from "@/lib/admin/session";
import { audienceCounts, AUDIENCES, TITLE_MAX, BODY_MAX, type Audience } from "@/lib/groupMessage";
import { pushConfigured } from "@/lib/push";
import { deliverDue, listScheduled, sendWhenBounds } from "@/lib/scheduled";
import ScheduledList from "@/components/admin/ScheduledList";
import { Card, PageHeader, one } from "@/components/admin/ui";
import GroupForm from "./GroupForm";

export const dynamic = "force-dynamic";

/** Write once, send to a group: app users (the usual choice), website users or everyone. */
export default async function GroupMessagePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff("messages.broadcast");
  const sp = await searchParams;
  // Opening the page also sends anything overdue, in case the server's own minute timer was asleep.
  await deliverDue().catch((e) => console.error("scheduled messages:", e));
  const [counts, scheduled] = await Promise.all([audienceCounts(), listScheduled((s) => s.target.kind === "group")]);
  const start = (["app", "web", "all"] as const).find((a) => a === one(sp.to)) ?? "app";
  const groups = (Object.keys(AUDIENCES) as Audience[]).map((id) => ({ id, label: AUDIENCES[id].label, ...counts[id] }));
  return (
    <div className="space-y-4">
      <Link href="/suntech/customers" className="text-sm font-semibold text-gray-500 hover:text-ink">← Customers</Link>
      <PageHeader title="Message a group" sub={`Customers get it in their inbox on the website and in the app${pushConfigured() ? ", and app users with notifications on also get it on their phone" : ""}. Send a test to yourself first.`} />
      <Card>
        <GroupForm groups={groups} start={start} titleMax={TITLE_MAX} bodyMax={BODY_MAX} when={sendWhenBounds()} />
      </Card>
      {scheduled.length > 0 && (
        <Card title="Scheduled and recent">
          <ScheduledList items={scheduled} recent={10} />
        </Card>
      )}
      <p className="px-1 text-[12px] text-gray-500">
        A customer counts as an app user once they have used the app while signed in (recorded from December 2026) or turned on its notifications, so this group grows as more customers open the app.
      </p>
    </div>
  );
}
