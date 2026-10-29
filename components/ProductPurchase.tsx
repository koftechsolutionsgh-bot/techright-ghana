"use client";
import { useState } from "react";
import type { Product } from "@/lib/types";
import AddToCartButton from "./AddToCartButton";
import WishlistButton from "./WishlistButton";
import { useStore } from "./Providers";
import { useRouter } from "next/navigation";
import { formatGHS } from "@/lib/format";
import { useT } from "./I18n";
import WhatsAppIcon from "./WhatsAppIcon";
import { productMessage, whatsappLink } from "@/lib/whatsapp";

export default function ProductPurchase({ product }: { product: Product }) {
  const [qty, setQty] = useState(1);
  const { addToCart, setDrawerOpen } = useStore();
  const router = useRouter();
  const t = useT();
  return (
    <>
    <div className="mt-5 space-y-3">
      <div className="flex items-center gap-3">
        <div className="flex items-center rounded-full border">
          <button className="h-10 w-10" aria-label="Decrease quantity" onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
          <span className="w-8 text-center">{qty}</span>
          <button className="h-10 w-10" aria-label="Increase quantity" onClick={() => setQty((q) => Math.min(20, q + 1))}>+</button>
        </div>
        <AddToCartButton product={product} qty={qty} className="h-10 flex-1 !text-base" />
        <WishlistButton id={product.id} className="h-10 w-10 border" />
      </div>
      <button onClick={() => { addToCart(product, qty); setDrawerOpen(false); router.push("/checkout"); }} className="h-10 w-full rounded-full bg-ink font-semibold text-white hover:bg-navy-700">{t("buyNow")}</button>
      <a
        href={whatsappLink(productMessage(product.name, product.price, qty, typeof window !== "undefined" ? window.location.href : ""))}
        target="_blank" rel="noopener noreferrer"
        className="flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#25D366] font-semibold text-white hover:brightness-95"
      ><WhatsAppIcon /> {t("orderViaWhatsApp")}</a>
    </div>
    {/* Mobile sticky buy bar, sits above the tab bar; right padding leaves room for the WhatsApp button. */}
    <div className="fixed inset-x-0 bottom-[3.6rem] z-30 flex items-center gap-3 border-t bg-white/95 py-2 pl-4 pr-20 backdrop-blur md:hidden">
      <div className="min-w-0 flex-1"><div className="truncate text-[11px] text-gray-500">{product.name}</div><div className="font-bold text-ink">{product.price > 0 ? formatGHS(product.price * qty) : t("askPrice")}</div></div>
      <AddToCartButton product={product} qty={qty} />
    </div>
    </>
  );
}
