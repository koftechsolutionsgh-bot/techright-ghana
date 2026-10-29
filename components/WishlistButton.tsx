"use client";
import { Heart } from "./Icons";
import { useStore } from "./Providers";
import { useT } from "./I18n";

export default function WishlistButton({ id, className = "" }: { id: string; className?: string }) {
  const { wishlist, toggleWish } = useStore();
  const t = useT();
  const on = wishlist.includes(id);
  return (
    <button
      type="button"
      aria-label={t("wishlist")}
      aria-pressed={on}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleWish(id); }}
      className={`grid place-items-center rounded-full bg-white/90 shadow-card transition hover:scale-110 active:scale-125 ${on ? "text-sale" : "text-gray-500"} ${className}`}
    >
      <Heart className="w-4 h-4" filled={on} />
    </button>
  );
}
