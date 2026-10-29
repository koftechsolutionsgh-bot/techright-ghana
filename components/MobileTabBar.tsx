"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Cart, Grid, Heart, Home, User } from "./Icons";
import { useStore } from "./Providers";
import { useT } from "./I18n";
import { useAuth } from "./Auth";

export default function MobileTabBar() {
  const path = usePathname();
  const t = useT();
  const { user, unread } = useAuth();
  const { count, wishlist, setDrawerOpen, setMenuOpen, menuOpen, drawerOpen } = useStore();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const base = "relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition";
  const tone = (on: boolean) => (on ? "text-brand" : "text-white/60");
  const badge = (n: number) => mounted && n > 0 && <span className="absolute right-[calc(50%-18px)] top-1 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[9px] font-bold text-ink">{n}</span>;

  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 flex border-t border-white/10 bg-ink/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden">
      <Link href="/" className={`${base} ${tone(path === "/")}`}><Home className="h-5 w-5" />{t("home")}</Link>
      <button onClick={() => setMenuOpen(true)} className={`${base} ${tone(menuOpen)}`}><Grid className="h-5 w-5" />{t("categories")}</button>
      <Link href="/wishlist" className={`${base} ${tone(path === "/wishlist")}`}><Heart className="h-5 w-5" />{t("wishlist")}{badge(wishlist.length)}</Link>
      <button onClick={() => setDrawerOpen(true)} className={`${base} ${tone(drawerOpen)}`}><Cart className="h-5 w-5" />{t("cart")}{badge(count)}</button>
      <Link href={user ? "/account" : "/signin"} className={`${base} ${tone(path === "/account" || path === "/signin" || path === "/signup")}`}><User className="h-5 w-5" />{t("account")}{badge(unread)}</Link>
    </nav>
  );
}
