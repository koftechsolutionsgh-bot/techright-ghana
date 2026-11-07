"use client";
import { useEffect, useRef } from "react";
import { AGENT_TOOLS } from "@/lib/agent/toolDefs";
import type { Product } from "@/lib/types";
import { useStore } from "./Providers";

/**
 * WebMCP: registers the shop's tools with an AI agent built into the visitor's browser, when the browser offers one.
 * The W3C draft (November 2026) puts the API on document.modelContext; earlier drafts and Chrome's first builds used
 * navigator.modelContext, so both are tried. The read-only tools ask the shop's MCP server (/api/mcp); add_to_cart puts a
 * product in this visitor's cart and opens it, and the visitor still reviews the cart and checks out themselves.
 * Browsers without WebMCP skip all of this.
 */
type ToolResult = { content: { type: "text"; text: string }[]; structuredContent?: unknown; isError?: boolean };
interface WebMcpTool {
  name: string; title: string; description: string;
  inputSchema: object; annotations: { readOnlyHint: boolean; openWorldHint?: boolean };
  execute: (input: Record<string, unknown>, options?: { signal?: AbortSignal }) => Promise<ToolResult>;
}
interface ModelContext {
  registerTool: (tool: WebMcpTool, options?: { signal?: AbortSignal }) => unknown;
  unregisterTool?: (name: string) => unknown;
}

const say = (text: string, isError = false): ToolResult => ({ content: [{ type: "text", text }], ...(isError && { isError: true }) });
const data = (d: object): ToolResult => ({ content: [{ type: "text", text: JSON.stringify(d) }], structuredContent: d });

async function askServer(name: string, args: Record<string, unknown>, signal?: AbortSignal): Promise<ToolResult> {
  try {
    const r = await fetch("/api/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args ?? {} } }),
      signal,
    });
    const d = await r.json().catch(() => null);
    return d?.result ?? say(d?.error?.message ?? `The shop could not answer (HTTP ${r.status}).`, true);
  } catch {
    return say("The shop could not be reached. Check the connection and try again.", true);
  }
}

export default function AgentTools() {
  const { addToCart, setDrawerOpen } = useStore();
  const cart = useRef({ addToCart, setDrawerOpen });
  useEffect(() => { cart.current = { addToCart, setDrawerOpen }; });

  useEffect(() => {
    const scope = globalThis as unknown as { navigator?: { modelContext?: ModelContext }; document?: { modelContext?: ModelContext } };
    const contexts = [...new Set([scope.navigator?.modelContext, scope.document?.modelContext])].filter((c): c is ModelContext => !!c && typeof c.registerTool === "function");
    if (!contexts.length) return;

    const addToCartTool: WebMcpTool = {
      name: "add_to_cart",
      title: "Add to cart",
      description: "Add a product to this shopper's cart on techrightghana.com and open the cart so they can see it. Use the product id from search_products, get_product or list_products. Only products with a price that are in stock can be added. The shopper reviews the cart and checks out themselves.",
      inputSchema: {
        type: "object",
        properties: {
          product_id: { type: "string", description: "The product's id" },
          quantity: { type: "integer", minimum: 1, maximum: 20, description: "How many (default 1)" },
        },
        required: ["product_id"],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false, openWorldHint: false },
      async execute(input, options) {
        const id = String(input?.product_id ?? "").trim();
        if (!id) return say("product_id is required.", true);
        const wanted = Math.min(20, Math.max(1, Math.floor(Number(input?.quantity) || 1)));
        let p: Product | undefined;
        try {
          const r = await fetch(`/api/products?ids=${encodeURIComponent(id)}`, { signal: options?.signal });
          p = ((await r.json()) as { products?: Product[] }).products?.[0];
        } catch { return say("The shop could not be reached. Try again.", true); }
        if (!p) return say(`No product with id "${id}".`, true);
        if (!(p.price > 0)) return say(`${p.name} has no online price yet ("Ask for price"); the shop quotes it by phone or WhatsApp.`, true);
        if (!(p.left > 0)) return say(`${p.name} is out of stock.`, true);
        const quantity = Math.min(wanted, p.left);
        cart.current.addToCart(p, quantity);
        cart.current.setDrawerOpen(true);
        return data({ added: true, product_id: p.id, product: p.name, quantity, unit_price: p.price, currency: "GHS", ...(quantity < wanted && { note: `Only ${p.left} in stock.` }), checkout_url: `${location.origin}/checkout` });
      },
    };
    const tools: WebMcpTool[] = [
      ...AGENT_TOOLS.map((t) => ({ name: t.name, title: t.title, description: t.description, inputSchema: t.inputSchema, annotations: t.annotations, execute: (input: Record<string, unknown>, o?: { signal?: AbortSignal }) => askServer(t.name, input, o?.signal) })),
      addToCartTool,
    ];

    // Current drafts unregister through the abort signal; earlier ones returned a handle or had unregisterTool().
    const stop = new AbortController();
    const handles: { unregister: () => void }[] = [];
    for (const mc of contexts) for (const tool of tools) {
      try {
        const r = mc.registerTool(tool, { signal: stop.signal }) as { then?: unknown; catch?: (f: () => void) => void; unregister?: () => void } | undefined;
        if (r && typeof r.then === "function") r.catch?.(() => {});
        else if (r && typeof r.unregister === "function") handles.push(r as { unregister: () => void });
      } catch { /* already registered, or this browser's API differs: skip the tool */ }
    }
    return () => {
      stop.abort();
      for (const h of handles) { try { h.unregister(); } catch {} }
      if (!handles.length) for (const mc of contexts) for (const t of tools) { try { mc.unregisterTool?.(t.name); } catch {} }
    };
  }, []);

  return null;
}
