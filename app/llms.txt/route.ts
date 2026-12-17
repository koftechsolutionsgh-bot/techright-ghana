import { getAllProducts, DELIVERY_FEE, FREE_DELIVERY_MIN } from "@/lib/db";
import { getMenuCategories } from "@/lib/categoryStore";
import { groupByDept } from "@/lib/departments";
import { CONTACT, openingHoursLines } from "@/lib/contactInfo";
import { formatGHS } from "@/lib/format";
import { AGENT_TOOLS } from "@/lib/agent/toolDefs";
import { BRAND, BUSINESS, SHOP_SUMMARY, abs } from "@/lib/seo";
import { paystackEnabled } from "@/lib/paystack";

// Built from the live catalogue on each request, so new categories and product counts show up without a redeploy.
export const dynamic = "force-dynamic";

/** /llms.txt (llmstxt.org): a short Markdown guide to the shop for AI agents and language models. */
export async function GET() {
  const [products, categories] = await Promise.all([getAllProducts(), getMenuCategories()]);
  const count = (slug: string) => products.filter((p) => p.category === slug).length;
  const departments = groupByDept(categories).map(({ dept, cats }) => {
    const n = cats.reduce((sum, c) => sum + count(c.slug), 0);
    return `- [${dept.label}](${abs(`/department/${dept.slug}`)}): ${n} products in ${cats.map((c) => `[${c.label}](${abs(`/category/${c.slug}`)})`).join(", ")}`;
  });
  const priced = products.filter((p) => p.price > 0).length;

  const text = `# ${BRAND} (${BUSINESS})

> ${SHOP_SUMMARY}

- Address: ${CONTACT.address}, Ghana
- Phone and WhatsApp: ${CONTACT.phoneDisplay}
- Email: ${CONTACT.email}
- Opening hours (Ghana time, GMT): ${openingHoursLines().join("; ")}
- Prices are in Ghana cedis (GHS). ${priced} of ${products.length} products show a price; the others say "Ask for price" and are quoted by phone or WhatsApp.
- Delivery is available, usually in less than 24 hours: ${formatGHS(DELIVERY_FEE)}, free on orders from ${formatGHS(FREE_DELIVERY_MIN)}. ${paystackEnabled() ? "Pay online at checkout through Paystack (Mobile Money: MTN, Telecel, AT; or Visa/Mastercard), or pay on delivery (cash or Mobile Money) within Accra." : "Pay on delivery (cash or Mobile Money) within Accra."}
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
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
