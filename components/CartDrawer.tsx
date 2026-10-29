"use client";
import Link from "next/link";
import { useEffect } from "react";
import { useStore } from "./Providers";
import ProductVisual from "./ProductVisual";
import { Close, Trash } from "./Icons";
import WhatsAppIcon from "./WhatsAppIcon";
import { cartMessage, whatsappLink } from "@/lib/whatsapp";
import { useT } from "./I18n";
import { formatGHS } from "@/lib/format";

export default function CartDrawer() {
  const { items, total, count, drawerOpen, setDrawerOpen, setQty, remove } = useStore();
  const t = useT();

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawerOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerOpen, setDrawerOpen]);

  return (
    <div className={`fixed inset-0 z-[60] ${drawerOpen ? "" : "pointer-events-none"}`} aria-hidden={!drawerOpen}>
      <div onClick={() => setDrawerOpen(false)} className={`absolute inset-0 bg-black/50 transition-opacity ${drawerOpen ? "opacity-100" : "opacity-0"}`} />
      <aside role="dialog" aria-label={t("cart")} className={`absolute right-0 top-0 flex h-full w-[400px] max-w-full flex-col bg-white shadow-2xl transition-transform duration-300 ${drawerOpen ? "translate-x-0" : "translate-x-full"}`}>
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h2 className="font-bold text-navy">{t("yourCart", { n: count })}</h2>
          <button onClick={() => setDrawerOpen(false)} aria-label="Close"><Close /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-4">
          {items.length === 0 ? (
            <div className="grid h-full place-items-center text-center text-sm text-gray-500">
              <div>{t("cartEmpty")}<br /><button onClick={() => setDrawerOpen(false)} className="mt-3 font-semibold text-brand-dark">{t("continueShopping")}</button></div>
            </div>
          ) : (
            <ul className="divide-y">
              {items.map((i) => (
                <li key={i.id} className="flex gap-3 py-3">
                  <Link href={`/product/${i.slug}`} onClick={() => setDrawerOpen(false)} className="h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-white ring-1 ring-gray-100"><ProductVisual image={i.image} art={i.art} color={i.color} alt={i.name} className="h-full w-full" pad="p-0" /></Link>
                  <div className="min-w-0 flex-1">
                    <div className="line-clamp-2 text-[13px] leading-5">{i.name}</div>
                    <div className="text-sm font-bold text-navy">{formatGHS(i.price)}</div>
                    <div className="mt-1 flex items-center gap-2">
                      <div className="flex items-center rounded-lg border">
                        <button className="h-7 w-7" aria-label="Decrease quantity" onClick={() => setQty(i.id, i.qty - 1)}>−</button>
                        <span className="w-7 text-center text-sm" aria-live="polite">{i.qty}</span>
                        <button className="h-7 w-7" aria-label="Increase quantity" onClick={() => setQty(i.id, i.qty + 1)}>+</button>
                      </div>
                      <button onClick={() => remove(i.id)} className="ml-auto p-1 text-gray-400 hover:text-sale" aria-label={`Remove ${i.name}`}><Trash /></button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        {items.length > 0 && (
          <div className="space-y-3 border-t p-4">
            <div className="flex justify-between text-sm"><span>{t("subtotal")}</span><b className="text-lg text-navy">{formatGHS(total)}</b></div>
            <Link href="/checkout" onClick={() => setDrawerOpen(false)} className="block rounded-lg bg-brand py-3 text-center font-semibold text-ink hover:bg-brand-dark">{t("checkout")}</Link>
            <a href={whatsappLink(cartMessage(items))} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 rounded-lg bg-[#25D366] py-3 text-center font-semibold text-white hover:brightness-95"><WhatsAppIcon /> {t("orderViaWhatsApp")}</a>
          </div>
        )}
      </aside>
    </div>
  );
}
