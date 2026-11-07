import type { Product } from "./types";
import { CONTACT, SCHEDULE, SOCIALS, MAPS_URL } from "./contactInfo";
import { formatGHS } from "./format";
import { SITE_URL } from "./siteUrl";

/**
 * Search-engine data for the shop: page titles and descriptions, and schema.org JSON-LD (the structured data Google
 * reads for the shop's local listing, product prices and stock, and breadcrumbs). Everything here comes from the shop's
 * own details and catalogue; nothing is made up (no invented ratings, reviews or map coordinates).
 */

export const BRAND = "TechRight Ghana";
export const BUSINESS = "TechRight Computers";
export const abs = (path: string) => (/^https?:/.test(path) ? path : `${SITE_URL}${path.startsWith("/") ? "" : "/"}${path}`);

// The shop's address as given in its Terms & Conditions.
const ADDRESS = { "@type": "PostalAddress", streetAddress: "Near City Light, Kokomlemle", addressLocality: "Accra", addressRegion: "Greater Accra", addressCountry: "GH" };
const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const hhmm = (h: number) => `${String(h).padStart(2, "0")}:00`;

/** One line on what the shop is, shared by the structured data, llms.txt and the MCP server card. */
export const SHOP_SUMMARY = "Computer shop near City Light, Kokomlemle, Accra, selling genuine laptops, desktops, monitors, printers and ink, networking gear, UPS and power, storage and memory, software and accessories, with delivery and pay on delivery in Ghana.";

/**
 * The shop as a local business (ComputerStore is the schema.org kind of LocalBusiness that fits; both types are listed so
 * readers that only know LocalBusiness still recognise it): name, address, phone, email, opening hours, social profiles.
 */
export function storeLd(cardsAccepted = false) {
  const sameAs = Object.values(SOCIALS).filter(Boolean);
  const telephone = CONTACT.phoneDisplay.replace(/\s/g, "");
  return {
    "@context": "https://schema.org",
    "@type": ["ComputerStore", "LocalBusiness"],
    "@id": `${SITE_URL}/#store`,
    name: BUSINESS,
    alternateName: BRAND,
    description: SHOP_SUMMARY,
    slogan: "Technology Done Right",
    url: `${SITE_URL}/`,
    logo: abs("/icon.png"),
    image: abs("/icon.png"),
    telephone,
    email: CONTACT.email,
    contactPoint: { "@type": "ContactPoint", contactType: "customer service", telephone, email: CONTACT.email, areaServed: "GH", url: abs("/contact") },
    address: ADDRESS,
    hasMap: MAPS_URL,
    areaServed: { "@type": "Country", name: "Ghana" },
    currenciesAccepted: "GHS",
    paymentAccepted: `Cash, Mobile Money, Bank transfer${cardsAccepted ? ", Credit card, Debit card" : ""}`,
    openingHoursSpecification: Object.entries(SCHEDULE).filter(([, h]) => h).map(([d, h]) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: DAY[+d], opens: hhmm(h![0]), closes: hhmm(h![1]) })),
    hasOfferCatalog: { "@id": `${SITE_URL}/#catalog` },
    ...(sameAs.length && { sameAs }),
  };
}

/** The website, with the search box Google can show under the shop's result. */
export function websiteLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: BRAND,
    alternateName: BUSINESS,
    url: `${SITE_URL}/`,
    publisher: { "@id": `${SITE_URL}/#store` },
    potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/search?q={search_term_string}` }, "query-input": "required name=search_term_string" },
  };
}

export function breadcrumbLd(trail: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, item: abs(t.path) })),
  };
}

/** A category or collection page: the products it lists, in order. */
export function itemListLd(name: string, products: Product[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    numberOfItems: products.length,
    itemListElement: products.slice(0, 48).map((p, i) => ({ "@type": "ListItem", position: i + 1, url: abs(`/product/${p.slug}`), name: p.name })),
  };
}

const availability = (p: Product) => (p.left > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock");

/** A product inside a list: name, picture, brand and, when it has a price, its offer (price in GHS and stock). */
function productEntryLd(p: Product) {
  const url = abs(`/product/${p.slug}`);
  return {
    "@type": "Product",
    "@id": `${url}#product`,
    name: p.name,
    url,
    sku: p.id,
    ...(p.images?.length && { image: abs(p.images[0]) }),
    ...(p.brand && { brand: { "@type": "Brand", name: p.brand } }),
    ...(p.price > 0 && { offers: { "@type": "Offer", url, priceCurrency: "GHS", price: p.price.toFixed(2), availability: availability(p), seller: { "@id": `${SITE_URL}/#store` } } }),
  };
}

/** A list of products with their prices, e.g. the home page's featured products. */
export function productListLd(name: string, path: string, products: Product[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    url: abs(path),
    numberOfItems: products.length,
    itemListElement: products.map((p, i) => ({ "@type": "ListItem", position: i + 1, item: productEntryLd(p) })),
  };
}

export interface CatalogDept { name: string; path: string; products: number; categories: { name: string; path: string; products: number }[] }

/** What the shop sells: one catalogue per department, each listing its categories and how many products they hold. */
export function catalogLd(departments: CatalogDept[]) {
  return {
    "@context": "https://schema.org",
    "@type": "OfferCatalog",
    "@id": `${SITE_URL}/#catalog`,
    name: `${BUSINESS} catalogue`,
    url: `${SITE_URL}/`,
    numberOfItems: departments.length,
    itemListElement: departments.map((d) => ({
      "@type": "OfferCatalog",
      name: d.name,
      url: abs(d.path),
      numberOfItems: d.products,
      itemListElement: d.categories.map((c) => ({ "@type": "OfferCatalog", name: c.name, url: abs(c.path), numberOfItems: c.products })),
    })),
  };
}

/** A page about the shop itself (the About page). */
export function aboutPageLd(path: string, name: string) {
  return {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    "@id": `${abs(path)}#webpage`,
    url: abs(path),
    name,
    about: { "@id": `${SITE_URL}/#store` },
    isPartOf: { "@id": `${SITE_URL}/#website` },
  };
}

/** One product with its price, stock, delivery charge and return terms (from the checkout and the return policy). */
export function productLd(p: Product, categoryName: string, delivery: { fee: number; freeFrom: number }) {
  const url = abs(`/product/${p.slug}`);
  const mpn = p.specs?.["Part number"];
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#product`,
    name: p.name,
    description: p.description || p.name,
    sku: p.id,
    ...(mpn && { mpn }),
    ...(p.images?.length && { image: p.images.map(abs) }),
    brand: { "@type": "Brand", name: p.brand },
    category: categoryName,
    url,
    ...(p.price > 0 && {
      offers: {
        "@type": "Offer",
        url,
        priceCurrency: "GHS",
        price: p.price.toFixed(2),
        availability: availability(p),
        seller: { "@id": `${SITE_URL}/#store` },
        shippingDetails: {
          "@type": "OfferShippingDetails",
          shippingRate: { "@type": "MonetaryAmount", value: p.price >= delivery.freeFrom ? 0 : delivery.fee, currency: "GHS" },
          shippingDestination: { "@type": "DefinedRegion", addressCountry: "GH" },
          deliveryTime: {
            "@type": "ShippingDeliveryTime",
            handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
            transitTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
          },
        },
        hasMerchantReturnPolicy: {
          "@type": "MerchantReturnPolicy",
          applicableCountry: "GH",
          returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
          merchantReturnDays: 2,
          returnMethod: "https://schema.org/ReturnInStore",
          returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
          merchantReturnLink: abs("/refund-policy"),
        },
      },
    }),
  };
}

/** Product names run long ("HP Laptop ..., Intel Core i5 ..., 16GB ..."): keep the part before the first comma for titles. */
export function shortName(name: string) {
  const cut = name.indexOf(",");
  const s = cut >= 20 ? name.slice(0, cut) : name;
  return s.length > 70 ? `${s.slice(0, 67).replace(/\s+\S*$/, "")}…` : s;
}

const segments = (name: string) => name.split(",").map((s) => s.trim()).filter(Boolean);

/** "with 24" monitor" / "without monitor" from the Monitor spec of desktop bundles; otherwise "Key: value". */
const specLabel = (k: string, v: string) =>
  k !== "Monitor" ? `${k}: ${v}` : /^not/i.test(v) ? "without monitor" : `with ${v.replace(/^included\s*/i, "").replace(/[()]/g, "").trim()} monitor`.replace(/\s+/g, " ");

/**
 * A title for the product that no other product shares: the short name when that is unique, otherwise as much more of
 * the name as it takes to tell them apart. Products with identical names (a desktop sold with or without a monitor)
 * are told apart by the spec that differs. Duplicate titles make search engines treat pages as copies of each other.
 */
export function uniqueName(p: Product, all: Product[]) {
  const mine = segments(p.name);
  const others = all.filter((o) => o.id !== p.id).map((o) => segments(o.name));
  const clash = (k: number) => { const head = mine.slice(0, k).join(", "); return others.some((o) => o.slice(0, k).join(", ") === head); };
  const first = shortName(p.name);
  if (!others.some((o) => shortName(o.join(", ")) === first)) return first;
  for (let k = 2; k <= mine.length; k++) if (!clash(k)) return mine.slice(0, k).join(", ");
  const twins = all.filter((o) => o.id !== p.id && o.name.trim() === p.name.trim());
  const key = Object.keys(p.specs ?? {}).find((k) => twins.every((o) => o.specs?.[k] !== p.specs[k]));
  return key ? `${first} – ${specLabel(key, p.specs[key])}` : `${p.name} (${p.id})`;
}

export function productDescription(p: Product) {
  const price = p.price > 0 ? `${formatGHS(p.price)}` : "Ask for price";
  const specs = ["Processor", "Memory", "Storage", "Screen"].map((k) => p.specs?.[k]).filter(Boolean)
    .concat(p.specs?.Monitor ? [specLabel("Monitor", p.specs.Monitor)] : []).join(", ");
  return `${price} – ${shortName(p.name)} at ${BUSINESS}, Kokomlemle, Accra.${specs ? ` ${specs}.` : ""} Genuine ${p.brand} with official warranty, fast delivery and pay on delivery in Ghana.`;
}

/** "GH₵ 3,800 to GH₵ 22,950" for a list of products, or "" when none has a price. */
export function priceRange(products: Product[]) {
  const prices = products.map((p) => p.price).filter((v) => v > 0);
  if (!prices.length) return "";
  const lo = Math.min(...prices), hi = Math.max(...prices);
  return lo === hi ? formatGHS(lo) : `${formatGHS(lo)} to ${formatGHS(hi)}`;
}
