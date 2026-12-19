"use client";
import { useEffect, useState } from "react";
import { useT } from "./I18n";

/** Seconds until midnight in Ghana (GMT, so UTC), when today's deals change. */
const untilMidnight = () => { const now = Date.now(); return Math.max(1, Math.ceil((Math.ceil(now / 86_400_000) * 86_400_000 - now) / 1000)); };

/** Counts down to midnight Ghana time, when the deals strip and the Today's Deals page move to a new order. */
export default function Countdown() {
  const t = useT();
  // Filled in after the page loads, so the server's time and the visitor's never disagree on the first render.
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    setLeft(untilMidnight());
    const t = setInterval(() => setLeft(untilMidnight()), 1000);
    return () => clearInterval(t);
  }, []);
  const parts = left === null ? ["--", "--", "--"] : [Math.floor(left / 3600), Math.floor((left % 3600) / 60), left % 60].map((n) => String(n).padStart(2, "0"));
  return (
    <div className="flex items-center gap-1.5 text-sm text-white" role="timer" aria-label={`${t("endsIn")} ${parts.join(":")}`}>
      <span className="hidden sm:inline">{t("endsIn")}</span>
      {parts.map((p, n) => (
        <span key={n} className="flex items-center gap-1.5">
          <span key={n === 2 ? p : "s"} className={`min-w-[30px] rounded-md bg-brand px-1.5 py-0.5 text-center font-bold tabular-nums text-ink ${n === 2 ? "animate-pop" : ""}`}>{p}</span>
          {n < 2 && <b>:</b>}
        </span>
      ))}
    </div>
  );
}
