"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "./Auth";
import { useT } from "./I18n";
import SignOutButton from "./SignOutButton";
import WishlistStat from "./WishlistStat";
import UserAvatar from "./UserAvatar";

const ITEMS = [
  { href: "/account", k: "dashOverview", icon: "🏠", exact: true },
  { href: "/account/orders", k: "dashOrders", icon: "📦" },
  { href: "/account/inbox", k: "inbox", icon: "📬", badge: true },
  { href: "/account/profile", k: "editProfile", icon: "👤" },
] as const;

/** The dashboard menu: highlights the current screen and shows the live unread count. */
export default function AccountNav({ name, email, avatarUrl }: { name: string; email: string; avatarUrl?: string }) {
  const path = usePathname();
  const t = useT();
  const { unread } = useAuth();
  const strip = useRef<HTMLElement>(null);

  // On phones the menu is a sideways strip: bring the current tab into view.
  useEffect(() => {
    const nav = strip.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (nav && active) nav.scrollTo({ left: Math.max(0, active.offsetLeft - 16), behavior: "smooth" });
  }, [path]);

  const base = "flex shrink-0 items-center gap-2.5 rounded-xl px-4 py-2.5 text-[13px] font-medium transition";
  return (
    <aside className="min-w-0 space-y-3 lg:sticky lg:top-28 lg:self-start">
      <div className="flex items-center gap-3 rounded-card bg-white p-3 shadow-card lg:block lg:p-5 lg:text-center">
        <UserAvatar name={name} avatarUrl={avatarUrl} className="h-12 w-12 shrink-0 rounded-full bg-brand text-xl font-bold text-ink ring-4 ring-brand/30 ring-offset-2 lg:mx-auto lg:h-16 lg:w-16 lg:text-2xl" />
        <div className="min-w-0 lg:mt-3">
          <div className="truncate font-bold text-ink">{name}</div>
          <div className="truncate text-[12px] text-gray-500">{email}</div>
        </div>
      </div>
      <nav ref={strip} aria-label={t("dashboard")} className="no-scrollbar flex gap-1.5 overflow-x-auto rounded-card bg-white p-2 shadow-card lg:flex-col">
        {ITEMS.map((i) => {
          const on = "exact" in i && i.exact ? path === i.href : path === i.href || path.startsWith(`${i.href}/`);
          return (
            <Link key={i.href} href={i.href} aria-current={on ? "page" : undefined} className={`${base} ${on ? "bg-ink text-white shadow-md" : "text-gray-700 hover:bg-brand-light hover:text-ink"}`}>
              <span aria-hidden>{i.icon}</span>
              <span>{t(i.k)}</span>
              {"badge" in i && unread > 0 && <span key={unread} className="ms-auto grid h-5 min-w-5 animate-pop place-items-center rounded-full bg-brand px-1.5 text-[11px] font-bold text-ink">{unread}</span>}
            </Link>
          );
        })}
        <Link href="/wishlist" className={`${base} text-gray-700 hover:bg-brand-light hover:text-ink`}><span aria-hidden>❤️</span><span>{t("wishlist")}</span><span className="ms-auto text-[11px] text-gray-400"><WishlistStat /></span></Link>
        <SignOutButton className={`${base} text-sale hover:bg-red-50`} />
      </nav>
    </aside>
  );
}
