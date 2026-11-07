import { AGENT_TOOLS, MCP_INSTRUCTIONS, MCP_PROTOCOL_VERSIONS, MCP_SERVER_INFO } from "@/lib/agent/toolDefs";
import { ToolInputError, hasAgentTool, runAgentTool } from "@/lib/agent/tools";

/**
 * The shop's MCP server (Model Context Protocol, "Streamable HTTP" transport), so AI agents can search the catalogue,
 * read prices and stock, browse departments, get store details and track an order. Stateless: every request is a
 * JSON-RPC message answered with plain JSON (no sessions, no event stream). Every tool only reads public shop data, so
 * no sign-in is needed and any website may call it (CORS open). Published in /.well-known/mcp/server-card.json.
 */
export const dynamic = "force-dynamic";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID",
  "Access-Control-Max-Age": "86400",
};
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { ...CORS, "Cache-Control": "no-store" } });

type Id = string | number | null;
const ok = (id: Id, result: unknown) => ({ jsonrpc: "2.0", id, result });
const fail = (id: Id, code: number, message: string) => ({ jsonrpc: "2.0", id, error: { code, message } });

const TOOLS = AGENT_TOOLS.map(({ name, title, description, inputSchema, annotations }) => ({ name, title, description, inputSchema, annotations: { title, ...annotations } }));

/** Answers one JSON-RPC message; null for notifications and client responses, which get no reply. */
async function handle(m: unknown): Promise<object | null> {
  if (!m || typeof m !== "object" || Array.isArray(m)) return fail(null, -32600, "Invalid request");
  const msg = m as { jsonrpc?: unknown; id?: unknown; method?: unknown; params?: unknown };
  const hasId = "id" in msg && (typeof msg.id === "string" || typeof msg.id === "number");
  if (typeof msg.method !== "string") return hasId ? fail(msg.id as Id, -32600, "Invalid request") : null;
  if (!hasId) return null; // notifications (notifications/initialized, notifications/cancelled...) need no answer
  const id = msg.id as Id;
  if (msg.jsonrpc !== "2.0") return fail(id, -32600, "Invalid request: jsonrpc must be \"2.0\"");
  const params = (msg.params && typeof msg.params === "object" ? msg.params : {}) as Record<string, unknown>;

  switch (msg.method) {
    case "initialize": {
      const asked = typeof params.protocolVersion === "string" ? params.protocolVersion : "";
      return ok(id, {
        protocolVersion: MCP_PROTOCOL_VERSIONS.includes(asked) ? asked : MCP_PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: MCP_SERVER_INFO,
        instructions: MCP_INSTRUCTIONS,
      });
    }
    case "ping":
      return ok(id, {});
    case "tools/list":
      return ok(id, { tools: TOOLS });
    case "tools/call": {
      const name = typeof params.name === "string" ? params.name : "";
      if (!hasAgentTool(name)) return fail(id, -32602, `Unknown tool: ${name || "(none)"}`);
      const args = (params.arguments && typeof params.arguments === "object" ? params.arguments : {}) as Record<string, unknown>;
      try {
        const data = await runAgentTool(name, args);
        return ok(id, { content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data, isError: false });
      } catch (e) {
        if (e instanceof ToolInputError) return ok(id, { content: [{ type: "text", text: e.message }], isError: true });
        console.error(`MCP tool ${name} failed:`, e);
        return ok(id, { content: [{ type: "text", text: "The shop could not answer just now. Try again in a moment." }], isError: true });
      }
    }
    default:
      return fail(id, -32601, `Method not found: ${msg.method}`);
  }
}

export async function POST(req: Request) {
  const version = req.headers.get("mcp-protocol-version");
  if (version && !MCP_PROTOCOL_VERSIONS.includes(version)) return json(fail(null, -32600, `Unsupported MCP-Protocol-Version: ${version}. Supported: ${MCP_PROTOCOL_VERSIONS.join(", ")}`), 400);
  let body: unknown;
  try { body = await req.json(); } catch { return json(fail(null, -32700, "Parse error: the body must be JSON"), 400); }
  if (Array.isArray(body)) {
    if (!body.length) return json(fail(null, -32600, "Invalid request: empty batch"), 400);
    const out = (await Promise.all(body.slice(0, 20).map(handle))).filter(Boolean);
    return out.length ? json(out) : new Response(null, { status: 202, headers: CORS });
  }
  const out = await handle(body);
  return out ? json(out) : new Response(null, { status: 202, headers: CORS });
}

// No server-to-client event stream: the transport allows answering GET with 405.
export function GET() {
  return new Response(JSON.stringify(fail(null, -32000, "This MCP server answers POST requests only (Streamable HTTP, JSON responses).")), { status: 405, headers: { ...CORS, Allow: "POST, OPTIONS", "Content-Type": "application/json" } });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
