"use client";
import { useEffect, useRef } from "react";

declare global { interface Window { adsbygoogle?: object[] } }

const SCRIPT_ID = "adsense";

/** Google's script is added by hand because next/script puts an attribute on the tag that AdSense doesn't accept. */
function loadScript(client: string) {
  if (document.getElementById(SCRIPT_ID)) return;
  const s = document.createElement("script");
  s.id = SCRIPT_ID;
  s.async = true;
  s.crossOrigin = "anonymous";
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`;
  document.head.appendChild(s);
}

/**
 * One AdSense ad. Nothing is asked of Google until the shopper scrolls near it, so pages stay fast. Outside production
 * a grey box stands in: opening or clicking real ads while testing breaks AdSense's rules.
 */
export default function AdUnit({ client, slot }: { client: string; slot: string }) {
  const ins = useRef<HTMLModElement>(null);
  const live = process.env.NODE_ENV === "production";

  useEffect(() => {
    const el = ins.current;
    if (!live || !el) return;
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      loadScript(client);
      try { (window.adsbygoogle ??= []).push({}); } catch { /* an ad that fails must never break the shop */ }
    }, { rootMargin: "400px" });
    seen.observe(el);
    return () => seen.disconnect();
  }, [client, live]);

  return (
    // Hidden when Google has no ad to show. "Advertisements" is one of the only two labels AdSense allows.
    <aside lang="en" dir="ltr" aria-label="Advertisements" className="mt-8 has-[ins[data-ad-status=unfilled]]:hidden">
      <p className="mb-1 text-center text-[11px] text-gray-500">Advertisements</p>
      {live
        ? <ins ref={ins} className="adsbygoogle block min-h-[250px] md:min-h-[90px]" data-ad-client={client} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" />
        : <div className="grid min-h-[250px] place-items-center rounded-card border-2 border-dashed border-gray-300 bg-gray-100 px-4 text-center text-sm text-gray-500 md:min-h-[120px]">Google ad goes here (preview only)</div>}
    </aside>
  );
}
