import { targetLabel, type Scheduled } from "@/lib/scheduled";
import { cancelScheduledAction } from "@/app/suntech/group-actions";
import { when } from "./ui";

const STATUS: Record<Scheduled["status"], { text: string; tone: string }> = {
  scheduled: { text: "Scheduled", tone: "bg-brand/25 text-ink" },
  sending: { text: "Sending now", tone: "bg-sky-100 text-sky-700" },
  sent: { text: "Sent", tone: "bg-green-100 text-green-700" },
  cancelled: { text: "Cancelled", tone: "bg-gray-100 text-gray-600" },
  failed: { text: "Failed", tone: "bg-red-100 text-red-700" },
};

/** Scheduled messages: upcoming ones with a Cancel button, then what already went out. */
export default async function ScheduledList({ items, showTarget = true, recent = 5 }: { items: Scheduled[]; showTarget?: boolean; recent?: number }) {
  const upcoming = items.filter((s) => s.status === "scheduled" || s.status === "sending");
  const done = items.filter((s) => s.status !== "scheduled" && s.status !== "sending").slice(0, recent);
  const shown = [...upcoming, ...done];
  if (!shown.length) return null;
  const targets = showTarget ? await Promise.all(shown.map((s) => targetLabel(s.target))) : [];
  return (
    <ul className="divide-y divide-gray-100">
      {shown.map((s, i) => {
        const st = STATUS[s.status];
        return (
          <li key={s.id} className="flex flex-wrap items-start gap-x-3 gap-y-1.5 py-3 text-sm">
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${st.tone}`}>{st.text}</span>
                <b className="tabular-nums">{s.status === "sent" && s.sentAt ? when(s.sentAt) : when(s.sendAt)}</b>
                {showTarget && <span className="text-gray-500">→ {targets[i]}</span>}
              </span>
              {s.title && <span className="mt-1 block font-semibold">{s.title}</span>}
              <span className="mt-0.5 line-clamp-2 block whitespace-pre-wrap break-words text-gray-600">{s.body}</span>
              <span className="mt-1 block text-[11.5px] text-gray-400">
                By {s.createdBy.name}
                {s.status === "sent" && s.sent !== undefined ? ` · reached ${s.sent} customer${s.sent === 1 ? "" : "s"}` : ""}
                {s.status === "cancelled" && s.cancelledBy ? ` · cancelled by ${s.cancelledBy}` : ""}
              </span>
              {s.error && <span className="mt-1 block text-[12px] font-medium text-red-600">{s.error}</span>}
            </span>
            {s.status === "scheduled" && (
              <form action={cancelScheduledAction}>
                <input type="hidden" name="id" value={s.id} />
                <button className="rounded-full px-3 py-1.5 text-[13px] font-semibold text-red-600 ring-1 ring-red-200 transition hover:bg-red-50">Cancel</button>
              </form>
            )}
          </li>
        );
      })}
    </ul>
  );
}
