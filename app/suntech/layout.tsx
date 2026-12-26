import type { Metadata } from "next";
import Link from "next/link";
import { currentStaff } from "@/lib/admin/session";
import { can } from "@/lib/admin/perms";
import AdminNav, { type NavItem } from "@/components/admin/AdminNav";
import { Avatar } from "@/components/admin/ui";
import { LogoutIcon } from "@/components/admin/Icons";
import { logoutAction } from "./auth-actions";
import { waitingThreadCount } from "@/lib/inbox";

export const metadata: Metadata = { title: "Admin — TechRight Ghana", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const cur = await currentStaff();
  // Pages like sign-in and 2FA render without the menu until the person is fully signed in.
  const full = cur && cur.mfa && cur.staff.totpEnabled ? cur.staff : null;
  const waiting = full && can(full, "messages.reply") ? await waitingThreadCount().catch(() => 0) : 0;
  const items: NavItem[] = full ? [
    { href: "/suntech", label: "Today", icon: "home" },
    ...(can(full, "orders.view") ? [{ href: "/suntech/orders", label: "Orders", icon: "orders" as const }] : []),
    ...(can(full, "inventory.view") ? [{ href: "/suntech/inventory", label: "Stock", icon: "stock" as const }] : []),
    { href: "/suntech/prices", label: "AI prices", icon: "prices" },
    ...(can(full, "categories.manage") ? [{ href: "/suntech/categories", label: "Categories", icon: "tag" as const }] : []),
    ...(can(full, "customers.view") ? [{ href: "/suntech/customers", label: "Customers", icon: "customers" as const }] : []),
    ...(can(full, "messages.reply") ? [{ href: "/suntech/messages", label: waiting ? `Messages (${waiting})` : "Messages", icon: "mail" as const }] : []),
    ...(can(full, "messages.broadcast") ? [{ href: "/suntech/recommend", label: "Recommend", icon: "tag" as const }] : []),
    ...(can(full, "chats.view") ? [{ href: "/suntech/chats", label: "Chats", icon: "chat" as const }] : []),
    ...(can(full, "audit.view") ? [{ href: "/suntech/audit", label: "Audit", icon: "audit" as const }] : []),
    ...(can(full, "staff.manage") ? [{ href: "/suntech/staff", label: "Staff", icon: "staff" as const }] : []),
    ...(can(full, "security.view") ? [{ href: "/suntech/security", label: "Security", icon: "security" as const }] : []),
    { href: "/suntech/account", label: "Account", icon: "account" },
  ] : [];

  if (!full) {
    return (
      <div className="relative min-h-screen overflow-hidden bg-ink text-ink">
        <div className="pointer-events-none absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full bg-brand opacity-30 blur-[110px]" />
        <div className="pointer-events-none absolute -bottom-32 -right-20 h-[380px] w-[380px] rounded-full bg-orange-500 opacity-20 blur-[110px]" />
        <main className="relative mx-auto flex min-h-screen max-w-[440px] flex-col justify-center px-4 py-10">
          <div className="mb-6 flex items-center justify-center gap-3 text-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-mark.png" alt="" className="h-11 w-auto" />
            <span className="text-lg font-extrabold leading-none tracking-tight">TechRight<br /><span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brand">Admin</span></span>
          </div>
          {children}
          <p className="mt-6 text-center text-[12px] text-white/40">Staff only. Activity is recorded.</p>
        </main>
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-[#eef0f4] text-ink md:flex">
      <aside className="sticky top-0 hidden h-screen w-[250px] shrink-0 flex-col overflow-hidden bg-ink p-4 text-white md:flex">
        <div className="pointer-events-none absolute -left-16 -top-16 h-52 w-52 rounded-full bg-brand opacity-20 blur-[70px]" />
        <Link href="/suntech" className="relative mb-6 flex items-center gap-3 px-1.5 pt-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-mark.png" alt="" className="h-10 w-auto" />
          <span className="text-[17px] font-extrabold leading-none tracking-tight">TechRight<br /><span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brand">Admin</span></span>
        </Link>
        <div className="relative"><AdminNav items={items} variant="side" /></div>
        <div className="relative mt-auto rounded-2xl bg-white/6 p-3 ring-1 ring-white/10">
          <div className="flex items-center gap-3">
            <Avatar name={full.name} />
            <span className="min-w-0 text-sm leading-tight"><b className="block truncate">{full.name}</b><span className="text-[12px] text-white/55">{full.roleName}</span></span>
          </div>
          <form action={logoutAction} className="mt-3"><button className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/8 py-2 text-[13px] font-semibold text-white/80 transition hover:bg-white/15"><LogoutIcon className="h-4 w-4" />Sign out</button></form>
        </div>
      </aside>

      <div className="min-w-0 flex-1 pb-24 md:pb-10">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 bg-ink px-4 py-3 text-white md:hidden">
          <Link href="/suntech" className="flex items-center gap-2 font-extrabold tracking-tight">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-mark.png" alt="" className="h-8 w-auto" /><span>TechRight <span className="text-brand">Admin</span></span>
          </Link>
          <form action={logoutAction}><button aria-label="Sign out" className="grid h-9 w-9 place-items-center rounded-full bg-white/10"><LogoutIcon className="h-4 w-4" /></button></form>
        </header>
        <main className="mx-auto max-w-[1180px] px-3.5 py-5 sm:px-5 md:px-8 md:py-7">{children}</main>
      </div>
      <AdminNav items={items} variant="tabs" />
    </div>
  );
}
