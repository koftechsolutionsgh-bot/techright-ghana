"use client";
import { useState } from "react";
import { useT } from "./I18n";

/** The "Product offers" switch: product recommendations from the shop on or off (order updates always arrive). */
export default function OffersToggle({ on: initial }: { on: boolean }) {
  const t = useT();
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  async function flip() {
    const next = !on;
    setBusy(true);
    setOn(next);
    const res = await fetch("/api/account/offers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ on: next }) }).catch(() => null);
    if (!res?.ok) setOn(!next);
    setBusy(false);
  }
  return (
    <div className="mt-6 flex items-start justify-between gap-4 border-t pt-5">
      <div>
        <p className="text-sm font-semibold text-ink">{t("offersTitle")}</p>
        <p className="mt-0.5 text-[13px] text-gray-500">{t("offersHint")}</p>
      </div>
      <button type="button" role="switch" aria-checked={on} aria-label={t("offersTitle")} disabled={busy} onClick={flip}
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-brand" : "bg-gray-300"} disabled:opacity-60`}>
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "start-[22px]" : "start-0.5"}`} />
      </button>
    </div>
  );
}
