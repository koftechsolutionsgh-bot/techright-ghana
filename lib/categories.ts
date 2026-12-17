import type { ArtKind } from "./types";
export interface Category { slug: string; label: string; }

// Sidebar categories (order matters).
export const SIDEBAR_CATEGORIES: Category[] = [
  { slug: "laptops", label: "Laptops" },
  { slug: "gaming-laptops", label: "Gaming Laptops" },
  { slug: "tablets", label: "2-in-1 & Tablets" },
  { slug: "monitors", label: "Monitors" },
  { slug: "keyboards-mice", label: "Keyboards & Mice" },
  { slug: "audio", label: "Headphones & Audio" },
  { slug: "bags", label: "Bags & Sleeves" },
  { slug: "chargers", label: "Chargers & Power" },
  { slug: "storage", label: "Storage & SSDs" },
  { slug: "docks", label: "Docks & Hubs" },
  { slug: "refurbished", label: "Refurbished Deals" },
  { slug: "bulk", label: "Business Bulk Orders" },
];

// Real product categories plus virtual collections used by the sub-nav.
export const EXTRA_CATEGORIES: Category[] = [
  { slug: "webcams", label: "Webcams" },
  { slug: "stands", label: "Laptop Stands" },
  { slug: "gift-cards", label: "Gift Cards" },
  { slug: "deals", label: "Today's Deals" },
  { slug: "new", label: "New Arrivals" },
  { slug: "student", label: "Student Laptops" },
  { slug: "office", label: "Office Setup" },
  { slug: "gaming", label: "Gaming" },
  { slug: "gifts", label: "Gift Ideas" },
  { slug: "all", label: "All Products" },
];

export const ALL_CATEGORIES = [...SIDEBAR_CATEGORIES, ...EXTRA_CATEGORIES];

const DEFAULT_LABEL: Record<string, string> = Object.fromEntries(ALL_CATEGORIES.map((c) => [c.slug, c.label]));

/**
 * The name to show for a category. Built-in categories use the translated name unless staff renamed them in the
 * admin; categories staff created use the name they typed (English), since only built-ins have translations.
 */
export function catName(slug: string, label: string, t: (k: string) => string) {
  const def = DEFAULT_LABEL[slug];
  if (def === undefined || label !== def) return label;
  const k = `cat.${slug}`, v = t(k);
  return v === k ? label : v;
}
export const getCategory = (slug: string) => ALL_CATEGORIES.find((c) => c.slug === slug);

export const SUB_NAV = [
  { key: "cat.deals", href: "/category/deals" },
  { key: "cat.new", href: "/category/new" },
  { key: "cat.student", href: "/category/student" },
  { key: "navGaming", href: "/category/gaming" },
  { key: "cat.office", href: "/category/office" },
];

/** Home-page tiles. Tiles with a `key` are translated; the others show their English label in every language. */
export const ACCESSORY_TILES: readonly { label: string; key?: string; slug: string; art: ArtKind }[] = [
  { label: "Monitors", key: "accMonitors", slug: "monitors", art: "monitor" },
  { label: "Accessories", slug: "accessories", art: "mouse" },
  { label: "Printers", slug: "hp-printers", art: "printer" },
  { label: "Toners", slug: "hp-toners", art: "printer" },
  { label: "UPS & Power", slug: "solid-ups", art: "charger" },
  { label: "Networking", slug: "dlink-tplink", art: "dock" },
  { label: "Storage", slug: "external-storage", art: "ssd" },
  { label: "Memory", slug: "laptop-ram", art: "ssd" },
];

export const BRANDS = ["HP", "Lenovo", "Dell", "Apple", "Canon", "Epson", "TP-Link", "Logitech", "Seagate", "Kingston", "Kaspersky", "Fortinet"];
