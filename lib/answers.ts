import type { Product } from "./types";
import { CONTACT, openingHoursLines } from "./contactInfo";
import { STUDENT_BUDGET, budgetBands, inBand } from "./collections";
import { formatGHS } from "./format";
import { BUSINESS, priceRange, shortName } from "./seo";

/**
 * Questions shoppers ask Google and AI assistants ("how much is ... in Ghana", "does it come with Windows"), answered on
 * the product, category and department pages from the live catalogue and the shop's own delivery, warranty and return
 * terms. Nothing is made up: a question only appears when the shop has the facts to answer it.
 */
export interface Qa { q: string; a: string }

/** What people call these pages when they search. Pages not listed use the name staff gave them. */
const SEARCH_NAME: Record<string, string> = {
  laptops: "Laptops",
  student: "Student Laptops",
  gaming: "Gaming Laptops & PCs",
  "hp-laptops": "HP Laptops",
  "dell-laptops": "Dell Laptops",
  "lenovo-laptops": "Lenovo Laptops",
  "open-box-laptops": "Open Box Laptops",
  "hp-desktops": "HP Desktops",
  "dell-desktops": "Dell Desktops",
  "hp-aio": "HP All-in-One Desktops",
  "lenovo-aio": "Lenovo All-in-One Desktops",
  monitors: "Computer Monitors",
  "internal-ssd": "SSDs (SATA & M.2)",
  "external-storage": "External Hard Drives & SSDs",
  "laptop-ram": "Laptop RAM",
  "desktop-ram": "Desktop RAM",
  "ai-smart-glasses": "AI Smart Glasses",
  "hdmi-cables": "HDMI Cables",
  "cat-7-cable": "Cat 7 Cable",
  "cat-6-cables": "Cat 6 Cables",
  "laptop-stand": "Laptop Stands",
  "docking-station": "Docking Stations",
};
/** Mixed pages ("All Products", "Today's Deals"), where one price range or one name would mean little. */
const MIXED = new Set(["all", "deals", "new", "office", "gifts", "department/other"]);

/** `slug` is a category or collection slug, or "department/<slug>" for a department page. */
const searchName = (slug: string, label: string) => SEARCH_NAME[slug] ?? label;

/** The name inside a sentence: everyday words in lower case, brands and abbreviations as they are ("HP laptops"). */
const inText = (name: string) => name.replace(/\b(Laptops?|Student|Gaming|Desktops?|All-in-One|Computer|Monitors?|Projectors?|Printers?|Ink|External|Hard|Drives?|Cables?|Stands?|Docking|Stations?|Smart|Glasses|Open|Box|Accessories|Storage|Memory|Networking|Power|Software|Security|Office|Machines)\b/g, (w) => w.toLowerCase());

const priced = (products: Product[]) => products.filter((p) => p.price > 0);
const cheapest = (products: Product[]) => priced(products).sort((a, b) => a.price - b.price)[0];

/** Title and description of a category, collection or department page, written the way people search for it. */
export function listingMeta(slug: string, label: string, products: Product[]) {
  const name = searchName(slug, label), low = cheapest(products), range = priceRange(products);
  const from = low ? ` from ${formatGHS(low.price)}` : "";
  if (MIXED.has(slug)) {
    return {
      title: `${label} – Prices in Ghana`,
      description: `Shop ${products.length} products in ${label} at ${BUSINESS}, Kokomlemle, Accra${range ? `, from ${range}` : ""}. Official warranty, fast delivery and pay on delivery in Accra.`,
    };
  }
  if (slug === "student") {
    return {
      title: `Cheap Laptops for Students in Ghana${from ? ` –${from}` : ""}`,
      description: `${products.length} student laptops under ${formatGHS(STUDENT_BUDGET)}${from ? `,${from}` : ""}. Compare prices and specs, order online or on WhatsApp, and pay on delivery in Accra. ${BUSINESS}, Kokomlemle.`,
    };
  }
  // The Laptops department and the Laptops collection list much the same products, so each gets its own title.
  const title = slug === "laptops" ? `Laptop Prices in Ghana${from ? ` –${from}` : ""}`
    : slug === "department/laptops" ? "Laptops in Ghana – HP, Dell, Lenovo & Open Box"
    : `${name} – Price in Ghana${from}`;
  return {
    title,
    description: `Prices for ${inText(name)} in Ghana today${range ? `: ${range}` : ""}. Compare ${products.length} ${products.length === 1 ? "option" : "options"}, order online or on WhatsApp, and pay on delivery in Accra. ${BUSINESS}, Kokomlemle.`,
  };
}

const visit = () => `Visit ${BUSINESS} at ${CONTACT.address}, Ghana (${openingHoursLines().join("; ")})`;
const reach = `call or WhatsApp ${CONTACT.phoneDisplay}`;

function deliveryQa(online: boolean): Qa {
  return {
    q: "Do you deliver, and can I pay on delivery?",
    a: `Yes. Delivery in Ghana is available at a fee, usually in less than 24 hours. Pay on delivery, with cash or Mobile Money, is available within Accra only.${online ? " You can also pay online at checkout with Mobile Money or a Visa or Mastercard." : ""}`,
  };
}

/** Questions about one product. `online` is whether the shop takes online payment. */
export function productFaq(p: Product, online: boolean): Qa[] {
  const name = shortName(p.name), s = p.specs ?? {}, out: Qa[] = [];
  out.push({
    q: `How much is the ${name} in Ghana?`,
    a: p.price > 0
      ? `The ${name} costs ${formatGHS(p.price)} at ${BUSINESS} in Kokomlemle, Accra${p.oldPrice > p.price ? `, down from ${formatGHS(p.oldPrice)}` : ""}.`
      : `Ask us for today's price: ${reach}.`,
  });
  out.push({
    q: `Is the ${name} in stock, and where can I buy it in Accra?`,
    a: p.left > 0 ? `Yes, it is in stock. Order it on this page, ${reach}, or visit us. ${visit()}.` : `It is out of stock right now. To ask when it will be back or what is similar, ${reach}.`,
  });
  const specs = ["Processor", "Memory", "Storage", "Screen"].filter((k) => s[k]).map((k) => `${k}: ${s[k]}`);
  if (specs.length > 1) out.push({ q: `What are the specs of the ${name}?`, a: `${specs.join(". ")}.${s.Touchscreen === "Yes" ? " It has a touchscreen." : ""}` });
  const os = s["Operating system"];
  if (os) {
    out.push({
      q: "Does it come with Windows?",
      a: /^windows/i.test(os) ? `Yes, it comes with ${os}.` : /dos/i.test(os) ? "No. It comes with DOS, so Windows has to be installed before you can use it as a Windows computer. Ask us about this when you order." : `No. It comes with ${os}, not Windows.`,
    });
  }
  if (s.Monitor) out.push({ q: "Does it come with a monitor?", a: /^not/i.test(s.Monitor) ? "No, the monitor is not included." : `Yes. Monitor: ${s.Monitor.toLowerCase()}.` });
  if (s.Condition) out.push({ q: "Is it brand new?", a: `Its condition is: ${s.Condition.toLowerCase()}. Ask us what that means for this item before you buy.` });
  out.push(deliveryQa(online));
  out.push({
    q: "Is there a warranty, and can I return it?",
    a: "Warranty cover depends on the product and its manufacturer, and we tell you the terms before you buy. If you change your mind, ask for a return within 2 calendar days of purchase; the item must be unused, undamaged and complete in its original packaging, and we inspect it first.",
  });
  return out;
}

/** Questions about a category, collection or department. Empty for the mixed pages. */
export function listingFaq(slug: string, label: string, products: Product[], online: boolean): Qa[] {
  if (MIXED.has(slug) || !products.length) return [];
  const name = inText(searchName(slug, label)), withPrice = priced(products), low = cheapest(products), out: Qa[] = [];
  if (low) {
    const inStock = cheapest(products.filter((p) => p.left > 0));
    out.push({
      q: `What is the price of ${name} in Ghana?`,
      a: `${withPrice.length === 1 ? "The price is" : "Prices range from"} ${priceRange(products)} at ${BUSINESS} in Accra.${inStock ? ` The lowest-priced one in stock is the ${shortName(inStock.name)} at ${formatGHS(inStock.price)}.` : ""}`,
    });
    // The same budgets as the price buttons on the page, so the answer matches what the shopper can click.
    const budget = budgetBands(products.map((p) => p.price), 4)[0];
    const picks = budget ? withPrice.filter((p) => p.left > 0 && inBand(p.price, budget)).sort((a, b) => b.price - a.price).slice(0, 3) : [];
    if (budget?.hi && picks.length > 1) out.push({ q: `Which ${name} can I get for ${formatGHS(budget.hi)} or less?`, a: `In stock now: ${picks.map((p) => `${shortName(p.name)} (${formatGHS(p.price)})`).join("; ")}.` });
  }
  out.push({ q: `Where can I buy ${name} in Accra?`, a: `${visit()}. You can also order on this website, or ${reach}.` });
  out.push(deliveryQa(online));
  return out;
}

/** The same questions as structured data. Must match what the page shows. */
export const faqLd = (items: Qa[]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: items.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
});
