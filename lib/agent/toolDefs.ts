/**
 * The tools AI agents can use on the shop. The same list is served by the MCP server (/api/mcp), listed in the MCP server
 * card (/.well-known/mcp/server-card.json) and registered for in-browser agents (WebMCP, components/AgentTools.tsx).
 * All of them only read public shop data. No server-only imports here: the browser loads this file too.
 */
export interface AgentToolDef {
  name: string;
  title: string;
  description: string;
  inputSchema: { type: "object"; properties: Record<string, unknown>; required?: string[]; additionalProperties?: boolean };
  annotations: { readOnlyHint: boolean; openWorldHint?: boolean };
}

const READ = { readOnlyHint: true, openWorldHint: false };
const LIST_SORTS = ["popular", "price-asc", "price-desc", "discount"];

export const AGENT_TOOLS: AgentToolDef[] = [
  {
    name: "search_products",
    title: "Search products",
    description: "Search the TechRight Ghana catalogue (laptops, desktops, printers, toners, networking, UPS, storage, accessories...) by keywords such as 'hp laptop core i5', 'canon toner' or 'tp-link router'. Returns matching products with price in Ghana cedis (GHS), stock and link. A null price means 'ask for price': the shop gives a quote by phone or WhatsApp.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Keywords for what the shopper wants", minLength: 1, maxLength: 120 },
        limit: { type: "integer", description: "How many results to return (1-20, default 10)", minimum: 1, maximum: 20 },
      },
      required: ["query"],
      additionalProperties: false,
    },
    annotations: READ,
  },
  {
    name: "get_product",
    title: "Get product details",
    description: "Full details of one product: price (GHS), old price when discounted, stock, description, specifications, pictures, category and department. Accepts the product's slug or its page URL (https://techrightghana.com/product/<slug>).",
    inputSchema: {
      type: "object",
      properties: { slug: { type: "string", description: "Product slug or product page URL", minLength: 1, maxLength: 300 } },
      required: ["slug"],
      additionalProperties: false,
    },
    annotations: READ,
  },
  {
    name: "list_departments",
    title: "List departments and categories",
    description: "The shop's departments (Laptops, Printers & Ink, Power & UPS...) with their categories, links and product counts. Use the slugs with list_products.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: READ,
  },
  {
    name: "list_products",
    title: "List products in a category or department",
    description: "Products in one category (e.g. 'hp-laptops', 'apc-ups'), one department (e.g. 'printers', 'networking') or a collection ('deals', 'new', 'student', 'office', 'gaming', 'gifts', 'all'), sorted and paged. Get slugs from list_departments.",
    inputSchema: {
      type: "object",
      properties: {
        category: { type: "string", description: "Category or collection slug" },
        department: { type: "string", description: "Department slug (used when no category is given)" },
        sort: { type: "string", enum: LIST_SORTS, description: "popular (default), price-asc, price-desc or discount" },
        in_stock_only: { type: "boolean", description: "Only products in stock with a price" },
        limit: { type: "integer", minimum: 1, maximum: 50, description: "Page size (default 20)" },
        offset: { type: "integer", minimum: 0, description: "How many products to skip (default 0)" },
      },
      additionalProperties: false,
    },
    annotations: READ,
  },
  {
    name: "get_store_info",
    title: "Store details",
    description: "TechRight Computers' address, opening hours, phone, WhatsApp, email, delivery charges, payment options, return window and links to the shop's policies.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: READ,
  },
  {
    name: "track_order",
    title: "Track an order",
    description: "Progress of an order from its tracking number (looks like TRK-ABCD2345): current status and timeline only, never the customer's name, phone, address or items.",
    inputSchema: {
      type: "object",
      properties: { tracking_number: { type: "string", description: "Tracking number from the order confirmation", minLength: 4, maxLength: 24 } },
      required: ["tracking_number"],
      additionalProperties: false,
    },
    annotations: READ,
  },
];

/** The MCP server's name and version, shared by the server and its card. Bump the version when the tools change. */
export const MCP_SERVER_INFO = { name: "techright-ghana-shop", title: "TechRight Ghana shop", version: "1.0.0" };
/** MCP protocol versions the server speaks, newest first. */
export const MCP_PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
export const MCP_INSTRUCTIONS = "Read-only access to the TechRight Ghana computer shop in Accra: search products, check prices in Ghana cedis (GHS) and stock, browse departments and categories, get store details and track an order by tracking number. Orders are placed on techrightghana.com: give the shopper the product links. A null price means the shop quotes it on request (phone or WhatsApp).";
