import "server-only";
import { getAllProducts, getOrderByTracking, getProductBySlug } from "@/lib/db";
import { listCategories } from "@/lib/categoryStore";
import { saveContactMessage } from "@/lib/contact";
import { REPLY_HOURS } from "@/lib/contactInfo";
import { formatGHS } from "@/lib/format";
import { whatsappLink } from "@/lib/whatsapp";
import type { Product } from "@/lib/types";

/** What the assistant is allowed to do. Every tool only reads public shop data, except request_human which files a contact request. */
export interface ToolDef { name: string; description: string; parameters: Record<string, unknown> }

export const TOOLS: ToolDef[] = [
  {
    name: "search_products",
    description: "Search the TechRight catalogue by what the customer wants (e.g. 'student laptop', 'HP toner 205A', 'router', 'UPS'). Returns up to 6 matching products with links.",
    parameters: { type: "object", properties: { query: { type: "string", description: "Keywords from the customer's request" } }, required: ["query"] },
  },
  {
    name: "get_product",
    description: "Get the details and specifications of one product by its slug (the last part of its link, e.g. from a search result).",
    parameters: { type: "object", properties: { slug: { type: "string" } }, required: ["slug"] },
  },
  {
    name: "track_order",
    description: "Look up an order's progress from its tracking number (looks like TRK-ABCD2345). Only shows the status and timeline, never personal details.",
    parameters: { type: "object", properties: { code: { type: "string", description: "The tracking number the customer gave" } }, required: ["code"] },
  },
  {
    name: "request_human",
    description: "Pass the customer to the TechRight team. Use it when you cannot answer, for quotes and bulk orders, warranty claims, complaints or anything about a specific order beyond its status. You must have the customer's name and phone number first.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string" }, phone: { type: "string", description: "Customer's phone or WhatsApp number" },
        topic: { type: "string", enum: ["order", "product", "warranty", "bulk", "other"] },
        message: { type: "string", description: "A clear summary of what the customer needs (10+ characters)" },
      },
      required: ["name", "phone", "message"],
    },
  },
];

const STOP = new Set(["i", "a", "an", "the", "for", "of", "to", "in", "on", "with", "and", "or", "do", "you", "have", "any", "is", "are", "me", "my", "need", "want", "looking", "buy", "get", "good", "best", "some", "that", "this", "can", "what", "which", "please", "price", "cost", "how", "much"]);
const stem = (w: string) => (w.length > 4 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
const ALIASES: Record<string, string[]> = { laptop: ["notebook", "elitebook", "probook", "thinkpad", "latitude", "omnibook"], desktop: ["tower", "pc"], printer: ["laserjet", "ecotank"], monitor: ["screen", "display"], ups: ["inverter", "backup"], router: ["wifi", "wireless"], headphone: ["headset"], ssd: ["storage", "drive"] };

function shortName(p: Product) {
  const n = p.name.replace(/\s+/g, " ");
  return n.length > 90 ? n.slice(0, 90).replace(/[,\s(]+\S*$/, "") + "…" : n;
}
function availability(p: Product) {
  if (p.price <= 0) return "ask the team to confirm price and availability";
  return p.left > 0 ? "in stock" : "currently out of stock";
}
function summary(p: Product, catLabel: string) {
  return { name: shortName(p), slug: p.slug, link: `/product/${p.slug}`, brand: p.brand || undefined, category: catLabel, price: p.price > 0 ? formatGHS(p.price) : "ask for price", availability: availability(p) };
}

/**
 * Catalogue products matching a shopper's words, best match first (also used by the MCP and in-browser agent tools).
 * `usable` is false when the query had no keywords left after dropping filler words.
 */
export async function matchProducts(query: string): Promise<{ usable: boolean; ranked: Product[]; label: Map<string, string> }> {
  const [all, cats] = await Promise.all([getAllProducts(), listCategories()]);
  const label = new Map(cats.map((c) => [c.slug, c.label]));
  const tokens = [...new Set(query.toLowerCase().replace(/[^a-z0-9.\-\s]/g, " ").split(/\s+/).map(stem).filter((t) => t.length >= 2 && !STOP.has(t)))];
  if (!tokens.length) return { usable: false, ranked: [], label };
  const scored = all.map((p) => {
    const name = p.name.toLowerCase(), hay = `${name} ${p.brand} ${label.get(p.category) ?? p.category} ${p.tags.join(" ")} ${Object.values(p.specs).join(" ")}`.toLowerCase();
    let score = 0;
    // match whole words (or word starts) so "phone" does not hit "headphone"
    const has = (text: string, w: string) => new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(text);
    for (const t of tokens) {
      if (has(name, t)) score += 3;
      else if (has(hay, t)) score += 1;
      else if ((ALIASES[t] ?? []).some((a) => has(hay, a))) score += 1;
    }
    return { p, score: score + (p.images?.length ? 0.2 : 0) };
  }).filter((x) => x.score >= Math.max(1, tokens.length * 0.8)).sort((a, b) => b.score - a.score);
  return { usable: true, ranked: scored.map((x) => x.p), label };
}

export async function searchProducts(query: string) {
  const { usable, ranked, label } = await matchProducts(query);
  if (!usable) return { results: [], note: "No usable keywords in the query." };
  const results = ranked.slice(0, 6).map((p) => summary(p, label.get(p.category) ?? p.category));
  return { results, total_matches: ranked.length, note: results.length ? undefined : "Nothing matched. Try other words, or offer to pass the request to the team." };
}

export async function getProduct(slug: string) {
  const p = await getProductBySlug(String(slug).replace(/^\/?product\//, ""));
  if (!p) return { found: false };
  const cats = await listCategories();
  return { found: true, ...summary(p, cats.find((c) => c.slug === p.category)?.label ?? p.category), specs: p.specs, description: p.description.slice(0, 400) };
}

const STATUS_TEXT: Record<string, string> = { placed: "Order placed", confirmed: "Confirmed", packed: "Packed", out_for_delivery: "Out for delivery", delivered: "Delivered", cancelled: "Cancelled" };

export async function trackOrder(code: string) {
  const c = String(code).trim().toUpperCase();
  if (!/^(TRK|TRG)-[A-Z0-9]{4,14}$/.test(c)) return { found: false, note: "That does not look like a tracking number (it starts with TRK- followed by letters and digits)." };
  const o = await getOrderByTracking(c);
  if (!o) return { found: false, note: "No order found for that tracking number. Ask the customer to check it." };
  return {
    found: true, tracking_number: o.trackingNumber, status: STATUS_TEXT[o.status] ?? o.status,
    last_update: o.history[o.history.length - 1]?.at,
    timeline: o.history.map((h) => ({ step: STATUS_TEXT[h.status] ?? h.status, at: h.at })),
  };
}

const SUBJECT = { order: "subjOrder", product: "subjProduct", warranty: "subjWarranty", bulk: "subjBulk", other: "subjOther" } as const;

export async function requestHuman(a: { name?: unknown; phone?: unknown; topic?: unknown; message?: unknown }) {
  const subject = SUBJECT[(a.topic as keyof typeof SUBJECT) in SUBJECT ? (a.topic as keyof typeof SUBJECT) : "other"];
  const msg = `[Sent by the website chat assistant] ${typeof a.message === "string" ? a.message : ""}`;
  const r = await saveContactMessage({ name: a.name, phone: a.phone, subject, message: msg });
  if ("error" in r) return { saved: false, problem: r.error, note: "Ask the customer for a valid name and a Ghana phone number, then try again." };
  return { saved: true, whatsapp_link: whatsappLink(`Hello TechRight Computers, I just sent a request from the website chat: ${String(a.message).slice(0, 200)}`), team_replies_within_hours: REPLY_HOURS };
}

export async function runTool(name: string, args: Record<string, unknown>) {
  switch (name) {
    case "search_products": return searchProducts(String(args.query ?? ""));
    case "get_product": return getProduct(String(args.slug ?? ""));
    case "track_order": return trackOrder(String(args.code ?? ""));
    case "request_human": return requestHuman(args);
    default: return { error: "unknown tool" };
  }
}
