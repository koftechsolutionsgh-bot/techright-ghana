export type SystemCode =
  | "welcome" | "order_placed" | "order_confirmed" | "order_packed"
  | "order_out_for_delivery" | "order_delivered" | "order_cancelled" | "payment_confirmed" | "spin_unlocked" | "picks";

export interface Message {
  id: string;
  userId: string;
  type: "system" | "support";
  dir: "in" | "out"; // "in" = to the customer, "out" = from the customer
  code?: SystemCode;
  vars?: Record<string, string>;
  text?: string;
  orderId?: string;
  /** Who wrote a support message: the customer, the AI assistant or a staff member. Older messages without it: "out" = customer, "in" = staff. */
  by?: "customer" | "ai" | "staff";
  /** Set on an AI reply that handed the conversation to the team; stays open until a staff member replies. */
  needsHuman?: boolean;
  createdAt: string;
  read: boolean;
}

/** The products in a "picks" message (product recommendations sent from the admin), in the order they were picked. */
export function picksOf(m: Message): { id: string; slug: string; name: string }[] {
  if (m.code !== "picks" || !m.vars) return [];
  const ids = (m.vars.ids ?? "").split(","), slugs = (m.vars.slugs ?? "").split(","), names = (m.vars.names ?? "").split("\n");
  return ids.map((id, i) => ({ id, slug: slugs[i] ?? "", name: names[i] ?? "" })).filter((p) => p.id && p.slug);
}

/** Translated title/body for a system message. */
export function systemText(m: Message, t: (k: string, v?: Record<string, string | number>) => string) {
  return { title: t(`msg.${m.code}.t`, m.vars), body: t(`msg.${m.code}.b`, m.vars) };
}

export const MSG_ICON: Record<string, string> = {
  welcome: "🎉", order_placed: "🛍️", order_confirmed: "✅", order_packed: "📦",
  order_out_for_delivery: "🚚", order_delivered: "🏠", order_cancelled: "❌", payment_confirmed: "💳", spin_unlocked: "🎡", picks: "✨",
};
