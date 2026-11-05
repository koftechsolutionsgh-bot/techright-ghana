"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/Providers";
import ProductVisual from "@/components/ProductVisual";
import { formatGHS } from "@/lib/format";
import type { OrderInput } from "@/lib/types";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { cartMessage, whatsappLink } from "@/lib/whatsapp";
import { useT } from "@/components/I18n";
import { useAuth } from "@/components/Auth";
import PhoneInput from "@/components/PhoneInput";
import { isValidPhone } from "@/lib/phone";
import { PAYMENT_METHODS, paymentEnabled, type PayMethod as Method } from "@/lib/payments";

const NETWORKS = ["MTN MoMo", "Telecel Cash", "AT Money"] as const;
const FREE_MIN = 1000, FEE = 30;
const field = "w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-brand";

export default function CheckoutClient() {
  const { items, total, clear } = useStore();
  const router = useRouter();
  const t = useT();
  const { user } = useAuth();
  const [method, setMethod] = useState<Method>(PAYMENT_METHODS[0]);
  const [network, setNetwork] = useState<(typeof NETWORKS)[number]>("MTN MoMo");
  const [f, setF] = useState({ name: "", phone: "", email: "", address: "", city: "Accra", momo: "", card: "", exp: "", cvv: "" });
  const [error, setError] = useState("");
  const [tried, setTried] = useState(false);
  // Prefill delivery details from the signed-in account (only fills empty fields).
  useEffect(() => {
    if (user) setF((p) => ({ ...p, name: p.name || user.name, phone: p.phone || user.phone, email: p.email || user.email }));
  }, [user]);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const delivery = total >= FREE_MIN || total === 0 ? 0 : FEE;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setTried(true);
    if (!isValidPhone(f.phone)) return setError(t("errPhone"));
    if (method === "momo" && !isValidPhone(f.momo)) return setError(t("errPhone"));
    const digits = f.card.replace(/\s/g, "");
    if (method === "card" && (!/^\d{13,19}$/.test(digits) || !/^\d{2}\/\d{2}$/.test(f.exp) || !/^\d{3,4}$/.test(f.cvv))) {
      return setError(t("errCard"));
    }
    // Full card details never leave the browser; only the last 4 digits and brand are sent.
    const payment: OrderInput["payment"] =
      method === "momo" ? { method, network, number: f.momo }
      : method === "card" ? { method, last4: digits.slice(-4), brand: digits.startsWith("4") ? "Visa" : "Mastercard" }
      : { method };
    setBusy(true);
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: items.map((i) => ({ id: i.id, qty: i.qty })), customer: { name: f.name, phone: f.phone, email: f.email, address: f.address, city: f.city }, payment } satisfies OrderInput),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (res?.status === 401) return router.replace("/signin?next=/checkout&reason=checkout");
    if (!res?.ok) {
      const known: Record<string, string> = { invalid_phone: "errPhone", invalid_momo: "errPhone", invalid_details: "errInvalid", empty_cart: "cartEmpty", invalid_card: "errCard" };
      if (data?.error === "out_of_stock") return setError(t("errOutOfStock", { product: String(data.product ?? "") }));
      return setError(t(known[data?.error] ?? "errGeneric"));
    }
    clear();
    router.push(`/order/${data.id}`);
  }

  if (items.length === 0)
    return <div className="rounded-card bg-white p-10 text-center shadow-card"><p className="text-gray-600">{t("cartEmpty")}</p><Link href="/" className="mt-3 inline-block font-semibold text-brand-dark">{t("continueShopping")}</Link></div>;

  return (
    <form onSubmit={submit} className="grid gap-4 lg:grid-cols-[1fr_380px]">
      <div className="space-y-4">
        <section className="rounded-card bg-white p-4 shadow-card md:p-6">
          <h2 className="mb-3 text-lg font-bold text-navy">{t("deliveryDetails")}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <input required placeholder={t("fullName")} value={f.name} onChange={set("name")} className={field} />
            <PhoneInput value={f.phone} onChange={(v) => setF((x) => ({ ...x, phone: v }))} invalid={tried && !isValidPhone(f.phone)} />
            <input type="email" placeholder={t("emailOpt")} value={f.email} onChange={set("email")} className={`${field} sm:col-span-2`} />
            <input required placeholder={t("addressPh")} value={f.address} onChange={set("address")} className={`${field} sm:col-span-2`} />
            <input required placeholder={t("cityPh")} value={f.city} onChange={set("city")} className={field} />
          </div>
        </section>

        <section className="rounded-card bg-white p-4 shadow-card md:p-6">
          <h2 className="mb-3 text-lg font-bold text-navy">{t("paymentMethod")}</h2>
          <div className="space-y-2">
            {([["momo", "payMomo", "payMomoSub"], ["card", "payCard", "payCardSub"], ["pod", "payPod", "payPodSub"]] as const).filter(([v]) => paymentEnabled(v)).map(([v, title, sub]) => (
              <label key={v} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${method === v ? "border-brand bg-brand-light/50" : "border-gray-200"}`}>
                <input type="radio" name="method" checked={method === v} onChange={() => setMethod(v)} className="mt-1 accent-[#FFC107]" />
                <span><span className="block text-sm font-semibold text-ink">{t(title)}</span><span className="text-xs text-gray-500">{t(sub)}</span></span>
              </label>
            ))}
          </div>

          {method === "momo" && (
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-3 gap-2">
                {NETWORKS.map((n) => (
                  <button type="button" key={n} onClick={() => setNetwork(n)} className={`rounded-lg border px-2 py-2 text-xs font-semibold ${network === n ? "border-brand bg-brand text-ink" : "border-gray-200 text-gray-700"}`}>{n}</button>
                ))}
              </div>
              <PhoneInput lockCountry="GH" value={f.momo} onChange={(v) => setF((x) => ({ ...x, momo: v }))} invalid={tried && !isValidPhone(f.momo)} />
              <p className="text-xs text-gray-500">{t("numberPh", { n: network })}</p>
              <p className="text-xs text-gray-500">{t("momoNote")}</p>
            </div>
          )}
          {method === "card" && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <input required inputMode="numeric" autoComplete="cc-number" placeholder={t("cardNumber")} value={f.card} onChange={set("card")} className={`${field} sm:col-span-2`} />
              <input required autoComplete="cc-exp" placeholder="MM/YY" value={f.exp} onChange={set("exp")} className={field} />
              <input required inputMode="numeric" autoComplete="cc-csc" placeholder="CVV" value={f.cvv} onChange={set("cvv")} className={field} />
            </div>
          )}
          {method === "pod" && <p className="mt-4 text-xs text-gray-500">{t("podNote")}</p>}
        </section>
      </div>

      <aside className="h-fit space-y-3 rounded-card bg-white p-4 shadow-card lg:sticky lg:top-28">
        <h2 className="text-lg font-bold text-navy">{t("orderSummary")}</h2>
        <ul className="divide-y">
          {items.map((i) => (
            <li key={i.id} className="flex items-center gap-3 py-2 text-sm">
              <ProductVisual image={i.image} art={i.art} color={i.color} alt="" className="h-12 w-14 shrink-0 rounded bg-white" pad="p-0" />
              <span className="line-clamp-2 flex-1">{i.qty} × {i.name}</span>
              <b>{formatGHS(i.price * i.qty)}</b>
            </li>
          ))}
        </ul>
        <div className="flex justify-between text-sm"><span>{t("subtotal")}</span><span>{formatGHS(total)}</span></div>
        <div className="flex justify-between text-sm"><span>{t("delivery")}</span><span>{delivery ? formatGHS(delivery) : t("free")}</span></div>
        <div className="flex justify-between border-t pt-3 text-lg font-bold text-navy"><span>{t("total")}</span><span>{formatGHS(total + delivery)}</span></div>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-sale">{error}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-brand py-3 font-semibold text-ink hover:bg-brand-dark disabled:opacity-60">
          {busy ? t("placing") : method === "pod" ? t("placeOrder") : t("payAmount", { v: formatGHS(total + delivery) })}
        </button>
        <a href={whatsappLink(cartMessage(items, f))} target="_blank" rel="noopener noreferrer" className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#25D366] py-3 font-semibold text-white hover:brightness-95"><WhatsAppIcon /> {t("whatsappInstead")}</a>
        {PAYMENT_METHODS.some((m) => m !== "pod") && <p className="text-center text-[11px] text-gray-400">{t("demoNote")}</p>}
      </aside>
    </form>
  );
}
