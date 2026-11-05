/** The shop's public address for links that leave the site (robots.txt, sitemap). NEXT_PUBLIC_APP_URL wins when set. */
export const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://techrightghana.com").replace(/\/+$/, "");
