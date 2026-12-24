"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import UserAvatar from "./UserAvatar";
import { Bell, Cart, Heart, Menu, User } from "./Icons";
import SearchBox from "./SearchBox";
import { useStore } from "./Providers";
import { SUB_NAV } from "@/lib/categories";
import { formatGHS } from "@/lib/format";
import { useT } from "./I18n";
import { useAuth } from "./Auth";
import { FestiveLights, SantaHat } from "./Festive";
import type { Season } from "@/lib/festive";

export function Logo({ tone = "light", hat = false }: { tone?: "light" | "dark"; hat?: boolean }) {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="TechRight Computers home">
      <span className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-mark.png" alt="" className="h-10 w-auto" />
        {hat && <SantaHat className="absolute -left-2 -top-3.5 w-8 -rotate-[18deg] drop-shadow" />}
      </span>
      <span className={`font-extrabold uppercase leading-[1.05] tracking-tight ${tone === "light" ? "text-white" : "text-ink"}`}>
        <span className="block text-lg">TechRight</span>
        <span className="block text-[10px] tracking-[0.2em]">Computers</span>
      </span>
    </Link>
  );
}

const iconBtn = "relative grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20";

/** `festive` is the season from lib/festive.ts (null outside it): lights under the header, a Santa hat on the logo and a Gift Ideas link, from 1 December to 6 January. */
export default function Header({ festive = null, voice = false }: { festive?: Season | null; voice?: boolean }) {
  const { count, total, setDrawerOpen, setMenuOpen, wishlist } = useStore();
  const t = useT();
  const { user, unread } = useAuth();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <header className="sticky top-0 z-40 bg-ink/85 text-white backdrop-blur-lg">
      <div className="mx-auto flex max-w-[1240px] items-center gap-3 px-4 py-3 lg:gap-6">
        <Logo hat={!!festive} />
        <div className="order-last hidden w-full md:order-none md:block md:flex-1"><SearchBox voice={voice} /></div>
        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <Link href={user ? "/account" : "/signin"} className={`${iconBtn} hidden md:grid`} aria-label={user ? t("myAccount") : t("signIn")} title={user ? t("helloUser", { name: user.name.split(" ")[0] }) : t("signIn")}>
            {mounted && user ? <UserAvatar name={user.name} avatarUrl={user.avatarUrl} className="h-8 w-8 rounded-full text-sm font-bold text-brand" /> : <User className="h-5 w-5" />}
          </Link>
          {mounted && user && (
            <Link href="/account/inbox" className={`${iconBtn} hidden md:grid`} aria-label={t("inbox")} title={t("inbox")}>
              <Bell className={`h-5 w-5 ${unread > 0 ? "origin-top animate-[wiggle_1.2s_ease-in-out_2]" : ""}`} />
              {unread > 0 && <span key={unread} className="absolute -right-1 -top-1 grid h-4 min-w-4 animate-pop place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-ink">{unread}</span>}
            </Link>
          )}
          <Link href="/wishlist" className={`${iconBtn} hidden md:grid`} aria-label={t("wishlist")}>
            <Heart className="h-5 w-5" />
            {mounted && wishlist.length > 0 && <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-sale px-1 text-[10px] font-bold text-white">{wishlist.length}</span>}
          </Link>
          <button onClick={() => setDrawerOpen(true)} className="flex h-10 items-center gap-2 rounded-full bg-brand pl-3 pr-4 text-ink transition hover:bg-brand-dark hover:text-white" aria-label={`${t("cart")}, ${count}`}>
            <span className="relative"><Cart className="h-5 w-5" />
              <span key={count} className="absolute -right-2 -top-2 grid h-4 min-w-4 animate-pop place-items-center rounded-full bg-ink px-1 text-[10px] font-bold text-brand">{mounted ? count : 0}</span>
            </span>
            <span className="hidden text-sm font-bold sm:inline">{formatGHS(mounted ? total : 0)}</span>
          </button>
        </div>
      </div>
      <div className="mx-auto max-w-[1240px] px-4 pb-3 md:hidden"><SearchBox voice={voice} /></div>

      <div className="hidden border-t border-white/10 lg:block">
        <nav className="mx-auto flex max-w-[1240px] items-center gap-1 px-4 py-2 text-[13px]">
          <button onClick={() => setMenuOpen(true)} className="mr-2 flex items-center gap-2 rounded-full bg-brand px-4 py-1.5 font-bold text-ink hover:bg-brand-dark hover:text-white"><Menu className="h-4 w-4" /> {t("allCategories")}</button>
          {festive && <Link href="/category/gifts" className="rounded-full bg-sale px-3 py-1.5 font-semibold text-white transition hover:bg-white hover:text-sale">🎁 {t("cat.gifts")}</Link>}
          {SUB_NAV.map((l) => <Link key={l.href} href={l.href} className="rounded-full px-3 py-1.5 text-white/70 transition hover:bg-white/10 hover:text-brand">{t(l.key)}</Link>)}
        </nav>
      </div>
      {festive && <FestiveLights />}
    </header>
  );
}
