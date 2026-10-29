"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/I18n";

export default function TrackPage() {
  const [code, setCode] = useState("");
  const router = useRouter();
  const t = useT();
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (code.trim()) router.push(`/track/${encodeURIComponent(code.trim().toUpperCase())}`); }} className="mx-auto max-w-md rounded-card bg-white p-6 shadow-card">
      <h1 className="text-xl font-bold text-ink">{t("trackTitle")}</h1>
      <input value={code} onChange={(e) => setCode(e.target.value)} placeholder={t("trackPh")} aria-label={t("trackingNumber")} className="mt-4 w-full rounded-xl border border-gray-200 px-3.5 py-3 font-mono text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/20" />
      <button className="mt-3 w-full rounded-full bg-brand py-3 text-sm font-bold text-ink hover:bg-brand-dark hover:text-white">{t("track")}</button>
    </form>
  );
}
