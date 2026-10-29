"use client";
import { useEffect, useState } from "react";
import { useT } from "./I18n";

const START = 3 * 3600 + 42 * 60 + 17; // 03:42:17

/** Counts down from 03:42:17; restarts when it hits zero so the sale always looks live. */
export default function Countdown() {
  const t = useT();
  const [left, setLeft] = useState(START);
  useEffect(() => {
    const t = setInterval(() => setLeft((s) => (s <= 1 ? START : s - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  const parts = [Math.floor(left / 3600), Math.floor((left % 3600) / 60), left % 60].map((n) => String(n).padStart(2, "0"));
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
