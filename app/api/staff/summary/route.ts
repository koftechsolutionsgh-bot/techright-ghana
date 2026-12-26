import { staffRoute } from "@/lib/admin/appSession";
import { can } from "@/lib/admin/perms";
import { VIEWS } from "@/lib/admin/orderViews";
import { orderRow } from "@/lib/admin/appViews";
import { getCatalogue, listOrders } from "@/lib/db";
import { waitingThreadCount } from "@/lib/inbox";
import { LOW_STOCK_DEFAULT } from "@/lib/types";

/** The app's Today screen. Parts the person's role doesn't cover are left out. Days are UTC, which is Ghana time. */
export const GET = staffRoute(null, async ({ staff }) => {
  const [orders, waiting, stock] = await Promise.all([
    can(staff, "orders.view") ? listOrders() : null,
    can(staff, "messages.reply") ? waitingThreadCount() : null,
    can(staff, "inventory.view") ? getCatalogue() : null,
  ]);
  return {
    ...(orders ? { orders: {
      days: Array.from({ length: 7 }, (_, i) => {
        const date = new Date(Date.now() - (6 - i) * 864e5).toISOString().slice(0, 10);
        const paid = orders.filter((o) => o.paidAt?.startsWith(date));
        return { date, total: paid.reduce((s, o) => s + o.total, 0), orders: paid.length };
      }),
      counts: Object.fromEntries((["confirm", "paidNotDispatched", "unpaid2h", "podOut"] as const).map((k) => [k, orders.filter(VIEWS[k].test).length])),
      recent: orders.slice(0, 5).map(orderRow),
    } } : {}),
    ...(waiting !== null ? { waiting } : {}),
    ...(stock && stock.source !== "wc" ? { lowStock: stock.products.filter((p) => p.left <= (p.lowStockThreshold ?? LOW_STOCK_DEFAULT)).length } : {}),
  };
});
