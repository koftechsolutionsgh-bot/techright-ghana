import "server-only";
import { listUsers, type CustomerRow } from "./auth";
import { readActivity, type Client } from "./activity";
import { appDevices, type AppDevice } from "./push";
import { listOrders } from "./db";

/** A customer account with where they use TechRight and what they have bought, for the admin's Customers pages. */
export interface Customer extends CustomerRow {
  /** Last time seen in the mobile app (a request from the app, or the app registering this phone for notifications). */
  lastApp?: string;
  /** Last time seen signed in on the website. */
  lastWeb?: string;
  lastActive?: string;
  /** How the account was created; unknown for accounts made before this was recorded. */
  joinedVia?: Client;
  /** Phones signed in to the app with notifications on. */
  devices: AppDevice[];
  orders: number;
  /** Total of paid orders that weren't cancelled. */
  spent: number;
}

const latest = (...dates: (string | undefined)[]) => dates.filter((d): d is string => !!d).sort().pop();

export async function listCustomers(): Promise<Customer[]> {
  const [users, activity, devices, orders] = await Promise.all([listUsers(), readActivity(), appDevices(), listOrders(100_000)]);
  const counts = new Map<string, { n: number; spent: number }>();
  for (const o of orders) {
    const c = counts.get(o.userId) ?? { n: 0, spent: 0 };
    c.n++;
    if (o.paymentStatus === "paid" && o.status !== "cancelled") c.spent += o.total;
    counts.set(o.userId, c);
  }
  return users.map((u) => {
    const a = activity[u.id] ?? {}, d = devices.get(u.id) ?? [], c = counts.get(u.id);
    const lastApp = latest(a.app, ...d.map((x) => x.updatedAt));
    return { ...u, lastApp, lastWeb: a.web, lastActive: latest(lastApp, a.web), joinedVia: a.joinedVia, devices: d, orders: c?.n ?? 0, spent: c?.spent ?? 0 };
  });
}

export async function getCustomer(id: string): Promise<Customer | null> {
  return (await listCustomers()).find((c) => c.id === id) ?? null;
}

export const usesApp = (c: Customer) => !!c.lastApp || c.joinedVia === "app";
export const usesWeb = (c: Customer) => !!c.lastWeb || c.joinedVia === "web";

/** A search over name, email and phone, as typed by staff. */
export function matchesCustomer(q: string) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const digits = q.replace(/\D/g, "");
  return (c: Customer) => {
    if (!words.length) return true;
    const hay = `${c.name} ${c.email}`.toLowerCase();
    // Phone numbers are stored as +233…: "024 098 6467" and "240986467" both find +233240986467.
    return words.every((w) => hay.includes(w)) || (digits.length >= 4 && c.phone.replace(/\D/g, "").includes(digits.replace(/^0/, "")));
  };
}
