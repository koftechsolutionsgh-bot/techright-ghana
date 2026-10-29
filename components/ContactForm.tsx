"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "./Auth";
import { useT } from "./I18n";
import { Check } from "./Icons";
import PhoneInput from "./PhoneInput";
import { isValidPhone } from "@/lib/phone";
import { SUBJECTS } from "@/lib/contactInfo";

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const field = "w-full rounded-xl border bg-white px-3.5 py-3 text-sm outline-none transition focus:ring-4";
const ok = "border-gray-200 focus:border-brand focus:ring-brand/20";
const bad = "border-sale focus:ring-sale/15";

export default function ContactForm({ initialSubject = "" }: { initialSubject?: string }) {
  const t = useT();
  const { user } = useAuth();
  const [f, setF] = useState({ name: "", phone: "", email: "", subject: SUBJECTS.includes(initialSubject as never) ? initialSubject : SUBJECTS[0], message: "", website: "" });
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [sent, setSent] = useState<null | { inbox: boolean }>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  // Signed-in customers don't need to retype their details.
  useEffect(() => {
    if (user) setF((p) => ({ ...p, name: p.name || user.name, phone: p.phone || user.phone, email: p.email || user.email }));
  }, [user]);

  const problems = {
    name: f.name.trim().length < 2 ? t("errName") : "",
    phone: !isValidPhone(f.phone) ? t("errPhone") : "",
    email: f.email && !emailOk(f.email) ? t("errEmail") : "",
    message: f.message.trim().length < 10 ? t("errMessage") : "",
  };
  const show = (k: keyof typeof problems) => (tried ? problems[k] : "");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setTried(true);
    if (Object.values(problems).some(Boolean)) return;
    setBusy(true);
    const res = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (res?.status === 429) return setErr(t("errTooMany"));
    if (!res?.ok) return setErr(t("errGeneric"));
    setSent({ inbox: Boolean(data?.inbox) });
  }

  if (sent)
    return (
      <div className="animate-[fadeUp_.5s_ease-out] py-10 text-center">
        <span className="mx-auto grid h-16 w-16 animate-pop place-items-center rounded-full bg-green-500 text-white"><Check className="h-8 w-8" /></span>
        <p className="mt-4 font-semibold text-ink">{t("messageSent")}</p>
        {sent.inbox && <Link href="/account/inbox" className="mt-2 inline-block text-sm font-semibold text-brand-dark hover:underline">{t("messageSentInbox")} →</Link>}
      </div>
    );

  const label = "mb-1.5 block text-[13px] font-medium text-gray-700";
  const msg = (m: string) => m && <p role="alert" className="mt-1 text-[12px] text-sale">{m}</p>;
  return (
    <form onSubmit={submit} className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-[repeat(2,minmax(0,1fr))]" noValidate>
      <div>
        <label className={label} htmlFor="c-name">{t("fullName")} *</label>
        <input id="c-name" autoComplete="name" value={f.name} onChange={set("name")} aria-invalid={!!show("name")} className={`${field} ${show("name") ? bad : ok}`} />
        {msg(show("name"))}
      </div>
      <div>
        <label className={label} htmlFor="c-phone">{t("phone")} *</label>
        <PhoneInput id="c-phone" value={f.phone} onChange={(v) => setF((x) => ({ ...x, phone: v }))} invalid={!!show("phone")} />
        {msg(show("phone"))}
      </div>
      <div>
        <label className={label} htmlFor="c-email">{t("emailOpt")}</label>
        <input id="c-email" type="email" autoComplete="email" value={f.email} onChange={set("email")} aria-invalid={!!show("email")} className={`${field} ${show("email") ? bad : ok}`} />
        {msg(show("email"))}
      </div>
      <div>
        <label className={label} htmlFor="c-subject">{t("subject")}</label>
        <select id="c-subject" value={f.subject} onChange={set("subject")} className={`${field} ${ok}`}>
          {SUBJECTS.map((s) => <option key={s} value={s}>{t(s)}</option>)}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className={label} htmlFor="c-message">{t("yourMessage")} *</label>
        <textarea id="c-message" rows={5} maxLength={2000} value={f.message} onChange={set("message")} aria-invalid={!!show("message")} className={`${field} resize-y ${show("message") ? bad : ok}`} />
        {msg(show("message"))}
      </div>
      {/* Honeypot: hidden from people, tempting to bots. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Website<input tabIndex={-1} autoComplete="off" value={f.website} onChange={set("website")} /></label>
      </div>
      {err && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-[13px] text-sale sm:col-span-2">{err}</p>}
      <div className="sm:col-span-2">
        <button disabled={busy} className="w-full rounded-full bg-brand px-8 py-3 text-sm font-bold text-ink shadow-lg shadow-brand/30 transition hover:bg-brand-dark hover:text-white active:scale-[.99] disabled:opacity-60 sm:w-auto">{busy ? t("sending") : t("sendMessage")}</button>
      </div>
    </form>
  );
}
