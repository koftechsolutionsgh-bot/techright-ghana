"use client";
import { useEffect, useState } from "react";
import { SCHEDULE } from "@/lib/contactInfo";
import { useT } from "./I18n";
import { fmtHour } from "./OpenStatus";

const ROWS = [
  { key: "hoursMonFri", days: [1, 2, 3, 4, 5] },
  { key: "daySat", days: [6] },
  { key: "daySun", days: [0] },
] as const;

export default function HoursCard() {
  const t = useT();
  const [today, setToday] = useState<number | null>(null);
  useEffect(() => setToday(new Date().getUTCDay()), []);
  return (
    <div className="group rounded-card bg-white p-4 shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-lg">
      <div className="flex items-center gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ink text-xl transition group-hover:scale-110">🕒</span>
        <span className="block text-[12px] text-gray-500">{t("openingHours")}</span>
      </div>
      <ul className="mt-3 divide-y divide-gray-100 text-sm">
        {ROWS.map((r) => {
          const hrs = SCHEDULE[r.days[0]];
          const isToday = today !== null && (r.days as readonly number[]).includes(today);
          return (
            <li key={r.key} className={`flex items-center justify-between gap-3 rounded-lg px-2 py-2 ${isToday ? "bg-brand-light font-semibold" : ""}`}>
              <span className="min-w-0">{t(r.key)}{isToday && <span className="ml-2 rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-ink">{t("todayLabel")}</span>}</span>
              <span className={`shrink-0 ${hrs ? "text-ink" : "text-gray-400"}`}>{hrs ? `${fmtHour(hrs[0])} – ${fmtHour(hrs[1])}` : t("closedLabel")}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
