import "server-only";
import { listCustomers, usesApp, usesWeb, type Customer } from "./customers";
import { optedOut } from "./offers";
import { notifyMany } from "./inbox";

/**
 * A message from the shop to a group of customers: app users, website users or everyone. It is sent as a "picks"
 * message without products, which the app already shows with the shop's own title and text (a new kind of message
 * would show as a plain "Update" in app versions already on people's phones). App users with notifications on also
 * get it as a push that opens their inbox (lib/push.ts).
 */
export type Audience = "app" | "web" | "all";
export const AUDIENCES: Record<Audience, { label: string; test: (c: Customer) => boolean }> = {
  app: { label: "App users", test: usesApp },
  web: { label: "Website users", test: usesWeb },
  all: { label: "Everyone", test: () => true },
};
export const isAudience = (v: unknown): v is Audience => typeof v === "string" && Object.hasOwn(AUDIENCES, v);

export const TITLE_MAX = 80, BODY_MAX = 1000;

/** How many customers each group has, with and without those who turned off product offers. */
export async function audienceCounts(): Promise<Record<Audience, { all: number; offersOn: number }>> {
  const [customers, out] = await Promise.all([listCustomers(), optedOut()]);
  const count = (a: Audience) => {
    const group = customers.filter(AUDIENCES[a].test);
    return { all: group.length, offersOn: group.filter((c) => !out.has(c.id)).length };
  };
  return { app: count("app"), web: count("web"), all: count("all") };
}

export async function audienceIds(a: Audience, skipOptedOut: boolean): Promise<string[]> {
  const [customers, out] = await Promise.all([listCustomers(), skipOptedOut ? optedOut() : new Set<string>()]);
  return customers.filter((c) => AUDIENCES[a].test(c) && !out.has(c.id)).map((c) => c.id);
}

/** The message's words, checked: the same vars shape as a picks message, with no products. */
export function prepareGroupMessage(input: { title: string; body: string }): { vars: Record<string, string> } | { error: string } {
  const title = input.title.trim().replace(/\s+/g, " ").slice(0, TITLE_MAX);
  const body = input.body.trim().slice(0, BODY_MAX);
  if (!title) return { error: "Write a title." };
  if (body.length < 2) return { error: "Write the message." };
  return { vars: { title, body, ids: "", slugs: "", names: "" } };
}

export const sendGroupMessage = (userIds: string[], vars: Record<string, string>) => notifyMany(userIds, "picks", vars);
