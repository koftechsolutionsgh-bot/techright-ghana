import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/siteUrl";

/** Search engines may crawl the shop; staff pages, accounts, checkout and personal order pages stay out of results. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api/", "/account", "/checkout", "/order/", "/track", "/wishlist", "/signin", "/signup", "/search"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
