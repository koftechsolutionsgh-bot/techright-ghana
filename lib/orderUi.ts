import type { OrderStatus } from "./db";

export const STATUS_KEY: Record<OrderStatus, string> = {
  placed: "ordPlaced", confirmed: "ordConfirmed", packed: "ordPacked",
  out_for_delivery: "ordShipped", delivered: "ordDelivered", cancelled: "ordCancelled",
};

export const STATUS_TONE: Record<OrderStatus, string> = {
  placed: "bg-gray-100 text-gray-700", confirmed: "bg-blue-50 text-blue-700", packed: "bg-brand-light text-brand-dark",
  out_for_delivery: "bg-brand text-ink", delivered: "bg-green-100 text-green-700", cancelled: "bg-red-50 text-sale",
};

export const fmtDate = (iso: string, withTime = false) =>
  new Date(iso).toLocaleString("en-GB", withTime ? { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short", year: "numeric" });
