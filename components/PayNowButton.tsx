"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "./I18n";

/**
 * "Pay now" for an unpaid Paystack order: asks the server for a fresh Paystack payment page and goes there. If the last
 * attempt turns out to be paid, or still waiting for a Mobile Money approval, the customer is told instead.
 */
export default function PayNowButton({ orderId, amount }: { orderId: string; amount: string }) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function pay() {
    setBusy(true);
    setError("");
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/pay`, { method: "POST" }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (data?.payUrl) { window.location.assign(data.payUrl); return; }
    setBusy(false);
    if (data?.paid) { router.replace(`/order/${encodeURIComponent(orderId)}?payment=paid`); router.refresh(); return; }
    setError(t(data?.error === "payment_pending" ? "payResultPending" : "payStartError"));
  }

  return (
    <div className="space-y-2">
      <button type="button" onClick={pay} disabled={busy} className="w-full rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-ink transition hover:bg-brand-dark hover:text-white disabled:opacity-60 sm:w-auto">
        {busy ? t("payOpening") : t("payAmount", { v: amount })}
      </button>
      {error && <p role="alert" className="text-[13px] text-sale">{error}</p>}
    </div>
  );
}
