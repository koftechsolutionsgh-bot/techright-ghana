import "server-only";
import { createHmac } from "crypto";

export type Provider = "google" | "facebook";
export const isProvider = (v: string): v is Provider => v === "google" || v === "facebook";

/** Meta's Graph API version (v26.0 came out in July 2026; each version lasts about two years). When Meta retires it,
 *  bump it here: https://developers.facebook.com/docs/graph-api/changelog */
const FB = "v26.0";

const CONFIG = {
  google: {
    id: () => process.env.GOOGLE_CLIENT_ID, secret: () => process.env.GOOGLE_CLIENT_SECRET,
    authUrl: "https://accounts.google.com/o/oauth2/v2/auth", scope: "openid email profile",
  },
  facebook: {
    id: () => process.env.FACEBOOK_APP_ID, secret: () => process.env.FACEBOOK_APP_SECRET,
    authUrl: `https://www.facebook.com/${FB}/dialog/oauth`, scope: "email,public_profile",
  },
} as const;

export const isConfigured = (p: Provider) => Boolean(CONFIG[p].id()?.trim() && CONFIG[p].secret()?.trim());

export function authorizeUrl(p: Provider, redirectUri: string, state: string) {
  const u = new URL(CONFIG[p].authUrl);
  u.searchParams.set("client_id", CONFIG[p].id()!);
  u.searchParams.set("redirect_uri", redirectUri);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", CONFIG[p].scope);
  u.searchParams.set("state", state);
  return u.toString();
}

/** Exchanges the authorization code for the user's verified email and name. Returns null on any failure. */
export async function fetchProfile(p: Provider, code: string, redirectUri: string): Promise<{ email: string; name: string; picture?: string } | { error: "no_email" } | null> {
  const clientId = CONFIG[p].id()!.trim(), clientSecret = CONFIG[p].secret()!.trim();
  try {
    if (p === "google") {
      const tok = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, grant_type: "authorization_code" }),
      }).then((r) => r.json());
      if (!tok.access_token) return null;
      const info = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${tok.access_token}` } }).then((r) => r.json());
      if (!info.email || info.email_verified !== true) return { error: "no_email" };
      // The Google profile photo; lib/auth.ts keeps it only when it is a Google-hosted https image.
      return { email: info.email, name: info.name ?? "", ...(typeof info.picture === "string" ? { picture: info.picture } : {}) };
    }
    const tokUrl = new URL(`https://graph.facebook.com/${FB}/oauth/access_token`);
    for (const [k, v] of Object.entries({ client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, code })) tokUrl.searchParams.set(k, v);
    const tok = await fetch(tokUrl).then((r) => r.json());
    if (!tok.access_token) return null;
    // appsecret_proof proves the call comes from our server, so it still works if "Require app secret" is turned on.
    const proof = createHmac("sha256", clientSecret).update(tok.access_token).digest("hex");
    const info = await fetch(`https://graph.facebook.com/${FB}/me?fields=id,name,email&access_token=${encodeURIComponent(tok.access_token)}&appsecret_proof=${proof}`).then((r) => r.json());
    if (!info.email) return { error: "no_email" };
    return { email: info.email, name: info.name ?? "" };
  } catch {
    return null;
  }
}
