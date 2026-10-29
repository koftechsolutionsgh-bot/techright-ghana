import type { Order } from "../db";

/** Saved filters for daily work, shared by the dashboard widgets and the orders list. */
const HOUR = 3600_000;
const live = (o: Order) => o.status !== "cancelled";
const UNDISPATCHED = ["placed", "confirmed", "packed"];

export const VIEWS = {
  all: { label: "All orders", test: () => true },
  confirm: { label: "Needs confirming", test: (o: Order) => o.status === "placed" },
  paidNotDispatched: { label: "Paid, not dispatched", test: (o: Order) => o.paymentStatus === "paid" && UNDISPATCHED.includes(o.status) },
  podOut: { label: "Pay on delivery, out for delivery", test: (o: Order) => o.payment.method === "pod" && o.status === "out_for_delivery" },
  unpaid2h: { label: "Unpaid after 2 hours", test: (o: Order) => live(o) && o.paymentStatus === "pending" && o.payment.method !== "pod" && Date.now() - new Date(o.createdAt).getTime() > 2 * HOUR },
} as const;
export type ViewKey = keyof typeof VIEWS;
export const isView = (v: unknown): v is ViewKey => typeof v === "string" && v in VIEWS;
