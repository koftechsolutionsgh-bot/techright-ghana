import { getCurrentUser } from "@/lib/auth";
import { getOrdersByUser } from "@/lib/db";
import { T } from "@/components/I18n";
import OrdersList from "@/components/OrdersList";

export default async function OrdersPage() {
  const user = (await getCurrentUser())!; // the account layout has already required sign-in
  const orders = await getOrdersByUser(user.id);
  return (
    <section className="rounded-card bg-white p-5 shadow-card">
      <h1 className="mb-4 text-xl font-bold tracking-tight text-ink"><T k="dashOrders" /></h1>
      <OrdersList orders={orders} />
    </section>
  );
}
