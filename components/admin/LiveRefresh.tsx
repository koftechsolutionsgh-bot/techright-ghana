"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/**
 * Keeps a server-rendered admin page current without a reload: every second it asks `url` for a stamp and, only
 * when the stamp differs from the one the page was drawn with, re-renders the page in place (typed text is kept).
 * It pauses while the tab is hidden, and follows new content down if the reader was already at the bottom.
 */
export default function LiveRefresh({ stamp, url, every = 1000 }: { stamp: string; url: string; every?: number }) {
  const router = useRouter();
  const seen = useRef(stamp);
  useEffect(() => { seen.current = stamp; }, [stamp]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>, stopped = false, busy = false;
    const tick = async () => {
      if (busy) return; // one check at a time, so a tab switch mid-check can't start a second loop
      busy = true;
      if (!document.hidden) {
        try {
          const r = await fetch(url, { cache: "no-store" });
          const next = r.ok ? ((await r.json()) as { stamp?: string }).stamp : undefined;
          if (next && next !== seen.current) {
            seen.current = next;
            const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 200;
            router.refresh();
            if (atBottom) setTimeout(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" }), 400);
          }
        } catch {}
      }
      busy = false;
      if (!stopped) { clearTimeout(timer); timer = setTimeout(tick, every); }
    };
    timer = setTimeout(tick, every);
    // Coming back to the tab checks at once instead of waiting for the next round.
    const onShow = () => { if (!document.hidden && !busy) { clearTimeout(timer); tick(); } };
    document.addEventListener("visibilitychange", onShow);
    return () => { stopped = true; clearTimeout(timer); document.removeEventListener("visibilitychange", onShow); };
  }, [url, every, router]);
  return null;
}
