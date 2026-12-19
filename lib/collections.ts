import type { Product } from "./types";

/**
 * The shop's built-in collections (the links under the search bar). Each fills itself from the catalogue by a rule, so
 * new stock, price changes and discounts show up without anyone tagging products; a product tagged with the
 * collection's slug (e.g. WooCommerce sale items tagged "deals") is included as well.
 */

/** Price ceiling for Student Laptops, in GHS. */
export const STUDENT_BUDGET = 10_000;

const text = (p: Product) => `${p.name} ${p.description ?? ""} ${Object.values(p.specs ?? {}).join(" ")}`;
// The picture type marks laptops and desktops even in categories staff add later; all-in-ones are drawn as monitors.
const isLaptop = (p: Product) => p.art === "laptop" || p.art === "gaming" || p.category.endsWith("-laptops");
const isComputer = (p: Product) => isLaptop(p) || p.art === "desktop" || /-(desktops|aio)$/.test(p.category);

const GAMING = /gaming|\brtx\b|\bgtx\b|victus|omen|legion|\btuf\b|\brog\b|nitro|predator|alienware|\bloq\b/i;
const BUSINESS = /probook|elitebook|elitedesk|prodesk|latitude|optiplex|vostro|thinkpad|thinkcentre|dell pro\b|\bv1[45]\b/i;
const OFFICE_CATEGORIES = /^(monitors|scanner|projectors|dlink-tplink|tp-link|microsoft-software|docking-station)$|counting-machine|printers$|-ups$|-(desktops|aio)$/;
// Intel Core Ultra 200 series (225U, 255H, 258V...), AMD Ryzen 200 series, and machines sold as AI PCs.
const NEWEST_CPU = /\b2\d\d[UVH]\b|ryzen\W*(?:\d\s*)?(?:pro\s*)?2\d\d\b/i;
// Things people give as presents: computers and personal gadgets, not office supplies (toner, UPS, racks, cabling).
const GIFT = /head(?:set|phone)|earbud|earphone|speaker|airpods|\bmouse\b|keyboard|webcam|\bbag\b|back ?pack|sleeve|pen ?drive|flash ?drive|external (?:hdd|ssd)|portable (?:drive|ssd)|power ?bank|smart ?watch|tablet|ipad|mini kit|monitor/i;

export interface Collection {
  test: (p: Product) => boolean;
  /** How the page is sorted until the shopper picks another order. */
  sort?: "discount" | "price-asc" | "daily";
}

/** Today's date in Ghana (GMT all year, so UTC), e.g. "2026-12-19". */
export const todayKey = () => new Date().toISOString().slice(0, 10);

/**
 * A product's place in today's shuffle: the same for every shopper all day (so "Show more" and reloads keep the
 * order), different the next day. Sort ascending by it.
 */
export function dailyRank(id: string, day = todayKey()) {
  let h = 2166136261; // FNV-1a
  for (const c of `${day}:${id}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; // mix so similar ids don't land side by side
  return h >>> 0;
}

export const COLLECTIONS: Record<string, Collection> = {
  laptops: { test: isLaptop, sort: "price-asc" },
  // Opens in a new order every day so returning shoppers see different deals first.
  deals: { test: (p) => p.flash || (p.price > 0 && p.oldPrice > p.price), sort: "daily" },
  new: { test: (p) => isComputer(p) && (NEWEST_CPU.test(text(p)) || /\bAI\b|NGAI/.test(p.name)) },
  student: { test: (p) => isLaptop(p) && p.price > 0 && p.price <= STUDENT_BUDGET, sort: "price-asc" },
  gaming: { test: (p) => isComputer(p) && GAMING.test(text(p)) },
  office: { test: (p) => (isComputer(p) && BUSINESS.test(p.name)) || OFFICE_CATEGORIES.test(p.category) },
  // Only priced products, so every gift idea can be bought straight away.
  gifts: { test: (p) => p.price > 0 && (isLaptop(p) || GIFT.test(p.name)), sort: "price-asc" },
};

export const inCollection = (slug: string, p: Product) => p.tags.includes(slug) || !!COLLECTIONS[slug]?.test(p);

/** A price band; a missing end means "no limit" on that side. */
export interface Band { lo?: number; hi?: number }

/** Rounds a price to a tidy step so budgets read naturally (GH₵ 8,000 rather than GH₵ 7,965). */
const tidy = (v: number) => { const step = v < 1000 ? 50 : v < 10000 ? 500 : 1000; return Math.max(step, Math.round(v / step) * step); };

/**
 * Splits real prices into `count` budgets holding roughly the same number of products each, so every budget has
 * something in it whatever the stock and prices are. Returns [] when there are too few priced products to split.
 */
export function budgetBands(prices: number[], count: number): Band[] {
  const sorted = prices.filter((p) => p > 0).sort((a, b) => a - b);
  if (sorted.length < count * 2) return [];
  const cuts = [...new Set(Array.from({ length: count - 1 }, (_, i) => tidy(sorted[Math.floor((sorted.length * (i + 1)) / count)])))].sort((a, b) => a - b);
  if (cuts.length < 2) return [];
  return [{ hi: cuts[0] }, ...cuts.slice(1).map((hi, i) => ({ lo: cuts[i], hi })), { lo: cuts[cuts.length - 1] }];
}

export const inBand = (price: number, b: Band) => price > 0 && (b.lo === undefined || price >= b.lo) && (b.hi === undefined || price <= b.hi);
