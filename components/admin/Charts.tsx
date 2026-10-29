import { Card, money } from "./ui";

/*
 * Charts for the Today screen, drawn as plain HTML (no chart library).
 * Colours follow the reference data-viz palette: one blue ramp for the single "revenue" series (light = earlier days,
 * dark = today), and categorical slots 1-3 (blue, orange, aqua) for the three payment methods, which validate together.
 * Both charts are labelled directly and have a table view, so colour is never the only way to read them.
 */
export interface Day { date: string; label: string; total: number; orders: number }

const BAR_PAST = "#86b6ef", BAR_TODAY = "#2a78d6";

export function RevenueBars({ days }: { days: Day[] }) {
  const max = Math.max(...days.map((d) => d.total), 1);
  const peak = days.reduce((a, d) => (d.total > a.total ? d : a), days[0]);
  const sum = days.reduce((s, d) => s + d.total, 0);
  return (
    <Card title="Revenue, last 7 days" action={<span className="text-[13px] font-bold text-ink">{money(sum)}</span>} className="h-full">
      <div role="img" aria-label={`Paid revenue per day for the last 7 days, total ${money(sum)}. Best day ${peak.label} at ${money(peak.total)}.`} className="relative mt-2">
        <div className="flex h-44 items-end gap-2 border-b border-gray-200 sm:gap-3">
          {days.map((d, i) => {
            const h = Math.max(d.total > 0 ? 4 : 0, (d.total / max) * 100);
            const isToday = i === days.length - 1, show = isToday || d === peak;
            return (
              <div key={d.date} className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end">
                {show && d.total > 0 && <span className="mb-1 whitespace-nowrap text-[11px] font-bold text-ink">{money(d.total).replace("GH₵ ", "")}</span>}
                <div className="pointer-events-none absolute bottom-full z-10 mb-1 hidden -translate-y-1 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-lg group-hover:block">
                  {d.label}: {money(d.total)} · {d.orders} order{d.orders === 1 ? "" : "s"}
                </div>
                <div className="adm-anim w-full origin-bottom rounded-t-[4px] transition-[filter] duration-200 group-hover:brightness-95" style={{ height: `${h}%`, background: isToday ? BAR_TODAY : BAR_PAST, animation: `growY .7s ${i * 60}ms ease-out both` }} />
              </div>
            );
          })}
        </div>
        <div className="mt-2 flex gap-2 sm:gap-3">
          {days.map((d, i) => <span key={d.date} className={`min-w-0 flex-1 text-center text-[11px] ${i === days.length - 1 ? "font-bold text-ink" : "text-gray-500"}`}>{d.label}</span>)}
        </div>
      </div>
      <details className="mt-3 text-[12px] text-gray-500">
        <summary className="cursor-pointer font-semibold text-gray-600">View as table</summary>
        <table className="mt-2 w-full text-left"><thead><tr><th className="py-1 font-semibold">Day</th><th className="py-1 font-semibold">Orders</th><th className="py-1 text-right font-semibold">Revenue</th></tr></thead>
          <tbody>{days.map((d) => <tr key={d.date} className="border-t border-gray-100"><td className="py-1">{d.label} {d.date.slice(5)}</td><td>{d.orders}</td><td className="text-right">{money(d.total)}</td></tr>)}</tbody></table>
      </details>
    </Card>
  );
}

export interface Slice { key: string; label: string; total: number; color: string }

export function MixBar({ slices }: { slices: Slice[] }) {
  const total = slices.reduce((s, x) => s + x.total, 0);
  return (
    <Card title="How customers paid today" className="flex h-full flex-col">
      {total === 0 ? (
        <p className="rounded-2xl bg-gray-50 px-4 py-8 text-center text-sm text-gray-500">No paid orders yet today.</p>
      ) : (
        <div role="img" aria-label={`Payment mix today: ${slices.map((s) => `${s.label} ${Math.round((s.total / total) * 100)}%`).join(", ")}`}>
          <div className="mt-1 flex h-4 gap-[2px] overflow-hidden rounded-full">
            {slices.filter((s) => s.total > 0).map((s) => <span key={s.key} className="adm-anim block h-full origin-left first:rounded-l-full last:rounded-r-full" style={{ width: `${(s.total / total) * 100}%`, background: s.color, animation: "growX .8s ease-out both" }} />)}
          </div>
        </div>
      )}
      <ul className="mb-4 mt-4 space-y-2.5">
        {slices.map((s) => (
          <li key={s.key} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2.5"><span className="h-3 w-3 shrink-0 rounded-[4px]" style={{ background: s.color }} /><span className="truncate font-medium text-ink">{s.label}</span></span>
            <span className="shrink-0 text-right"><b>{money(s.total)}</b>{total > 0 && <span className="ml-2 text-[12px] text-gray-500">{Math.round((s.total / total) * 100)}%</span>}</span>
          </li>
        ))}
      </ul>
      <div className="mt-auto flex items-center justify-between border-t border-gray-100 pt-3.5 text-sm"><span className="font-semibold text-gray-500">Total paid today</span><b className="text-base">{money(total)}</b></div>
    </Card>
  );
}
