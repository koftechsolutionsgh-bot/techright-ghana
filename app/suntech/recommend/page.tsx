import { requireStaff } from "@/lib/admin/session";
import { getAllProducts } from "@/lib/db";
import { picksAudience, MAX_PICKS } from "@/lib/picks";
import { Card, PageHeader } from "@/components/admin/ui";
import PicksForm from "./PicksForm";

export const dynamic = "force-dynamic";

/** Send up to five products to every customer: an inbox message, and a phone notification for app users. */
export default async function RecommendPage() {
  await requireStaff("messages.broadcast");
  const [products, audience] = await Promise.all([getAllProducts(), picksAudience()]);
  const options = products
    .filter((p) => p.price > 0)
    .map((p) => ({ id: p.id, name: p.name, price: p.price, left: p.left, category: p.category }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="space-y-4">
      <PageHeader title="Recommend products" sub={`Pick up to ${MAX_PICKS} products. Customers get them in their inbox, and app users also get a notification on their phone. Send a test to yourself first.`} />
      <Card>
        <PicksForm products={options} audience={audience.length} max={MAX_PICKS} />
      </Card>
    </div>
  );
}
