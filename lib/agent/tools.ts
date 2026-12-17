import "server-only";
import type { Product } from "@/lib/types";
import { getAllProducts, getProductBySlug, getProductsByCategory, DELIVERY_FEE, FREE_DELIVERY_MIN } from "@/lib/db";
import { findCategory, getDepartmentCategories, getMenuCategories, listCategories } from "@/lib/categoryStore";
import { getDepartment, groupByDept } from "@/lib/departments";
import { matchProducts, trackOrder } from "@/lib/ai/tools";
import { CONTACT, MAPS_URL, SOCIALS, openingHoursLines } from "@/lib/contactInfo";
import { checkoutMethods } from "@/lib/paystack";
import { discountPct, formatGHS } from "@/lib/format";
import { whatsappLink } from "@/lib/whatsapp";
import { BRAND, BUSINESS, SHOP_SUMMARY, abs } from "@/lib/seo";
import { AGENT_TOOLS } from "./toolDefs";

/** A wrong or missing argument: reported back to the agent as a tool error it can fix, not as a server failure. */
export class ToolInputError extends Error {}

const str = (v: unknown, name: string, required = false, max = 300) => {
  const s = typeof v === "string" ? v.trim() : v === undefined || v === null ? "" : String(v).trim();
  if (required && !s) throw new ToolInputError(`"${name}" is required.`);
  return s.slice(0, max);
};
const int = (v: unknown, def: number, min: number, max: number) => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.floor(n))) : def;
};

const PAY_LABEL: Record<string, string> = { paystack: "Pay now online through Paystack (Mobile Money: MTN, Telecel, AT; or Visa/Mastercard)", pod: "Pay on delivery (cash or Mobile Money, within Accra)" };

/** One product in a list: what an agent needs to compare and link to it. */
function summary(p: Product, catLabel: (slug: string) => string) {
  const priced = p.price > 0;
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    brand: p.brand || null,
    url: abs(`/product/${p.slug}`),
    price: priced ? p.price : null,
    currency: "GHS",
    price_text: priced ? formatGHS(p.price) : "Ask for price",
    ...(priced && p.oldPrice > p.price && { old_price: p.oldPrice, discount_percent: discountPct(p.price, p.oldPrice) }),
    in_stock: p.left > 0,
    category: catLabel(p.category),
  };
}

async function labeller() {
  const cats = await listCategories();
  const m = new Map(cats.map((c) => [c.slug, c.label]));
  return (slug: string) => m.get(slug) ?? slug;
}

async function searchProducts(a: Record<string, unknown>) {
  const query = str(a.query, "query", true, 120);
  const limit = int(a.limit, 10, 1, 20);
  const [{ usable, ranked }, label] = await Promise.all([matchProducts(query), labeller()]);
  if (!usable) return { query, total: 0, products: [], note: "The query has no usable keywords. Try product words like 'hp laptop' or 'toner 305A'." };
  return {
    query,
    total: ranked.length,
    products: ranked.slice(0, limit).map((p) => summary(p, label)),
    ...(ranked.length === 0 && { note: "Nothing matched. Try other words, or browse with list_departments." }),
  };
}

async function getProduct(a: Record<string, unknown>) {
  const raw = str(a.slug, "slug", true);
  const slug = raw.replace(/^https?:\/\/[^/]+/i, "").replace(/^\/?product\//, "").replace(/[?#].*$/, "").replace(/\/+$/, "");
  const p = await getProductBySlug(slug);
  if (!p) return { found: false, slug, note: "No product with that slug. Use search_products to find one." };
  const [label, cat] = await Promise.all([labeller(), findCategory(p.category)]);
  const dept = cat?.dept ? getDepartment(cat.dept) : undefined;
  return {
    found: true,
    ...summary(p, label),
    description: p.description || null,
    specs: p.specs ?? {},
    images: (p.images ?? []).map(abs),
    category: { slug: p.category, name: label(p.category), url: abs(`/category/${p.category}`) },
    department: dept ? { slug: dept.slug, name: dept.label, url: abs(`/department/${dept.slug}`) } : null,
    how_to_buy: p.price > 0 ? `Order on the product page (${abs(`/product/${p.slug}`)}); delivery ${formatGHS(DELIVERY_FEE)}, free from ${formatGHS(FREE_DELIVERY_MIN)}.` : "Ask the shop for a price by phone or WhatsApp (see get_store_info).",
  };
}

async function listDepartments() {
  const [cats, products] = await Promise.all([getMenuCategories(), getAllProducts()]);
  const count = (slug: string) => products.filter((p) => p.category === slug).length;
  return {
    departments: groupByDept(cats).map(({ dept, cats: list }) => ({
      slug: dept.slug,
      name: dept.label,
      url: abs(`/department/${dept.slug}`),
      product_count: list.reduce((n, c) => n + count(c.slug), 0),
      categories: list.map((c) => ({ slug: c.slug, name: c.label, url: abs(`/category/${c.slug}`), product_count: count(c.slug) })),
    })),
    collections: ["deals", "new", "student", "office", "gaming", "gifts", "all"].map((s) => ({ slug: s, url: abs(`/category/${s}`) })),
  };
}

/** Discount in percent, 0 when the product has no lower price than before. */
const off = (p: Product) => (p.price > 0 && p.oldPrice > p.price ? discountPct(p.price, p.oldPrice) : 0);

const SORTS: Record<string, (a: Product, b: Product) => number> = {
  popular: (a, b) => b.reviews - a.reviews,
  // Products without a price ("ask for price") go last.
  "price-asc": (a, b) => (a.price > 0 ? a.price : Number.MAX_SAFE_INTEGER) - (b.price > 0 ? b.price : Number.MAX_SAFE_INTEGER),
  "price-desc": (a, b) => b.price - a.price,
  discount: (a, b) => off(b) - off(a),
};

async function listProducts(a: Record<string, unknown>) {
  const category = str(a.category, "category", false, 60), department = str(a.department, "department", false, 60);
  const sort = SORTS[str(a.sort, "sort")] ? str(a.sort, "sort") : "popular";
  const limit = int(a.limit, 20, 1, 50), offset = int(a.offset, 0, 0, 100_000);
  let list: Product[];
  let scope: { type: string; slug: string; name: string; url: string };
  if (category) {
    const cat = await findCategory(category);
    if (!cat) throw new ToolInputError(`Unknown category "${category}". Get valid slugs from list_departments.`);
    list = await getProductsByCategory(category);
    scope = { type: "category", slug: cat.slug, name: cat.label, url: abs(`/category/${cat.slug}`) };
  } else if (department) {
    const d = await getDepartmentCategories(department);
    if (!d) throw new ToolInputError(`Unknown department "${department}". Get valid slugs from list_departments.`);
    list = (await getAllProducts()).filter((p) => d.slugs.has(p.category));
    scope = { type: "department", slug: d.dept.slug, name: d.dept.label, url: abs(`/department/${d.dept.slug}`) };
  } else {
    list = await getAllProducts();
    scope = { type: "all", slug: "all", name: "All products", url: abs("/category/all") };
  }
  if (a.in_stock_only === true) list = list.filter((p) => p.left > 0 && p.price > 0);
  const label = await labeller();
  const sorted = [...list].sort(SORTS[sort]);
  return { ...scope, sort, total: sorted.length, offset, products: sorted.slice(offset, offset + limit).map((p) => summary(p, label)) };
}

function storeInfo() {
  return {
    name: BUSINESS,
    also_known_as: BRAND,
    summary: SHOP_SUMMARY,
    website: abs("/"),
    address: { street: "Near City Light, Kokomlemle", city: "Accra", region: "Greater Accra", country: "Ghana", text: CONTACT.address },
    map_url: MAPS_URL,
    opening_hours: openingHoursLines(),
    timezone: "Africa/Accra (GMT, no daylight saving)",
    phone: CONTACT.phoneDisplay,
    whatsapp: whatsappLink("Hello TechRight Computers"),
    email: CONTACT.email,
    social: Object.fromEntries(Object.entries(SOCIALS).filter(([, v]) => v)),
    delivery: { fee: DELIVERY_FEE, free_from: FREE_DELIVERY_MIN, currency: "GHS", text: `Delivery is available, usually in less than 24 hours: ${formatGHS(DELIVERY_FEE)}, free on orders from ${formatGHS(FREE_DELIVERY_MIN)}.` },
    payment_at_checkout: checkoutMethods().map((m) => PAY_LABEL[m] ?? m),
    returns: { change_of_mind_days: 2, policy: abs("/refund-policy") },
    ordering: "Customers order on the website (sign-in needed at checkout) or by phone/WhatsApp. Products without a price are quoted on request.",
    pages: { about: abs("/about"), contact: abs("/contact"), track_order: abs("/track"), terms: abs("/terms"), privacy: abs("/privacy"), refund_policy: abs("/refund-policy") },
  };
}

async function track(a: Record<string, unknown>) {
  const code = str(a.tracking_number, "tracking_number", true, 24);
  const r = await trackOrder(code);
  return { ...r, ...(r.found && { page: abs(`/track/${encodeURIComponent(code.toUpperCase())}`) }) };
}

const RUN: Record<string, (a: Record<string, unknown>) => Promise<object> | object> = {
  search_products: searchProducts,
  get_product: getProduct,
  list_departments: listDepartments,
  list_products: listProducts,
  get_store_info: storeInfo,
  track_order: track,
};

// Every published tool must have a runner, and the other way round.
if (AGENT_TOOLS.some((t) => !RUN[t.name]) || Object.keys(RUN).length !== AGENT_TOOLS.length) throw new Error("Agent tool list and runners are out of step");

export const hasAgentTool = (name: string) => Object.prototype.hasOwnProperty.call(RUN, name);

/** Runs one tool. Throws ToolInputError for bad arguments. */
export async function runAgentTool(name: string, args: Record<string, unknown>) {
  return RUN[name](args && typeof args === "object" ? args : {});
}

