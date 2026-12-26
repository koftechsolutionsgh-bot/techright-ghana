import { staffRoute } from "@/lib/admin/appSession";
import { VIEWS, isView, type ViewKey } from "@/lib/admin/orderViews";
import { orderRow, pageOf } from "@/lib/admin/appViews";
import { listOrders } from "@/lib/db";

/** ?view= one of the saved filters, ?q= order ID, tracking number, name or phone, ?page= */
export const GET = staffRoute("orders.view", async ({ query }) => {
  const v = query.get("view"), view: ViewKey = isView(v) ? v : "all", q = (query.get("q") ?? "").trim().toLowerCase();
  const all = await listOrders();
  const page = pageOf(all.filter(VIEWS[view].test).filter((o) => !q || `${o.id} ${o.trackingNumber} ${o.customer.name} ${o.customer.phone}`.toLowerCase().includes(q)), query.get("page"));
  return { ...page, rows: page.rows.map(orderRow), views: (Object.keys(VIEWS) as ViewKey[]).map((k) => ({ key: k, label: VIEWS[k].label, count: all.filter(VIEWS[k].test).length })) };
});
