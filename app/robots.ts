import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/siteUrl";

/**
 * Search engines may crawl the shop; staff pages, accounts, checkout and personal order pages stay out of results.
 * Content-Signal (contentsignals.org) says how the content may be used: search results and AI answers that point
 * shoppers here are welcome, training AI models is not.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api/", "/account", "/checkout", "/order/", "/track", "/wishlist", "/signin", "/signup", "/search"],
      other: { "Content-Signal": "search=yes, ai-input=yes, ai-train=no" },
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
