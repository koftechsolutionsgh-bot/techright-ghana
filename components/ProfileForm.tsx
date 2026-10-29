"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./Auth";
import { useT } from "./I18n";
import PhoneInput from "./PhoneInput";
import { isValidPhone } from "@/lib/phone";

const field = "w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/20";

export default function ProfileForm({ name, phone, email }: { name: string; phone: string; email: string }) {
  const t = useT();
  const router = useRouter();
  const { setUser } = useAuth();
  const [f, setF] = useState({ name, phone });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (f.name.trim().split(/\s+/).filter(Boolean).length < 2) return setMsg({ ok: false, text: t("errName") });
    if (!isValidPhone(f.phone)) return setMsg({ ok: false, text: t("errPhone") });
    setBusy(true);
    const res = await fetch("/api/auth/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) return setMsg({ ok: false, text: t("errInvalid") });
    setUser(data.user);
    router.refresh();
    setMsg({ ok: true, text: `${t("savedOk")} ✓` });
  }

  return (
    <form onSubmit={save} className="grid gap-3 sm:grid-cols-2" noValidate>
      <label className="block text-[13px] font-medium text-gray-700">{t("fullName")}<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={`${field} mt-1.5`} /></label>
      <div><label htmlFor="pf-phone" className="block text-[13px] font-medium text-gray-700">{t("phone")}</label><PhoneInput id="pf-phone" className="mt-1.5" value={f.phone} onChange={(v) => setF((x) => ({ ...x, phone: v }))} /></div>
      <label className="block text-[13px] font-medium text-gray-700 sm:col-span-2">{t("email")}<input value={email} disabled className={`${field} mt-1.5 bg-gray-50 text-gray-500`} /></label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button disabled={busy} className="rounded-full bg-ink px-5 py-2.5 text-sm font-bold text-white hover:bg-ink-soft disabled:opacity-60">{t("saveChanges")}</button>
        {msg && <span role="status" className={`text-[13px] ${msg.ok ? "text-green-600" : "text-sale"}`}>{msg.text}</span>}
      </div>
    </form>
  );
}
