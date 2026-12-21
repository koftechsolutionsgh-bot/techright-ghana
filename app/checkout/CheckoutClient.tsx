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
import type { CheckoutMethod as Method } from "@/lib/payments";
import { PaystackMark, PaystackMethods, SecuredByPaystack } from "@/components/PaymentLogos";

// No delivery fee is added at checkout (keep in step with DELIVERY_FEE in lib/db.ts).
const FREE_MIN = 1000, FEE = 0;
/** Each checkout choice: its title and the line under it (translation keys). */
const CHOICES: Record<Method, [string, string]> = { paystack: ["payPaystack", "payPaystackSub"], pod: ["payPod", "payPodSub"] };
const field = "w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-brand";

/**
 * `methods` comes from the server: Paystack is listed only when its key is set there. With Paystack the order is saved,
 * then the customer is sent to Paystack's secure page to pay with Mobile Money or a card (no card details on this site).
 */
export default function CheckoutClient({ methods, testMode = false }: { methods: Method[]; testMode?: boolean }) {
  const { items, total, clear } = useStore();
  const router = useRouter();
  const t = useT();
  const { user } = useAuth();
  const [method, setMethod] = useState<Method>(methods[0] ?? "pod");
  const [f, setF] = useState({ name: "", phone: "", email: "", address: "", city: "Accra" });
  const [error, setError] = useState("");
  const [tried, setTried] = useState(false);
  // Prefill delivery details from the signed-in account (only fills empty fields).
  useEffect(() => {
    if (user) setF((p) => ({ ...p, name: p.name || user.name, phone: p.phone || user.phone, email: p.email || user.email }));
  }, [user]);
  const [busy, setBusy] = useState(false);
  // Set once the order is saved, so emptying the cart doesn't flash "your cart is empty" while we move on.
  const [leaving, setLeaving] = useState<"" | "paystack" | "order">("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const delivery = total >= FREE_MIN || total === 0 ? 0 : FEE;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setTried(true);
    if (!isValidPhone(f.phone)) return setError(t("errPhone"));
    const payment: OrderInput["payment"] = { method };
    setBusy(true);
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: items.map((i) => ({ id: i.id, qty: i.qty })), customer: { name: f.name, phone: f.phone, email: f.email, address: f.address, city: f.city }, payment } satisfies OrderInput),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (res?.status === 401) { setBusy(false); return router.replace("/signin?next=/checkout&reason=checkout"); }
    if (!res?.ok) {
      setBusy(false);
      const known: Record<string, string> = { invalid_phone: "errPhone", invalid_details: "errInvalid", empty_cart: "cartEmpty", rate_limited: "errRate" };
      if (data?.error === "out_of_stock") return setError(t("errOutOfStock", { product: String(data.product ?? "") }));
      return setError(t(known[data?.error] ?? "errGeneric"));
    }
    // The order is saved either way, so the cart can go.
    setLeaving(data.payUrl ? "paystack" : "order");
    clear();
    // Paystack: off to its secure payment page.
    if (data.payUrl) { window.location.assign(data.payUrl); return; }
    router.push(`/order/${data.id}${data.payError ? "?payment=retry" : ""}`);
  }

  if (leaving)
    return <div role="status" className="rounded-card bg-white p-10 text-center shadow-card"><p className="font-semibold text-ink">{t(leaving === "paystack" ? "payOpening" : "placing")}</p></div>;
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
            {methods.map((v) => [v, ...CHOICES[v]] as const).map(([v, title, sub]) => (
              <label key={v} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${method === v ? "border-brand bg-brand-light/50" : "border-gray-200"}`}>
                <input type="radio" name="method" checked={method === v} onChange={() => setMethod(v)} className="mt-1 accent-[#FFC107]" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2"><span className="text-sm font-semibold text-ink">{t(title)}</span>{v === "paystack" && <PaystackMark />}</span>
                  <span className="block text-xs text-gray-500">{t(sub)}</span>
                  {v === "paystack" && <span className="mt-2 block"><PaystackMethods /></span>}
                </span>
              </label>
            ))}
          </div>

          {method === "paystack" && (
            <div className="mt-4 space-y-2">
              <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <p className="flex min-w-0 flex-1 items-start gap-2 text-xs text-gray-500"><span aria-hidden>🔒</span><span>{t("paystackNote")}</span></p>
                <SecuredByPaystack className="h-7" />
              </div>
              {testMode && <p className="rounded-lg bg-brand-light px-3 py-2 text-xs font-medium text-ink">{t("payTestMode")}</p>}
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
        <div className="flex justify-between text-sm"><span>{t("delivery")}</span><span>{delivery ? formatGHS(delivery) : t("deliveryAtFee")}</span></div>
        <div className="flex justify-between border-t pt-3 text-lg font-bold text-navy"><span>{t("total")}</span><span>{formatGHS(total + delivery)}</span></div>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-sale">{error}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-brand py-3 font-semibold text-ink hover:bg-brand-dark disabled:opacity-60">
          {busy ? t(method === "paystack" ? "payOpening" : "placing") : method === "pod" ? t("placeOrder") : t("payAmount", { v: formatGHS(total + delivery) })}
        </button>
        <a href={whatsappLink(cartMessage(items, f))} target="_blank" rel="noopener noreferrer" className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#25D366] py-3 font-semibold text-white hover:brightness-95"><WhatsAppIcon /> {t("whatsappInstead")}</a>
      </aside>
    </form>
  );
}
