// When an admin form (server action) redirects, Next fetches the next page from this server to save the browser a
// round trip, at http://localhost:<port>. On Hostinger that address doesn't reach this app: the fetch hangs for minutes
// while it holds one of the app's few request slots, so the whole shop stalls for everyone (and on a shared server the
// admin's cookies would go to whatever listens there). Port 0 makes it fail at once with nothing sent, and the browser
// then follows the redirect itself. Next sets this at startup before reading this file, so assign rather than ??=.
// Each admin save logs "failed to get redirect response"; that line is expected.
process.env.__NEXT_PRIVATE_ORIGIN = "http://127.0.0.1:0";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // pdfkit loads its font files from disk at runtime, so it must not be bundled.
  serverExternalPackages: ["pdfkit"],
  // Lets a phone or tablet on the same Wi-Fi open the dev server at http://<this computer's IP>:3000 (dev only; has no effect in production).
  allowedDevOrigins: ["10.*.*.*", "192.168.*.*", "172.*.*.*", "*.local"],
  // Product photos, hero cut-outs and brand logos rarely change: let browsers and the host's cache keep them instead of asking again on every view.
  async headers() {
    const cache = [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }];
    return [{ source: "/products/:path*", headers: cache }, { source: "/brands/:path*", headers: cache }];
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
