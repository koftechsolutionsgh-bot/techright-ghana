"use client";
import { useEffect, useState } from "react";

/** Shop time (Ghana, UTC+0) with a pulsing "live" dot. */
export default function LiveClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); const id = setInterval(() => setNow(new Date()), 15_000); return () => clearInterval(id); }, []);
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1.5 text-[12px] font-semibold text-gray-600 ring-1 ring-black/5">
      <span className="adm-anim h-2 w-2 rounded-full bg-green-500 [animation:ringPulse_1.8s_infinite]" />
      Live
      <span className="text-gray-400">·</span>
      <span suppressHydrationWarning>{now ? `${now.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })}, ${now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })}` : "—"}</span>
    </span>
  );
}
