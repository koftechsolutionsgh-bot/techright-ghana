import "server-only";
import { getProductsByIds } from "./db";
import { listUserIds } from "./auth";
import { notifyMany } from "./inbox";
import { optedOut } from "./offers";

/** Product recommendations sent from the admin: up to this many products in one message. */
export const MAX_PICKS = 5;

export interface PicksInput { productIds: string[]; title: string; body: string }
export type PicksError = "no_products" | "too_many" | "missing_products" | "no_title";

/** The message's words and products, checked; or what is wrong. */
export async function preparePicks(input: PicksInput): Promise<{ vars: Record<string, string> } | { error: PicksError }> {
  const ids = [...new Set(input.productIds)].filter(Boolean);
  if (!ids.length) return { error: "no_products" };
  if (ids.length > MAX_PICKS) return { error: "too_many" };
  const found = await getProductsByIds(ids);
  // Keep the admin's order; drop nothing silently.
  const products = ids.map((id) => found.find((p) => p.id === id));
  if (products.some((p) => !p)) return { error: "missing_products" };
  const title = input.title.trim().slice(0, 80);
  if (!title) return { error: "no_title" };
  const list = products as NonNullable<(typeof products)[number]>[];
  const body = input.body.trim().slice(0, 300) || list.map((p) => p.name).join(" · ");
  return {
    vars: {
      title, body,
      ids: list.map((p) => p.id).join(","),
      slugs: list.map((p) => p.slug).join(","),
      names: list.map((p) => p.name.replace(/\n/g, " ")).join("\n"),
    },
  };
}

const sendTo = (userIds: string[], vars: Record<string, string>) => notifyMany(userIds, "picks", vars);

export const sendPicksTo = (userId: string, vars: Record<string, string>) => sendTo([userId], vars);

/** Everyone with an account except those who turned offers off. */
export async function picksAudience(): Promise<string[]> {
  const [ids, out] = await Promise.all([listUserIds(), optedOut()]);
  return ids.filter((id) => !out.has(id));
}

export async function sendPicksToAll(vars: Record<string, string>) {
  return sendTo(await picksAudience(), vars);
}
