"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertIcon, BoxIcon, ChatIcon, MailIcon, HomeIcon, LockIcon, ReceiptIcon, StockIcon, TagIcon, UsersIcon, CustomerIcon, ShieldIcon, TrendUpIcon } from "./Icons";

const ICONS = { tag: TagIcon, home: HomeIcon, orders: BoxIcon, stock: StockIcon, audit: ReceiptIcon, chat: ChatIcon, mail: MailIcon, customers: CustomerIcon, staff: UsersIcon, account: LockIcon, alert: AlertIcon, security: ShieldIcon, prices: TrendUpIcon } as const;
export interface NavItem { href: string; label: string; icon: keyof typeof ICONS }

/** Sidebar on wide screens, app-style bottom tab bar on phones. */
export default function AdminNav({ items, variant }: { items: NavItem[]; variant: "side" | "tabs" }) {
  const path = usePathname();
  const active = (href: string) => (href === "/suntech" ? path === "/suntech" : path.startsWith(href));
  if (variant === "tabs") return <Tabs items={items} active={active} path={path} />;
  return (
    <nav aria-label="Admin" className="flex flex-col gap-1">
      {items.map((i) => {
        const Icon = ICONS[i.icon], on = active(i.href);
        return (
          <Link key={i.href} href={i.href} aria-current={on ? "page" : undefined}
            className={`group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${on ? "bg-brand text-ink shadow-[0_8px_20px_-8px_rgba(255,193,7,.9)]" : "text-white/65 hover:bg-white/8 hover:text-white"}`}>
            <Icon className={`h-5 w-5 transition ${on ? "" : "group-hover:scale-110"}`} />{i.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** "Messages (3)" -> label "Messages" with a badge of 3. */
const split = (label: string) => { const m = label.match(/^(.*?)\s*\((\d+)\)$/); return m ? { text: m[1], n: m[2] } : { text: label, n: "" }; };
const MAIN = ["/suntech", "/suntech/orders", "/suntech/inventory", "/suntech/messages"];

/** Phone tab bar: four main tabs and a "More" sheet for the rest, so every label fits the screen. */
function Tabs({ items, active, path }: { items: NavItem[]; active: (href: string) => boolean; path: string }) {
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [path]);
  const main = items.length <= 5 ? items : [...items.filter((i) => MAIN.includes(i.href)), ...items.filter((i) => !MAIN.includes(i.href))].slice(0, 4);
  const rest = items.filter((i) => !main.includes(i));
  const restOn = rest.some((i) => active(i.href));
  const restBadge = rest.map((i) => split(i.label).n).find(Boolean);
  const Tab = ({ i }: { i: NavItem }) => {
    const Icon = ICONS[i.icon], on = active(i.href), { text, n } = split(i.label);
    return (
      <li className="min-w-0 flex-1">
        <Link href={i.href} aria-current={on ? "page" : undefined} className={`flex flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-semibold transition ${on ? "text-brand" : "text-white/60"}`}>
          <span className={`relative grid h-7 w-12 place-items-center rounded-full transition ${on ? "bg-brand/15" : ""}`}>
            <Icon className="h-5 w-5" />
            {n && <span className="absolute -end-0.5 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-sale px-1 text-[9px] font-bold text-white">{n}</span>}
          </span>
          <span className="max-w-full truncate">{text}</span>
        </Link>
      </li>
    );
  };
  return (
    <>
      {more && (
        <>
          <div onClick={() => setMore(false)} className="fixed inset-0 z-40 bg-ink/50 backdrop-blur-[2px] md:hidden" aria-hidden="true" />
          <div role="dialog" aria-label="More" className="fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-50 mx-2 rounded-3xl bg-ink p-3 shadow-2xl ring-1 ring-white/10 md:hidden">
            <ul className="grid grid-cols-3 gap-2">
              {rest.map((i) => {
                const Icon = ICONS[i.icon], on = active(i.href), { text, n } = split(i.label);
                return (
                  <li key={i.href}>
                    <Link href={i.href} aria-current={on ? "page" : undefined} className={`relative flex flex-col items-center gap-1.5 rounded-2xl px-2 py-3.5 text-xs font-semibold transition active:scale-95 ${on ? "bg-brand text-ink" : "bg-white/8 text-white/85"}`}>
                      <Icon className="h-6 w-6" />
                      <span className="max-w-full truncate">{text}</span>
                      {n && <span className="absolute end-2 top-2 grid h-4 min-w-4 place-items-center rounded-full bg-sale px-1 text-[9px] font-bold text-white">{n}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}
      <nav aria-label="Admin" className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-ink/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <ul className="mx-auto flex max-w-lg px-1 py-1.5">
          {main.map((i) => <Tab key={i.href} i={i} />)}
          {rest.length > 0 && (
            <li className="min-w-0 flex-1">
              <button onClick={() => setMore((v) => !v)} aria-expanded={more} className={`flex w-full flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-semibold transition ${more || restOn ? "text-brand" : "text-white/60"}`}>
                <span className={`relative grid h-7 w-12 place-items-center rounded-full transition ${more || restOn ? "bg-brand/15" : ""}`}>
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.9" /><circle cx="12" cy="12" r="1.9" /><circle cx="19" cy="12" r="1.9" /></svg>
                  {restBadge && !more && <span className="absolute -end-0.5 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-sale px-1 text-[9px] font-bold text-white">{restBadge}</span>}
                </span>
                <span>More</span>
              </button>
            </li>
          )}
        </ul>
      </nav>
    </>
  );
}
