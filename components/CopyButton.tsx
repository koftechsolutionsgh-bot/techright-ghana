"use client";
import { useState } from "react";
import { useT } from "./I18n";

export default function CopyButton({ value }: { value: string }) {
  const t = useT();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1800); } catch {}
      }}
      className="rounded-full bg-ink px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-ink-soft active:scale-95"
    >
      {done ? t("copied") : t("copy")}
    </button>
  );
}
