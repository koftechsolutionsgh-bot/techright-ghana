import type { OrderStatus } from "@/lib/db";
import { STATUS_KEY, STATUS_TONE } from "@/lib/orderUi";
import { T } from "./I18n";

export default function StatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${STATUS_TONE[status]}`}><T k={STATUS_KEY[status]} /></span>;
}
