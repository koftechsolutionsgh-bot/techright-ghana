// When an admin form (server action) redirects, Next fetches the next page from this server to save the browser a
// round trip, at http://localhost:<port>. On Hostinger that address doesn't reach this app: the fetch hangs for minutes
// while it holds one of the app's few request slots, so the whole shop stalls for everyone (and on a shared server the
// admin's cookies would go to whatever listens there). Port 0 makes it fail at once with nothing sent, and the browser
// then follows the redirect itself. Next sets this at startup before reading this file, so assign rather than ??=.
// Each admin save logs "failed to get redirect response"; that line is expected.
process.env.__NEXT_PRIVATE_ORIGIN = "http://127.0.0.1:0";

const isProd = process.env.NODE_ENV === "production";

/**
 * Sent with every page and API answer. The site can't be shown inside another site's frame (stops clickjacking),
 * browsers don't guess file types, links to other sites only learn the domain, camera/location are off, the microphone works only on our own pages (voice search), and the
 * live site is HTTPS-only. The policy below doesn't restrict scripts, so nothing on the site needs changing for it.
 */
const securityHeaders = [
  { key: "Content-Security-Policy", value: ["object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'", ...(isProd ? ["upgrade-insecure-requests"] : [])].join("; ") },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=(), usb=(), browsing-topics=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  // One year. Only in production: localhost and the Wi-Fi test address are plain http.
  ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
];

/**
 * Addresses from the shop's previous websites that Google still visits (Search Console, December 2026), each sent to the
 * page that replaced it. The first match wins, so specific addresses come before the catch-all for their group.
 */
const OLD_PAGES = [
  ["/product-category/laptops/:path*", "/department/laptops"],
  ["/product-category/desktops/all-in-one-pcs/hp-all-in-one-desktop", "/category/hp-aio"],
  ["/product-category/desktops/all-in-one-pcs/lenovo-all-in-one-desktop", "/category/lenovo-aio"],
  ["/product-category/desktops/:path*", "/department/desktops"],
  ["/product-category/apple-products", "/category/apple"],
  ["/product-category/printers-toners/hp-printers-copiers", "/category/hp-printers"],
  ["/product-category/printers-toners/:path*", "/department/printers"],
  ["/product-category/ups/apc", "/category/apc-ups"],
  ["/product-category/ups/:path*", "/department/power"],
  ["/product-category/accessories/:path*", "/department/accessories"],
  ["/product-category/software/kaspersky-antivirus", "/category/antivirus"],
  ["/product-category/software/:path*", "/department/software"],
  ["/product-category/:path*", "/category/all"],
  ["/product-tag/:tag(hp-laserjet.*)/:path*", "/category/hp-printers"],
  ["/product-tag/:tag(hp|hp-omnibook|elite|elitebook|accra-laptop-hp)/:path*", "/category/hp-laptops"],
  ["/product-tag/:tag(gaming.*|rtx.*)/:path*", "/category/gaming"],
  ["/product-tag/standard-kit/:path*", "/category/starlink"],
  ["/product-tag/wide-coverage/:path*", "/department/networking"],
  ["/product-tag/:tag(laptop|intel|ultra-7|win11|windows-11|16gb-memory|15-6-inches)/:path*", "/category/laptops"],
  ["/product-tag/:path*", "/category/all"],
  ["/product-brands/lte-router", "/department/networking"],
  ["/product-brands/:path*", "/category/all"],
  ["/brand/:path*", "/category/all"],
  ["/shop/:path*", "/category/all"],
  ["/products", "/category/all"], // exact address only: /products/<file> are the product photos
  ["/location/:path*", "/contact"],
  ["/faq", "/contact"],
  ["/order-tracking", "/track"],
  ["/my-account/:path*", "/account"],
  ["/my-account-2", "/account"],
  ["/sitemap_index.xml", "/sitemap.xml"],
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Don't tell visitors (or attackers) which framework runs the site.
  poweredByHeader: false,
  // pdfkit loads its font files from disk at runtime, so it must not be bundled.
  serverExternalPackages: ["pdfkit"],
  // Lets a phone or tablet on the same Wi-Fi open the dev server at http://<this computer's IP>:3000 (dev only; has no effect in production).
  allowedDevOrigins: ["10.*.*.*", "192.168.*.*", "172.*.*.*", "*.local"],
  // Product photos, hero cut-outs and brand logos rarely change: let browsers and the host's cache keep them instead of asking again on every view.
  async redirects() {
    return OLD_PAGES.map(([source, destination]) => ({ source, destination, permanent: true }));
  },
  async headers() {
    const cache = [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }];
    // API answers are never kept by the host's CDN (it otherwise adds "public, max-age=259200", 3 days, to any response
    // without its own Cache-Control): accounts, orders, inbox and admin data must never be served from a shared cache.
    const noStore = [{ key: "Cache-Control", value: "no-store" }];
    // The public catalogue (products, categories, search) may be shared for one minute, so a price, stock or Spin & Win
    // change reaches the app within a minute while the CDN still absorbs bursts. Later rules override earlier ones.
    const catalogue = [{ key: "Cache-Control", value: "public, max-age=60, s-maxage=60, stale-while-revalidate=60" }];
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/products/:path*", headers: cache },
      { source: "/brands/:path*", headers: cache },
      { source: "/api/:path((?!uploads/).*)", headers: noStore },
      { source: "/api/products", headers: catalogue },
      { source: "/api/products/:slug", headers: catalogue },
      { source: "/api/categories", headers: catalogue },
      { source: "/api/search", headers: catalogue },
    ];
  },
  experimental: {
    // The shared host reports many CPU cores but little memory; 55 build workers got killed (SIGABRT) while generating pages, so cap them.
    cpus: 4,
    // Added by `next upgrade --agent=security` (marks this app as upgraded for security reasons).
    agentUpgrade: "security",
    // The admin uploads product pictures (up to 3 files of 3MB per submit); the default action limit is 1MB.
    serverActions: { bodySizeLimit: "10mb" },
  },
};
export default nextConfig;
