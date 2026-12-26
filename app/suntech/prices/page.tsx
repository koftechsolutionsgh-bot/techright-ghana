import { requireStaff } from "@/lib/admin/session";
import { can } from "@/lib/admin/perms";
import { jsonAiEnabled } from "@/lib/ai/provider";
import { pricePage } from "@/lib/priceAdvice";
import { PageHeader } from "@/components/admin/ui";
import PriceList from "./PriceList";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Which categories should go up in price, as the AI sees it. Every signed-in worker can read it; changing prices needs "Add and edit products". */
export default async function PricesPage() {
  const staff = await requireStaff();
  const { source, categories, advice, last } = await pricePage();
  const canEdit = can(staff, "inventory.edit") && source !== "wc";
  return (
    <div className="space-y-4">
      <PageHeader title="AI prices" sub="The AI looks at stock and sales and says which categories should go up. Your team decides: no price changes until someone applies it." />
      {source === "wc" && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-100">Products come from WooCommerce right now, so prices are changed there.</p>}
      {source !== "wc" && !canEdit && <p className="rounded-2xl bg-white px-4 py-3 text-sm text-gray-600 ring-1 ring-black/5">You can see the suggestions. Changing prices needs the &ldquo;Add and edit products&rdquo; permission.</p>}
      <PriceList categories={categories} advice={advice} canEdit={canEdit} aiOn={jsonAiEnabled()} last={last && { at: last.at, by: last.by, label: last.label, count: last.changes.length }} />
    </div>
  );
}
