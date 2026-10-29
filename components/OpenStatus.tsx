"use client";
import { useEffect, useState } from "react";
import { SCHEDULE, REPLY_HOURS } from "@/lib/contactInfo";
import { useT } from "./I18n";

export const DAY_KEYS = ["daySun", "dayMon", "dayTue", "dayWed", "dayThu", "dayFri", "daySat"] as const;
export const fmtHour = (h: number) => `${h % 12 || 12}:00 ${h < 12 ? "AM" : "PM"}`;

/** Ghana is UTC+0, so UTC time is shop time. */
function status(now: Date) {
  const day = now.getUTCDay(), hour = now.getUTCHours() + now.getUTCMinutes() / 60;
  const today = SCHEDULE[day];
  if (today && hour >= today[0] && hour < today[1]) return { open: true as const, closes: today[1] };
  for (let i = 0; i < 8; i++) {
    const d = (day + i) % 7, s = SCHEDULE[d];
    if (s && (i > 0 || hour < s[0])) return { open: false as const, day: d, opens: s[0], today: i === 0 };
  }
  return null;
}

/** "Open now / Closed" badge plus the usual reply time. Rendered after mount so server and browser agree. */
export default function OpenStatus() {
  const t = useT();
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  const st = now ? status(now) : null;
  return (
    <div className="relative mt-5 flex flex-wrap items-center gap-2 text-[13px]">
      {st && (
        <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 font-semibold ${st.open ? "bg-green-500/15 text-green-300" : "bg-white/10 text-white/80"}`}>
          <span className="relative flex h-2.5 w-2.5">
            {st.open && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />}
            <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${st.open ? "bg-green-400" : "bg-gray-400"}`} />
          </span>
          {st.open
            ? <>{t("openNow")} · {t("closesAt", { time: fmtHour(st.closes) })}</>
            : <>{t("closedNow")} · {t("opensAt", { day: st.today ? t("todayLabel") : t(DAY_KEYS[st.day]), time: fmtHour(st.opens) })}</>}
        </span>
      )}
      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-white/80">⚡ {t("replyWithin", { hours: REPLY_HOURS })}</span>
    </div>
  );
}
