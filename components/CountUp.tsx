"use client";
import { useEffect, useRef, useState } from "react";
import { formatGHS } from "@/lib/format";

/** Counts from 0 up to `value` when it first scrolls into view. */
export default function CountUp({ value, money = false, ms = 1000 }: { value: number; money?: boolean; ms?: number }) {
  const [n, setN] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const run = () => {
      const start = performance.now();
      const step = (now: number) => {
        const p = Math.min(1, (now - start) / ms);
        setN(Math.round(value * (1 - Math.pow(1 - p, 3)))); // ease-out
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) { setN(value); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); run(); } });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [value, ms]);

  return <span ref={ref} className="tabular-nums">{money ? formatGHS(n) : n}</span>;
}
