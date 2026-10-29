import "server-only";
import type { ArtKind, Product } from "./types";

/**
 * WooCommerce bridge. When WC_URL / WC_KEY / WC_SECRET are set, the catalogue and stock levels come from
 * the WooCommerce store (REST API v3) and placed orders are pushed back so WooCommerce reduces stock.
 * When they are not set, lib/db.ts keeps using data/products.json.
 */
const BASE = (process.env.WC_URL ?? "").replace(/\/+$/, "");
const KEY = process.env.WC_KEY ?? "";
const SECRET = process.env.WC_SECRET ?? "";
const REVALIDATE = Number(process.env.WC_REVALIDATE_SECONDS ?? 60);

export const wcEnabled = Boolean(BASE && KEY && SECRET);

async function wc<T>(path: string, init?: RequestInit & { next?: { revalidate: number } }): Promise<T> {
  const res = await fetch(`${BASE}/wp-json/wc/v3/${path}`, {
    ...init,
    headers: {
      Authorization: `Basic ${Buffer.from(`${KEY}:${SECRET}`).toString("base64")}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  if (!res.ok) throw new Error(`WooCommerce ${res.status} on ${path}`);
  return (await res.json()) as T;
}

interface WcProduct {
  id: number; slug: string; name: string; status: string; description: string; short_description: string;
  price: string; regular_price: string; sale_price: string; on_sale: boolean; featured: boolean;
  manage_stock: boolean; stock_quantity: number | null; stock_status: "instock" | "outofstock" | "onbackorder";
  average_rating: string; rating_count: number;
  categories: { slug: string; name: string }[]; tags: { slug: string }[];
  images: { src: string }[];
  attributes: { name: string; options: string[]; visible: boolean }[];
  meta_data: { key: string; value: unknown }[];
}

const strip = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

const ART_BY_CATEGORY: Record<string, ArtKind> = {
  laptops: "laptop", "gaming-laptops": "gaming", tablets: "tablet", monitors: "monitor", "keyboards-mice": "keyboard",
  audio: "headphones", bags: "backpack", chargers: "charger", storage: "ssd", docks: "dock", webcams: "webcam",
  stands: "stand", "gift-cards": "giftcard", refurbished: "laptop", bulk: "laptop",
};

function toProduct(p: WcProduct): Product {
  const category = p.categories[0]?.slug ?? "all";
  const price = Number(p.price) || 0;
  const regular = Number(p.regular_price) || price;
  const meta = (k: string) => p.meta_data.find((m) => m.key === k)?.value;
  const brand = p.attributes.find((a) => /^brand$/i.test(a.name))?.options[0] ?? String(meta("brand") ?? "");
  const tracked = p.manage_stock && p.stock_quantity != null;
  const left = p.stock_status === "outofstock" ? 0 : tracked ? Math.max(0, p.stock_quantity!) : 99;
  const tags = p.tags.map((t) => t.slug);
  return {
    id: `wc-${p.id}`,
    slug: p.slug,
    name: p.name,
    brand,
    category,
    price,
    oldPrice: p.on_sale && regular > price ? regular : price,
    rating: Number(p.average_rating) || 0,
    reviews: p.rating_count,
    left,
    // WooCommerce has no "started with" quantity; allow an override via a custom field.
    stockTotal: Math.max(Number(meta("stock_total")) || 0, left, 1),
    flash: p.on_sale && p.featured,
    tags: p.on_sale && !tags.includes("deals") ? [...tags, "deals"] : tags,
    art: ART_BY_CATEGORY[category] ?? "laptop",
    color: "#9AA5B8",
    description: strip(p.short_description || p.description),
    specs: Object.fromEntries(p.attributes.filter((a) => a.visible && !/^brand$/i.test(a.name)).map((a) => [a.name, a.options.join(", ")])),
    images: p.images.map((i) => i.src),
  };
}

/** The whole published catalogue, cached for WC_REVALIDATE_SECONDS (default 60) so stock stays fresh. */
export async function fetchWcProducts(): Promise<Product[]> {
  const out: WcProduct[] = [];
  for (let page = 1; page <= 20; page++) {
    const batch = await wc<WcProduct[]>(`products?status=publish&per_page=100&page=${page}`, { next: { revalidate: REVALIDATE } });
    out.push(...batch);
    if (batch.length < 100) break;
  }
  return out.map(toProduct);
}

/** Pushes a placed order to WooCommerce ("on-hold" reduces stock without marking it paid). Never throws. */
export async function pushOrderToWc(order: {
  id: string; trackingNumber: string; paid: boolean; paymentLabel: string;
  lines: { id: string; qty: number }[];
  customer: { name: string; phone: string; email?: string; address: string; city: string };
}) {
  if (!wcEnabled) return;
  const line_items = order.lines.filter((l) => l.id.startsWith("wc-")).map((l) => ({ product_id: Number(l.id.slice(3)), quantity: l.qty }));
  if (!line_items.length) return;
  const [first, ...rest] = order.customer.name.trim().split(/\s+/);
  try {
    await wc("orders", {
      method: "POST",
      body: JSON.stringify({
        status: order.paid ? "processing" : "on-hold",
        set_paid: order.paid,
        payment_method_title: order.paymentLabel,
        billing: { first_name: first, last_name: rest.join(" "), phone: order.customer.phone, email: order.customer.email ?? "", address_1: order.customer.address, city: order.customer.city, country: "GH" },
        shipping: { first_name: first, last_name: rest.join(" "), address_1: order.customer.address, city: order.customer.city, country: "GH" },
        line_items,
        meta_data: [{ key: "techright_order_id", value: order.id }, { key: "tracking_number", value: order.trackingNumber }],
      }),
    });
  } catch (e) {
    console.error("Could not push order to WooCommerce:", e);
  }
}
