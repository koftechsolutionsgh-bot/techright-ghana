import "server-only";

/**
 * Links back into the TechRight mobile app. The app opens Google sign-in and Paystack in a browser tab; when they are
 * done, the tab lands on one of our pages, which sends it to a techright:// link. The app listens for that scheme
 * (flutter_web_auth_2), closes the tab and carries on.
 */
export const APP_SCHEME = "techright";

export function appLink(host: "auth" | "payment", params: Record<string, string>) {
  return `${APP_SCHEME}://${host}?${new URLSearchParams(params)}`;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * A small page that opens `link` at once. Browsers may block an automatic jump into an app when no tap started it
 * (Paystack's page returns on a timer), so the page also shows a button that does the same on tap.
 */
export function appReturnPage(link: string, heading: string, text: string) {
  const l = esc(link);
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>${esc(heading)} · TechRight</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#121418;color:#F4F5F7;font:16px/1.5 system-ui,sans-serif;text-align:center}
main{padding:32px;max-width:360px}h1{font-size:20px;margin:0 0 8px}p{color:#A3A9B5;margin:0 0 24px}
a{display:inline-block;background:#FFC107;color:#17181C;font-weight:600;text-decoration:none;padding:14px 28px;border-radius:14px}</style>
</head><body><main><h1>${esc(heading)}</h1><p>${esc(text)}</p><a href="${l}">Back to the TechRight app</a></main>
<script>location.replace(${JSON.stringify(link)})</script></body></html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
