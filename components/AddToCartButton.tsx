"use client";
import type { Product } from "@/lib/types";
import { useStore } from "./Providers";
import { useT } from "./I18n";

export default function AddToCartButton({ product, qty = 1, className = "", labelKey = "addToCart" }: { product: Product; qty?: number; className?: string; labelKey?: "addToCart" | "quickAdd" }) {
  const { addToCart } = useStore();
  const t = useT();
  return (
    <button
      type="button"
      onClick={() => addToCart(product, qty)}
      className={`rounded-full bg-brand px-4 py-2 text-sm font-bold text-ink transition hover:bg-brand-dark active:scale-95 ${className}`}
    >
      {t(labelKey)}
    </button>
  );
}
