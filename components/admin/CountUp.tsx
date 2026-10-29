"use client";
import { useEffect, useState } from "react";

/** Counts up to `value` once on load. Shows the final number immediately when the visitor prefers reduced motion. */
export default function CountUp({ value, prefix = "", decimals = 0, ms = 900 }: { value: number; prefix?: string; decimals?: number; ms?: number }) {
  const [n, setN] = useState(value);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0; const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      setN(value * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    setN(0); raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return <>{prefix}{n.toLocaleString("en-GH", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}</>;
}
