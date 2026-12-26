import "server-only";
import type { Order } from "../db";

/** The short form of an order used in the staff app's lists. */
export const orderRow = (o: Order) => ({
  id: o.id, createdAt: o.createdAt, name: o.customer.name, total: o.total, status: o.status, paid: o.paymentStatus === "paid", method: o.payment.method,
  items: o.lines.reduce((n, l) => n + l.qty, 0),
});

/** One page of a list, with how many there are in all. */
export function pageOf<T>(all: T[], page: string | null, size = 40) {
  const n = Math.max(1, Math.floor(Number(page)) || 1);
  return { total: all.length, more: all.length > n * size, rows: all.slice((n - 1) * size, n * size) };
}
