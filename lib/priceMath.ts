import type { Product } from "./types";

/** Price-rise sums shared by the AI prices page (which previews them) and the server (which saves them). */
export const MIN_RISE = 1, MAX_RISE = 30, DEFAULT_RISE = 5;

/** The new price after a rise of `percent`, rounded up to a tidy amount (the nearest 0.5, 1, 5 or 10 cedis, by size). */
export function raisedPrice(price: number, percent: number) {
  const raw = Math.round(price * (100 + percent)) / 100;
  const step = raw < 20 ? 0.5 : raw < 100 ? 1 : raw < 1000 ? 5 : 10;
  return Math.ceil(raw / step) * step;
}

/** "Ask for price" products have no price to raise, and a gift card is worth what it says. */
export const canRaise = (p: Pick<Product, "price" | "category" | "art">) => p.price > 0 && p.category !== "gift-cards" && p.art !== "giftcard";

/** What the AI said about a category. Advice is spent once the category has gone up after it was given. */
export const adviceFor = <T>(advice: { at: string; items: Record<string, T> } | null, c: { slug: string; raised?: { at: string } }): T | undefined =>
  (advice && Object.hasOwn(advice.items, c.slug) && !(c.raised && c.raised.at > advice.at) ? advice.items[c.slug] : undefined);
