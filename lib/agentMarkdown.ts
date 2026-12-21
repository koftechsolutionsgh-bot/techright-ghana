import "server-only";
import { getAllProducts, getTodaysDeals, getFeaturedProducts } from "@/lib/db";
import { getMenuCategories } from "@/lib/categoryStore";
import { groupByDept } from "@/lib/departments";
import { CONTACT, openingHoursLines } from "@/lib/contactInfo";
import { AGENT_TOOLS } from "@/lib/agent/toolDefs";
import { BRAND, BUSINESS, SHOP_SUMMARY, abs } from "@/lib/seo";
import { paystackEnabled } from "@/lib/paystack";
import { formatGHS } from "@/lib/format";
import type { Product } from "@/lib/types";

/** Markdown for AI agents: /llms.txt, and the home page when a request asks for text/markdown (see proxy.ts). */

/** The shop guide served at /llms.txt (llmstxt.org), built from the live catalogue. */
export async function shopGuideMarkdown(): Promise<string> {
  const [products, categories] = await Promise.all([getAllProducts(), getMenuCategories()]);
  const count = (slug: string) => products.filter((p) => p.category === slug).length;
  const departments = groupByDept(categories).map(({ dept, cats }) => {
    const n = cats.reduce((sum, c) => sum + count(c.slug), 0);
    return `- [${dept.label}](${abs(`/department/${dept.slug}`)}): ${n} products in ${cats.map((c) => `[${c.label}](${abs(`/category/${c.slug}`)})`).join(", ")}`;
  });
  const priced = products.filter((p) => p.price > 0).length;

  return `# ${BRAND} (${BUSINESS})

> ${SHOP_SUMMARY}

- Address: ${CONTACT.address}, Ghana
- Phone and WhatsApp: ${CONTACT.phoneDisplay}
- Email: ${CONTACT.email}
- Opening hours (Ghana time, GMT): ${openingHoursLines().join("; ")}
- Prices are in Ghana cedis (GHS). ${priced} of ${products.length} products show a price; the others say "Ask for price" and are quoted by phone or WhatsApp.
- Delivery is available at a fee, usually in less than 24 hours. ${paystackEnabled() ? "Pay online at checkout through Paystack (Mobile Money: MTN, Telecel, AT; or Visa/Mastercard), or pay on delivery (cash or Mobile Money) within Accra." : "Pay on delivery (cash or Mobile Money) within Accra."}
- Change-of-mind returns within 2 calendar days for eligible items.
- Each product page shows the price, stock, specifications and an "Add to cart" button; checkout needs a free account.

## Departments

${departments.join("\n")}

## Find products

- [Search](${abs("/search?q=hp+laptop")}): put keywords in the q parameter
- [All products](${abs("/category/all")})
- [Today's deals](${abs("/category/deals")}), [New arrivals](${abs("/category/new")}), [Student laptops](${abs("/category/student")}), [Office setup](${abs("/category/office")}), [Gaming](${abs("/category/gaming")}), [Gift ideas](${abs("/category/gifts")})
- [Sitemap](${abs("/sitemap.xml")}): every product, category and department page with its last-changed date

## For AI agents

- [MCP server](${abs("/api/mcp")}): Model Context Protocol over Streamable HTTP, no sign-in, read-only. Tools: ${AGENT_TOOLS.map((t) => t.name).join(", ")}
- [MCP server card](${abs("/.well-known/mcp/server-card.json")}): the server's details and tool list
- In the browser, the same tools are registered with WebMCP (document.modelContext / navigator.modelContext), plus add_to_cart

## About the shop

- [About us](${abs("/about")})
- [Contact](${abs("/contact")}): message form, WhatsApp, map and FAQ
- [Track an order](${abs("/track")}): with the tracking number (starts with TRK-)
- [Refund policy](${abs("/refund-policy")})
- [Terms and conditions](${abs("/terms")})
- [Privacy policy](${abs("/privacy")})
- [Data deletion](${abs("/data-deletion")})
`;
}

const productLine = (p: Product) => {
  const price = p.price > 0 ? formatGHS(p.price) + (p.oldPrice > p.price ? ` (was ${formatGHS(p.oldPrice)})` : "") : "Ask for price";
  const stock = p.left > 0 ? "in stock" : "out of stock";
  return `- [${p.name}](${abs(`/product/${p.slug}`)}): ${price}, ${stock}`;
};

/** The home page as Markdown: today's deals and featured products, then the shop guide. */
export async function homeMarkdown(): Promise<string> {
  const [guide, deals, featured] = await Promise.all([shopGuideMarkdown(), getTodaysDeals(), getFeaturedProducts()]);
  const dealIds = new Set(deals.map((p) => p.id));
  const picks = featured.filter((p) => !dealIds.has(p.id));
  // Products go after the summary and contact lines, before the guide's sections.
  const cut = guide.indexOf("\n## ");
  const sections = [
    deals.length ? `## Today's deals\n\n${deals.map(productLine).join("\n")}\n\nMore: [all deals](${abs("/category/deals")})` : "",
    picks.length ? `## Featured products\n\n${picks.map(productLine).join("\n")}` : "",
  ].filter(Boolean).join("\n\n");
  return sections ? `${guide.slice(0, cut)}\n\n${sections}\n${guide.slice(cut)}` : guide;
}
