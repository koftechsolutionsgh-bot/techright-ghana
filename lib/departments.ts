import type { ArtKind } from "./types";

/**
 * Departments group the shop's many categories into a few big aisles (Laptops, Printers & Ink, ...), so customers
 * pick a department first and then a category inside it. A category's department is the one staff chose in the admin,
 * or, until they choose, a guess from its name (see RULES). Names are translated with the `dept.<slug>` keys.
 */
export interface Department { slug: string; label: string; art: ArtKind; color: string }

/** In the order customers see them. "other" catches anything the name rules don't recognise. */
export const DEPARTMENTS: Department[] = [
  { slug: "laptops", label: "Laptops", art: "laptop", color: "#9AA5B8" },
  { slug: "desktops", label: "Desktops & All-in-Ones", art: "desktop", color: "#4C6FBF" },
  { slug: "monitors", label: "Monitors & Projectors", art: "monitor", color: "#3B4252" },
  { slug: "printers", label: "Printers & Ink", art: "printer", color: "#B8372E" },
  { slug: "networking", label: "Networking", art: "dock", color: "#4C6FBF" },
  { slug: "power", label: "Power & UPS", art: "charger", color: "#F2C94C" },
  { slug: "storage", label: "Storage & Memory", art: "ssd", color: "#E8742A" },
  { slug: "accessories", label: "Accessories & Cables", art: "mouse", color: "#7c3aed" },
  { slug: "software", label: "Software & Security", art: "giftcard", color: "#1F6F5C" },
  { slug: "office", label: "Office Machines", art: "box", color: "#5A6B7E" },
  { slug: "other", label: "More", art: "box", color: "#8D99AE" },
];

const BY_SLUG = new Map(DEPARTMENTS.map((d) => [d.slug, d]));
export const getDepartment = (slug: string) => BY_SLUG.get(slug);

/**
 * Name rules, tried in this order against "<slug> <name>": the first match wins. The order matters: "RAM for Laptop"
 * is Storage, "Laptop Stand" is Accessories and "UPS / Battery / Network Cable" is Power, not Laptops or Networking.
 */
const RULES: [string, RegExp][] = [
  ["software", /software|antivirus|microsoft|kaspersky|\beset\b|licen[cs]e|gift.?card/],
  ["office", /counting|\bcash\b|shredder|laminat|binding|\bpos\b|barcode/],
  ["printers", /printer|toner|\bink\b|cartridge|scanner|copier|\bcanon\b|epson|plotter/],
  ["storage", /ssd|hdd|hard.?(disk|drive)|pen.?drive|flash.?drive|memor(y|ies)|\bram\b|sd.?card|enclosure|storage/],
  ["power", /\bups\b|batter(y|ies)|charger|power|inverter|surge|stabili[sz]er|solar/],
  ["networking", /network|router|\bswitch|wi.?fi|access.?point|tp.?link|d.?link|fortinet|firewall|starlink|\bcat.?[5-8]\b|keystone|face.?plate|\bracks?\b|cabinet|rj.?45|fib(er|re)|modem/],
  ["accessories", /accessor|\bstands?\b|\bbags?\b|sleeve|backpack|cooling|mouse|keyboard|\bkb\b|web.?cam|headset|headphone|earphone|speaker|audio|hdmi|vga|usb|adapter|converter|connector|cable|\bdocks?\b|docking|\bhubs?\b|glasses/],
  ["laptops", /laptop|notebook|macbook|envy|probook|elitebook|thinkpad|ideapad|latitude|chromebook|open.?box|refurb|tablet|\bipad/],
  ["desktops", /desktop|all.?in.?one|\baio\b|apple|imac|mac.?(studio|mini)|tower|workstation/],
  ["monitors", /monitor|projector|display|screen|\btv\b/],
];

/** The department a category's name suggests, or "other". */
export function guessDept(slug: string, label: string): string {
  const text = `${slug} ${label}`.toLowerCase();
  return RULES.find(([, re]) => re.test(text))?.[0] ?? "other";
}

export interface DeptCategory { slug: string; label: string; dept?: string | null }

/** The department a category is in: the one staff chose, else the guess from its name. */
export const deptOf = (c: DeptCategory) => (c.dept && BY_SLUG.has(c.dept) ? c.dept : guessDept(c.slug, c.label));

/** Categories grouped by department, in department order; categories keep their own order inside each group. */
export function groupByDept<T extends DeptCategory>(cats: T[]): { dept: Department; cats: T[] }[] {
  return DEPARTMENTS.map((dept) => ({ dept, cats: cats.filter((c) => deptOf(c) === dept.slug) })).filter((g) => g.cats.length > 0);
}

/** A department's name in the shopper's language. */
export function deptName(d: Department, t: (k: string) => string) {
  const k = `dept.${d.slug}`, v = t(k);
  return v === k ? d.label : v;
}
