import { staffRoute } from "@/lib/admin/appSession";
import { pageOf } from "@/lib/admin/appViews";
import { can } from "@/lib/admin/perms";
import { listCustomers, matchesCustomer, usesApp, usesWeb, type Customer } from "@/lib/customers";

const VIEWS: Record<string, (c: Customer) => boolean> = { all: () => true, app: usesApp, web: usesWeb };

/** ?q= name, email or phone, ?view=all|app|web, ?page= */
export const GET = staffRoute("customers.view", async ({ staff, query }) => {
  const found = (await listCustomers()).filter(matchesCustomer((query.get("q") ?? "").trim().slice(0, 100)));
  const view = query.get("view") ?? "all", page = pageOf(found.filter(Object.hasOwn(VIEWS, view) ? VIEWS[view] : VIEWS.all), query.get("page"));
  const seesOrders = can(staff, "orders.view");
  return {
    ...page, counts: Object.fromEntries(Object.entries(VIEWS).map(([k, test]) => [k, found.filter(test).length])),
    rows: page.rows.map((c) => ({ id: c.id, name: c.name, email: c.email, phone: c.phone, app: usesApp(c), web: usesWeb(c), lastActive: c.lastActive, ...(seesOrders ? { orders: c.orders, spent: c.spent } : {}) })),
  };
});
