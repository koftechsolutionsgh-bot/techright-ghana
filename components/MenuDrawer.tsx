"use client";
import { useEffect } from "react";
import Link from "next/link";
import { Close } from "./Icons";
import { Logo } from "./Header";
import CategorySidebar from "./CategorySidebar";
import { useStore } from "./Providers";
import { SUB_NAV } from "@/lib/categories";
import { useT } from "./I18n";

/** Slide-out category menu, opened from the header (desktop) or the bottom tab bar (mobile). */
export default function MenuDrawer() {
  const { menuOpen, setMenuOpen } = useStore();
  const t = useT();
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [menuOpen]);
  const close = () => setMenuOpen(false);
  return (
    <div className={`fixed inset-0 z-[55] ${menuOpen ? "" : "pointer-events-none"}`} aria-hidden={!menuOpen}>
      <div onClick={close} className={`absolute inset-0 bg-black/60 transition-opacity ${menuOpen ? "opacity-100" : "opacity-0"}`} />
      <aside className={`absolute left-0 top-0 flex h-full w-[320px] max-w-[88%] flex-col bg-page transition-transform duration-300 ${menuOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center justify-between bg-ink px-4 py-3">
          <Logo />
          <button onClick={close} aria-label={t("categories")} className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white"><Close /></button>
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto p-3">
          <CategorySidebar active="" onNavigate={close} />
          <div className="rounded-card bg-white p-2 shadow-card">
            {[...SUB_NAV, { key: "contactTitle", href: "/contact" }].map((l) => <Link key={l.href} href={l.href} onClick={close} className="block rounded-xl px-3 py-2 text-[13px] text-gray-700 hover:bg-page">{t(l.key)}</Link>)}
          </div>
        </div>
      </aside>
    </div>
  );
}
