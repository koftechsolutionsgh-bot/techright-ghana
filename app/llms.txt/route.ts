import { shopGuideMarkdown } from "@/lib/agentMarkdown";

// Built from the live catalogue on each request, so new categories and product counts show up without a redeploy.
export const dynamic = "force-dynamic";

/** /llms.txt (llmstxt.org): a short Markdown guide to the shop for AI agents and language models. */
export async function GET() {
  return new Response(await shopGuideMarkdown(), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
