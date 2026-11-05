"use client";
import { useEffect, useRef, useState } from "react";

export interface TocItem { id: string; icon: string; title: string }

/** Bottom of the sticky site header, so sections stop just below it rather than under it. */
const headerBottom = () => document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;

/** "On this page" for the legal pages: chips on phones, a sticky list on desktop, both marking the section being read. */
export default function LegalToc({ items }: { items: TocItem[] }) {
  const [active, setActive] = useState(items[0]?.id);
  // After a click the chosen item stays marked until scrolling stops, even when it shares a row with another section.
  const lockedUntil = useRef(0);

  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter((e): e is HTMLElement => !!e);
    let frame = 0;
    const update = () => {
      frame = 0;
      if (Date.now() < lockedUntil.current) { lockedUntil.current = Date.now() + 150; return; }
      const line = headerBottom() + 40;
      const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
      let current = els[0]?.id;
      for (const el of els) {
        const top = el.getBoundingClientRect().top;
        if (top <= line || (atEnd && top < innerHeight)) current = el.id;
      }
      setActive(current);
    };
    const onScroll = () => { frame ||= requestAnimationFrame(update); };
    addEventListener("scroll", onScroll, { passive: true });
    update();
    return () => { removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
  }, [items]);

  const go = (id: string) => (e: React.MouseEvent) => {
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    // Sections fade up into place (Reveal), so leave out that slide when working out where the section will end up.
    const reveal = el.closest(".reveal");
    const slide = reveal ? new DOMMatrixReadOnly(getComputedStyle(reveal).transform).m42 : 0;
    const top = el.getBoundingClientRect().top + scrollY - slide - headerBottom() - 16;
    lockedUntil.current = Date.now() + 1000;
    setActive(id);
    scrollTo({ top, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    history.replaceState(null, "", `#${id}`);
  };

  return (
    <>
      <nav aria-label="On this page" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden">
        {items.map((i) => (
          <a key={i.id} href={`#${i.id}`} onClick={go(i.id)} aria-current={active === i.id ? "true" : undefined}
            className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold shadow-card ring-1 ring-black/5 transition ${active === i.id ? "bg-brand text-ink" : "bg-white text-ink"}`}>
            <span aria-hidden>{i.icon}</span>{i.title}
          </a>
        ))}
      </nav>
      <nav aria-label="On this page" className="hidden rounded-card bg-white p-4 shadow-card lg:block">
        <p className="px-2 text-[12px] font-semibold uppercase tracking-wider text-gray-400">On this page</p>
        <ul className="mt-2 space-y-0.5">
          {items.map((i) => (
            <li key={i.id}>
              <a href={`#${i.id}`} onClick={go(i.id)} aria-current={active === i.id ? "true" : undefined}
                className={`flex items-center gap-2.5 rounded-xl px-2 py-2 text-[13px] transition ${active === i.id ? "bg-brand-light font-semibold text-ink" : "text-gray-600 hover:bg-page hover:text-ink"}`}>
                <span aria-hidden className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm transition ${active === i.id ? "bg-brand" : "bg-page"}`}>{i.icon}</span>
                {i.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
