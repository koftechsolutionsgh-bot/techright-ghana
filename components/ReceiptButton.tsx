import type { Order } from "@/lib/db";
import { T } from "./I18n";

/** Download link once the order is paid; otherwise a short explanation. */
export default function ReceiptButton({ order, compact = false }: { order: Pick<Order, "id" | "paymentStatus">; compact?: boolean }) {
  if (order.paymentStatus !== "paid")
    return compact ? null : <p className="text-[13px] text-gray-500"><T k="receiptAfterPay" /></p>;
  return (
    <a
      href={`/api/orders/${order.id}/receipt`}
      download
      className={`inline-flex items-center justify-center gap-2 rounded-full bg-brand font-bold text-ink transition hover:bg-brand-dark hover:text-white active:scale-95 ${compact ? "px-3.5 py-1.5 text-xs" : "px-5 py-2.5 text-sm"}`}
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14" /></svg>
      <T k="downloadReceipt" />
    </a>
  );
}
