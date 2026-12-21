import { homeMarkdown } from "@/lib/agentMarkdown";
import { abs } from "@/lib/seo";

// Today's deals change every day and prices can change any time, so build it on each request.
export const dynamic = "force-dynamic";

/**
 * The home page as Markdown, for AI agents. Served at /index.md, and at / when the request's Accept header prefers
 * text/markdown over text/html (proxy.ts rewrites it here).
 */
export async function GET() {
  return new Response(await homeMarkdown(), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      // / answers HTML or Markdown depending on Accept, so caches must keep them apart; never let the CDN keep it.
      Vary: "Accept",
      "Cache-Control": "no-store",
      Link: `<${abs("/")}>; rel="canonical"`,
    },
  });
}
