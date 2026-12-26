import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { createSign } from "crypto";

import { DATA_DIR, writeData } from "./dataDir";
import { sb, ok } from "./supabase";
import en from "./i18n/en";
import type { Message } from "./inboxTypes";

/**
 * Push notifications to the mobile app through Firebase Cloud Messaging (HTTP v1 API).
 *
 * The app registers its FCM token after sign-in (POST /api/app/push-token). Every new message to a customer
 * (order updates, replies from the team or the AI assistant) is then pushed to their phones, so they hear about it
 * even with the app closed.
 *
 * Needs FIREBASE_SERVICE_ACCOUNT: the Firebase service-account key (Project settings › Service accounts ›
 * Generate new private key), either the whole JSON on one line or base64 of it. Without it, nothing is sent.
 */

const FILE = path.join(DATA_DIR, "push_tokens.json");

interface TokenRow { token: string; userId: string; platform: string; updatedAt: string }

async function readFile(): Promise<TokenRow[]> {
  try { return JSON.parse(await fs.readFile(FILE, "utf8")); } catch { return []; }
}

/** Remembers this phone's token for the customer (a token moves to whoever signed in last on that phone). */
export async function savePushToken(userId: string, token: string, platform: string) {
  const row = { token, userId, platform, updatedAt: new Date().toISOString() };
  if (sb) {
    ok(await sb.from("push_tokens").upsert({ token, user_id: userId, platform, updated_at: row.updatedAt }).select("token"));
    return;
  }
  const all = (await readFile()).filter((r) => r.token !== token);
  all.push(row);
  await writeData(FILE, JSON.stringify(all, null, 2));
}

/** Forgets a token (the customer signed out, or Firebase says the app was uninstalled). */
export async function removePushToken(token: string, userId?: string) {
  if (sb) {
    let q = sb.from("push_tokens").delete().eq("token", token);
    if (userId) q = q.eq("user_id", userId);
    ok(await q.select("token"));
    return;
  }
  const all = await readFile();
  const kept = all.filter((r) => !(r.token === token && (!userId || r.userId === userId)));
  if (kept.length !== all.length) await writeData(FILE, JSON.stringify(kept, null, 2));
}

/** Forgets every phone of a customer or staff member. */
export async function removeAllPushTokens(userId: string) {
  if (sb) { ok(await sb.from("push_tokens").delete().eq("user_id", userId).select("token")); return; }
  const all = await readFile(), kept = all.filter((r) => r.userId !== userId);
  if (kept.length !== all.length) await writeData(FILE, JSON.stringify(kept, null, 2));
}

export interface AppDevice { platform: string; updatedAt: string }

/** For the admin's Customers page: the phones each customer is signed in on in the app (no tokens, just the platform). */
export async function appDevices(): Promise<Map<string, AppDevice[]>> {
  const rows: TokenRow[] = sb
    ? (ok(await sb.from("push_tokens").select("user_id,platform,updated_at")) ?? []).map((r: Record<string, string>) => ({ token: "", userId: r.user_id, platform: r.platform, updatedAt: r.updated_at }))
    : await readFile();
  const by = new Map<string, AppDevice[]>();
  for (const r of rows) by.set(r.userId, [...(by.get(r.userId) ?? []), { platform: r.platform, updatedAt: r.updatedAt }]);
  return by;
}

async function tokensFor(userId: string): Promise<string[]> {
  if (sb) return (ok(await sb.from("push_tokens").select("token").eq("user_id", userId)) ?? []).map((r) => r.token as string);
  return (await readFile()).filter((r) => r.userId === userId).map((r) => r.token);
}

// ---- Firebase service account and access token ----

interface ServiceAccount { project_id: string; client_email: string; private_key: string }

function serviceAccount(): ServiceAccount | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (!raw) return null;
  try {
    const json = raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
    const sa = JSON.parse(json) as ServiceAccount;
    return sa.project_id && sa.client_email && sa.private_key ? sa : null;
  } catch {
    console.error("push: FIREBASE_SERVICE_ACCOUNT is not valid JSON");
    return null;
  }
}

export const pushConfigured = () => serviceAccount() !== null;

let cached: { token: string; exp: number } | null = null;

/** A short-lived Google OAuth token for FCM, from a JWT signed with the service account's key. */
async function accessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.exp - 60 > now) return cached.token;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  })}`;
  const signature = createSign("RSA-SHA256").update(unsigned).sign(sa.private_key.replace(/\\n/g, "\n"), "base64url");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${signature}` }),
  });
  if (!res.ok) throw new Error(`push: Google token request failed (${res.status})`);
  const j = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: j.access_token, exp: now + j.expires_in };
  return j.access_token;
}

// ---- sending ----

export interface PushContent { title: string; body: string; payload: string; tag: string }

/** Staff phones (the TechRight Admin app) share the token table; the prefix keeps them apart from customers. */
export const staffKey = (staffId: string) => `staff:${staffId}`;

/** Sends to every phone the customer is signed in on. Never throws: a failed push must not break the order flow. */
export const sendPush = (userId: string, content: PushContent) => sendTo([userId], content, "techright_updates");
/** The same for staff phones, on the admin app's own notification channel. */
export const sendStaffPush = (staffIds: string[], content: PushContent) => sendTo(staffIds.map(staffKey), content, "staff_alerts");

async function sendTo(userIds: string[], content: PushContent, channel: string) {
  const sa = serviceAccount();
  if (!sa) return;
  try {
    const tokens = (await Promise.all(userIds.map(tokensFor))).flat();
    if (!tokens.length) return;
    const auth = await accessToken(sa);
    await Promise.all(tokens.map(async (token) => {
      const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
        method: "POST",
        headers: { Authorization: `Bearer ${auth}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          message: {
            token,
            notification: { title: content.title, body: content.body },
            data: { payload: content.payload, tag: content.tag },
            android: {
              priority: "high",
              notification: {
                // Same channel, icon, colour and sound as that app's own notifications (see its lib/notifications.dart).
                channel_id: channel,
                icon: "ic_stat_techright",
                color: "#FFC107",
                sound: "techright_chime",
                tag: content.tag,
                // Customers' names: hidden on a locked phone that hides private notifications.
                ...(channel === "staff_alerts" ? { visibility: "PRIVATE" } : {}),
              },
            },
          },
        }),
      });
      if (res.ok) return;
      const err = await res.text();
      // The app was uninstalled or the token expired: stop sending to it.
      if (res.status === 404 || err.includes("UNREGISTERED") || /not a valid FCM registration token/i.test(err)) {
        await removePushToken(token).catch(() => {});
      } else {
        console.error(`push: FCM send failed (${res.status}): ${err.slice(0, 300)}`);
      }
    }));
  } catch (e) {
    console.error("push:", e instanceof Error ? e.message : e);
  }
}

const fill = (s: string, vars: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? "");

/** What a new inbox message says on the phone's lock screen. */
export function pushForMessage(m: Message): PushContent | null {
  if (m.dir !== "in") return null;
  // The app shows its own welcome at sign-in.
  if (m.type === "system" && m.code === "welcome") return null;
  // Tapping a Spin & Win notice opens the wheel in the app; product picks open those products.
  // A picks message without products is a group message (lib/groupMessage.ts): it opens the inbox.
  const payload = m.code === "spin_unlocked" ? "spin" : m.code === "picks" && m.vars?.ids ? `picks:${m.vars.ids}` : m.orderId ? `order:${m.orderId}` : "messages";
  if (m.type === "system" && m.code) {
    const dict = en as Record<string, string>;
    const t = dict[`msg.${m.code}.t`], b = dict[`msg.${m.code}.b`];
    if (!t || !b) return null;
    const vars = m.vars ?? {};
    return { title: fill(t, vars), body: fill(b, vars), payload, tag: m.id };
  }
  if (!m.text) return null;
  return { title: "TechRight Support", body: m.text.length > 240 ? `${m.text.slice(0, 237)}…` : m.text, payload, tag: m.id };
}
