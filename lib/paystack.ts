import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { getOrder, updateOrder, type Order } from "./db";
import { audit } from "./admin/audit";
import type { CheckoutMethod } from "./payments";

/**
 * Paystack (https://paystack.com): customers pay with Mobile Money (MTN, Telecel, AT) or a card on Paystack's own secure
 * page, so card numbers and PINs never touch this server.
 *
 * Flow: the order is created first (stock held, payment "pending"), startPaystackPayment() asks Paystack for a payment
 * page and the customer is sent there. Paystack sends them back to /api/paystack/callback and also notifies
 * /api/paystack/webhook. Both only pass the reference to confirmPaystackPayment(), which asks Paystack's API for the
 * truth and marks the order paid only when the status is "success" and the amount (in pesewas) and currency match.
 *
 * Settings (server environment):
 *   PAYSTACK_SECRET_KEY      sk_test_... or sk_live_... from the Paystack dashboard. Without it Paystack is switched off.
 *   PAYSTACK_WEBHOOK_SECRET  optional whsec_... secret, only for webhook endpoints that sign with "paystack-signature".
 * API facts follow Paystack's OpenAPI spec and official doc samples (github.com/PaystackOSS).
 */

const API = process.env.NODE_ENV !== "production" && process.env.PAYSTACK_API_BASE?.trim()
  ? process.env.PAYSTACK_API_BASE.trim().replace(/\/+$/, "") // a stand-in Paystack for local tests only
  : "https://api.paystack.co";

const secretKey = () => process.env.PAYSTACK_SECRET_KEY?.trim() ?? "";
export const paystackEnabled = () => /^sk_(test|live)_\w+$/.test(secretKey());
/** Test keys: Paystack's test page, no real money moves. */
export const paystackTestMode = () => secretKey().startsWith("sk_test_");

/** The payment choices at checkout, in the order shown. */
export const checkoutMethods = (): CheckoutMethod[] => (paystackEnabled() ? ["paystack", "pod"] : ["pod"]);

export class PaystackError extends Error {}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${secretKey()}`, "Content-Type": "application/json", ...init?.headers },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const body = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null;
  if (!res.ok || !body?.status || !body.data) throw new PaystackError(`Paystack ${path.split("/").slice(0, 3).join("/")}: ${res.status} ${body?.message ?? "no answer"}`);
  return body.data;
}

/** GHS amounts are sent to Paystack in pesewas (the smallest unit). */
const pesewas = (ghs: number) => Math.round(ghs * 100);

/**
 * Paystack references may only hold letters, digits, "-", "." and "=". Ours are "<order id>.<random>", so every payment
 * attempt gets a fresh reference (Paystack refuses a reused one) and the order can be found from any of them.
 */
export function orderIdFromReference(reference: string): string | null {
  const m = /^(TRG-[A-Z0-9]+)\.[a-z0-9]{6,16}$/.exec(reference.trim());
  return m ? m[1] : null;
}

/**
 * Opens a Paystack payment page for an unpaid Paystack order and returns its address. `origin` is the shop's public
 * address (appOrigin), used for the return and cancel links. The new reference is saved on the order.
 * `app`: the payment was started from the mobile app, so Paystack returns to /api/paystack/app-return, which hands the
 * customer back to the app instead of the website's order page.
 */
export async function startPaystackPayment(o: Order, email: string, origin: string, opts: { app?: boolean } = {}): Promise<string> {
  if (!paystackEnabled()) throw new PaystackError("Paystack is not set up");
  if (o.payment.method !== "paystack" || o.paymentStatus === "paid" || o.status === "cancelled") throw new PaystackError(`Order ${o.id} cannot be paid online`);
  const reference = `${o.id}.${randomBytes(4).toString("hex")}`;
  const data = await api<{ authorization_url: string; reference: string }>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email,
      amount: pesewas(o.total),
      currency: "GHS",
      reference,
      callback_url: opts.app ? `${origin}/api/paystack/app-return` : `${origin}/api/paystack/callback`,
      metadata: {
        order_id: o.id,
        tracking_number: o.trackingNumber,
        // Paystack sends a customer who cancels on its page back here.
        cancel_action: opts.app
          ? `${origin}/api/paystack/app-return?cancelled=${encodeURIComponent(o.id)}`
          : `${origin}/order/${encodeURIComponent(o.id)}?payment=cancelled`,
        custom_fields: [
          { display_name: "Order", variable_name: "order_id", value: o.id },
          { display_name: "Customer", variable_name: "customer", value: `${o.customer.name} · ${o.customer.phone}` },
        ],
      },
    }),
  });
  await updateOrder(o.id, { paymentInfo: { reference } });
  return data.authorization_url;
}

interface Verified {
  status: string; reference: string; amount: number; currency: string; channel?: string; domain?: string; paid_at?: string | null;
  authorization?: { last4?: string; bin?: string | null; brand?: string; bank?: string; channel?: string; card_type?: string };
}

/** "MTN Mobile Money · 055•••149", "Visa •••• 4081", "Bank transfer": how the customer paid, for the order and receipt. */
function describe(v: Verified): string {
  const a = v.authorization ?? {};
  const digits = (s?: string | null) => (s ?? "").replace(/[^0-9]/g, "");
  if (v.channel === "mobile_money") {
    const start = digits(a.bin), end = digits(a.last4);
    return [a.bank || "Mobile Money", start && end ? `${start}•••${end}` : ""].filter(Boolean).join(" · ");
  }
  if (v.channel === "card") {
    const brand = a.brand ? a.brand.charAt(0).toUpperCase() + a.brand.slice(1) : "Card";
    return a.last4 ? `${brand} •••• ${a.last4}` : brand;
  }
  const names: Record<string, string> = { bank_transfer: "Bank transfer", bank: "Bank", apple_pay: "Apple Pay", ussd: "USSD", qr: "QR code" };
  return names[v.channel ?? ""] ?? (v.channel ? v.channel.replace(/_/g, " ") : "Paystack");
}

export type ConfirmResult =
  | { state: "paid" | "already_paid"; orderId: string }
  | { state: "pending" | "failed" | "mismatch"; orderId: string; paystackStatus?: string }
  | { state: "not_ours" };

const FINAL_FAILURES = ["failed", "abandoned", "reversed"];

// One confirmation at a time per order in this process, so the return link and the webhook don't both record it.
const busy = new Map<string, Promise<unknown>>();

/**
 * Asks Paystack about one payment and records it on its order. Safe to call any number of times (callback, webhook,
 * staff "check", expiry job): an order is marked paid once, and only for a "success" whose amount and currency match.
 */
export async function confirmPaystackPayment(reference: string, by: "callback" | "webhook" | "customer" | "staff" | "expiry"): Promise<ConfirmResult> {
  const orderId = orderIdFromReference(reference);
  if (!orderId) return { state: "not_ours" };
  const before = busy.get(orderId) ?? Promise.resolve();
  const run = before.catch(() => {}).then(() => confirmOnce(reference, orderId, by));
  busy.set(orderId, run);
  try { return await run; } finally { if (busy.get(orderId) === run) busy.delete(orderId); }
}

async function confirmOnce(reference: string, orderId: string, by: string): Promise<ConfirmResult> {
  const o = await getOrder(orderId);
  if (!o || o.payment.method !== "paystack") return { state: "not_ours" };
  const v = await api<Verified>(`/transaction/verify/${encodeURIComponent(reference)}`);
  if (v.status !== "success") {
    // Only Paystack's final non-success states count as failed; anything else (ongoing, pending, a Mobile Money approval
    // still waiting on the customer's phone, or a status we don't know) is treated as not decided yet.
    return { state: FINAL_FAILURES.includes(v.status) ? "failed" : "pending", orderId, paystackStatus: v.status };
  }
  const who = { actorId: null, actorName: "Paystack", targetType: "order", targetId: o.id };
  if (v.amount !== pesewas(o.total) || v.currency !== "GHS") {
    console.error(`Paystack ${reference}: paid ${v.amount} ${v.currency} but order ${o.id} is ${pesewas(o.total)} GHS; not marked paid`);
    await audit({ ...who, action: "order.payment_mismatch", reason: `Paystack payment ${reference} was ${v.currency} ${(v.amount / 100).toFixed(2)}, order total is GHS ${o.total.toFixed(2)}. Not marked paid: check it in the Paystack dashboard.` });
    return { state: "mismatch", orderId, paystackStatus: v.status };
  }
  if (o.paymentStatus === "paid") {
    if (o.paymentRef && o.paymentRef !== reference) {
      await audit({ ...who, action: "order.payment_duplicate", reason: `A second successful Paystack payment (${reference}) arrived for order ${o.id}, already paid with ${o.paymentRef}. Refund one of them in the Paystack dashboard.` });
    }
    return { state: "already_paid", orderId };
  }
  const test = v.domain === "test";
  await updateOrder(o.id, { paymentStatus: "paid", paymentRef: reference, by: "Paystack", paymentInfo: { reference, channel: v.channel, detail: describe(v) }, testPayment: test });
  await audit({ ...who, action: "order.paid_online", reason: `Paystack ${test ? "TEST " : ""}payment ${reference} (${describe(v)}), confirmed by ${by}`, after: { paymentStatus: "paid", amount: o.total } });
  if (o.status === "cancelled") {
    await audit({ ...who, action: "order.paid_after_cancel", reason: `Paystack payment ${reference} arrived after order ${o.id} was cancelled. Refund it in the Paystack dashboard, or reopen the order with the customer.` });
  }
  return { state: "paid", orderId };
}

/**
 * For the 24-hour expiry: should this unpaid order really be cancelled? Paystack orders are checked with Paystack first,
 * so a payment approved late (or a missed webhook) keeps the order. If Paystack can't be asked, the order waits.
 */
export async function stillUnpaid(o: Order): Promise<boolean> {
  if (o.payment.method !== "paystack") return true;
  const reference = o.payment.reference;
  if (!reference || !paystackEnabled()) return true;
  try {
    const r = await confirmPaystackPayment(reference, "expiry");
    return r.state === "failed";
  } catch (e) {
    console.error(`Paystack check before expiring ${o.id} failed:`, e);
    return false;
  }
}

const sameHex = (expected: Buffer, hex: string) => /^[0-9a-f]{128}$/i.test(hex) && timingSafeEqual(expected, Buffer.from(hex, "hex"));

/**
 * Checks that a webhook really comes from Paystack. Two signing schemes exist:
 *  - "x-paystack-signature": HMAC-SHA512 of the raw body, keyed with the secret key (dashboard webhook URL);
 *  - "paystack-signature: t=<unix time>,v1=<key id>:<hex>": HMAC-SHA512 of "<t>.<raw body>" keyed with a whsec_ secret
 *    (webhook endpoints), refused when older than 5 minutes.
 * Either is enough. The payment itself is still checked with Paystack's API before an order is marked paid.
 */
export function paystackSignatureValid(raw: Buffer, headers: Headers, now = Math.floor(Date.now() / 1000)): boolean {
  const legacy = headers.get("x-paystack-signature")?.trim();
  if (legacy && paystackEnabled() && sameHex(createHmac("sha512", secretKey()).update(raw).digest(), legacy)) return true;

  const header = headers.get("paystack-signature"), whsec = process.env.PAYSTACK_WEBHOOK_SECRET?.trim();
  if (!header || !whsec) return false;
  let t: number | null = null;
  const sigs: string[] = [];
  for (const part of header.split(",")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    const key = part.slice(0, i).trim(), value = part.slice(i + 1).trim();
    if (key === "t") { if (t !== null || !/^\d+$/.test(value)) return false; t = Number(value); }
    else if (key === "v1") { const j = value.indexOf(":"); if (j >= 0) sigs.push(value.slice(j + 1)); }
  }
  if (t === null || !sigs.length || Math.abs(now - t) > 300) return false;
  const expected = createHmac("sha512", whsec).update(`${t}.`).update(raw).digest();
  return sigs.some((hex) => sameHex(expected, hex));
}

/**
 * What a customer coming back from Paystack's page should see: the reference from the return link is checked with
 * Paystack's API (the link itself is never trusted). Null when the reference isn't one of ours.
 */
export async function returnOutcome(reference: string, ctx: string): Promise<{ orderId: string; outcome: "paid" | "failed" | "pending" } | null> {
  const orderId = orderIdFromReference(reference);
  if (!orderId) return null;
  let outcome: "paid" | "failed" | "pending" = "pending";
  try {
    const r = await confirmPaystackPayment(reference, "callback");
    outcome = r.state === "paid" || r.state === "already_paid" ? "paid" : r.state === "failed" || r.state === "mismatch" ? "failed" : "pending";
  } catch (e) {
    // Paystack couldn't be asked just now: the webhook (or the order page's "Pay now" check) will settle it.
    console.error(`Paystack ${ctx} check for ${reference} failed:`, e);
  }
  return { orderId, outcome };
}
