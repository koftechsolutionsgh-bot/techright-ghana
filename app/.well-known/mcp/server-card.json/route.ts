import { AGENT_TOOLS, MCP_INSTRUCTIONS, MCP_PROTOCOL_VERSIONS, MCP_SERVER_INFO } from "@/lib/agent/toolDefs";
import { SHOP_SUMMARY, abs } from "@/lib/seo";

/**
 * MCP Server Card (SEP-1649): tells agents that the shop runs an MCP server, where it is and what it can do, without
 * having to connect first. The tools are listed in full because they never change at run time.
 */
export function GET() {
  const card = {
    $schema: "https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json",
    version: "1.0",
    protocolVersion: MCP_PROTOCOL_VERSIONS[0],
    serverInfo: MCP_SERVER_INFO,
    description: `Read-only MCP server for TechRight Ghana. ${SHOP_SUMMARY}`,
    iconUrl: abs("/icon.png"),
    documentationUrl: abs("/llms.txt"),
    transport: { type: "streamable-http", endpoint: abs("/api/mcp") },
    capabilities: { tools: { listChanged: false } },
    authentication: { required: false, schemes: [] },
    instructions: MCP_INSTRUCTIONS,
    tools: AGENT_TOOLS.map(({ name, title, description, inputSchema, annotations }) => ({ name, title, description, inputSchema, annotations: { title, ...annotations } })),
  };
  return Response.json(card, { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=3600" } });
}
