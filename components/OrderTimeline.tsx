import { ORDER_STEPS, type Order } from "@/lib/db";
import { STATUS_KEY, fmtDate } from "@/lib/orderUi";
import { Check } from "./Icons";
import { T } from "./I18n";

/** Tracking progress: Placed → Confirmed → Packed → Out for delivery → Delivered. */
export default function OrderTimeline({ order }: { order: Pick<Order, "status" | "history"> }) {
  if (order.status === "cancelled")
    return <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-sale"><T k="ordCancelled" /> · {fmtDate(order.history[order.history.length - 1].at, true)}</p>;

  const current = ORDER_STEPS.indexOf(order.status as (typeof ORDER_STEPS)[number]);
  const complete = order.status === "delivered"; // once delivered, the last step is ticked too instead of "in progress"
  return (
    <ol className="grid gap-4 sm:grid-cols-5 sm:gap-2">
      {ORDER_STEPS.map((step, i) => {
        const done = i < current || complete, now = i === current && !complete;
        const at = order.history.find((h) => h.status === step)?.at;
        return (
          <li key={step} className="relative flex items-start gap-3 sm:flex-col sm:items-center sm:text-center">
            {/* connector line */}
            {i < ORDER_STEPS.length - 1 && (
              <span aria-hidden className={`absolute start-[15px] top-8 h-[calc(100%+1rem-2rem)] w-0.5 sm:start-1/2 sm:top-[15px] sm:h-0.5 sm:w-full ${i < current ? "bg-green-500" : "bg-gray-200"}`} />
            )}
            <span className={`relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold ${done ? "bg-green-500 text-white" : now ? "bg-brand text-ink ring-4 ring-brand/30" : "bg-gray-200 text-gray-400"}`}>
              {now && <span aria-hidden className="absolute inset-0 -z-10 animate-ping rounded-full bg-brand/60" />}
              {done ? <Check /> : i + 1}
            </span>
            <span>
              <span className={`block text-[13px] font-semibold ${i <= current ? "text-ink" : "text-gray-400"}`}><T k={STATUS_KEY[step]} /></span>
              {at && <span className="block text-[11px] text-gray-500">{fmtDate(at, true)}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
