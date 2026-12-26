import { StaffError, staffRoute } from "@/lib/admin/appSession";
import { orderRow } from "@/lib/admin/appViews";
import { can } from "@/lib/admin/perms";
import { getCustomer, usesApp, usesWeb } from "@/lib/customers";
import { getOrdersByUser } from "@/lib/db";

export const GET = staffRoute("customers.view", async ({ staff, params }) => {
  const c = await getCustomer(params.id);
  if (!c) throw new StaffError(404, "not_found", "Customer not found.");
  const orders = can(staff, "orders.view") ? await getOrdersByUser(c.id) : null;
  return {
    id: c.id, name: c.name, email: c.email, phone: c.phone, createdAt: c.createdAt, joinedVia: c.joinedVia, app: usesApp(c), web: usesWeb(c), lastApp: c.lastApp, lastWeb: c.lastWeb,
    alertsOn: c.devices.length > 0, canMessage: can(staff, "messages.reply"),
    ...(orders ? { spent: c.spent, orderCount: orders.length, orders: orders.slice(0, 20).map(orderRow) } : {}),
  };
});
