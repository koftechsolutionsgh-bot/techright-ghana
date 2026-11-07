import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { LegalSection, InfoGrid, Steps } from "@/components/LegalPage";
import JsonLd from "@/components/JsonLd";
import { getAllProducts, DELIVERY_FEE, FREE_DELIVERY_MIN } from "@/lib/db";
import { getMenuCategories } from "@/lib/categoryStore";
import { groupByDept } from "@/lib/departments";
import { CONTACT, MAPS_URL, SOCIALS, openingHoursLines } from "@/lib/contactInfo";
import { formatGHS } from "@/lib/format";
import { PAGE_UPDATED, longDate } from "@/lib/pageDates";
import { BUSINESS, aboutPageLd, breadcrumbLd } from "@/lib/seo";
import { paystackEnabled } from "@/lib/paystack";

export const metadata: Metadata = {
  title: "About TechRight Computers",
  alternates: { canonical: "/about" },
  description: "Who we are: TechRight Computers is a computer shop near City Light, Kokomlemle, Accra, selling genuine laptops, desktops, printers, networking, UPS and accessories with delivery and pay on delivery.",
};

const S = {
  who: { id: "who-we-are", icon: "🏪", title: "Who we are" },
  sell: { id: "what-we-sell", icon: "🛒", title: "What we sell" },
  buy: { id: "how-buying-works", icon: "🧾", title: "How buying works" },
  promise: { id: "warranty-returns-and-your-data", icon: "🛡️", title: "Warranty, returns and your data" },
  visit: { id: "visit-or-contact-us", icon: "📍", title: "Visit or contact us" },
};

const link = "font-semibold text-brand-dark underline underline-offset-2 hover:text-ink";

/**
 * About the shop. Every fact here comes from the shop's own details (lib/contactInfo.ts, the checkout's delivery charges,
 * the FAQ and the policies) or from the live catalogue, so nothing on it is invented. English only, like the policy pages.
 */
export default async function AboutPage() {
  const [products, categories] = await Promise.all([getAllProducts(), getMenuCategories()]);
  const count = (slug: string) => products.filter((p) => p.category === slug).length;
  const departments = groupByDept(categories).map(({ dept, cats }) => ({ dept, n: cats.reduce((sum, c) => sum + count(c.slug), 0) })).filter((d) => d.n > 0);
  const byBrand = new Map<string, number>();
  for (const p of products) if (p.brand) byBrand.set(p.brand, (byBrand.get(p.brand) ?? 0) + 1);
  const brands = [...byBrand].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([b]) => b);
  const online = paystackEnabled();

  return (
    <>
      <JsonLd data={[aboutPageLd("/about", `About ${BUSINESS}`), breadcrumbLd([{ name: "Home", path: "/" }, { name: "About us", path: "/about" }])]} />
      <LegalPage
        title={`About ${BUSINESS}`}
        updated={longDate(PAGE_UPDATED.about)}
        eyebrow="🏪 Technology Done Right"
        intro="TechRight Computers, also known as TechRight Ghana, is a computer shop near City Light in Kokomlemle, Accra. We sell genuine computers, printers, networking gear and accessories at our shop and here on techrightghana.com."
        badges={["Genuine products", ...(online ? ["Pay online or on delivery"] : ["Pay on delivery"]), `Free delivery from ${formatGHS(FREE_DELIVERY_MIN)}`, "2-day returns"]}
        toc={Object.values(S)}
        helpTitle="Questions? Talk to us"
        helpText="Ask about a product, a price or an order. A real person at TechRight will reply."
        waMessage="Hello TechRight Computers, I have a question: "
      >
        <LegalSection {...S.who}>
          <p>We are a computer shop in Accra. Our motto is <b>&ldquo;Technology Done Right&rdquo;</b>: genuine products, clear prices and help from people who know them.</p>
          <p>You can shop with us in person at our shop near City Light, Kokomlemle, or order here on the website. We also take business and bulk orders: choose &ldquo;Bulk / business order&rdquo; on the <Link href="/contact" className={link}>contact page</Link> or message us on WhatsApp.</p>
        </LegalSection>

        <LegalSection {...S.sell}>
          <p>Our catalogue has <b>{products.length} products</b> in {departments.length} departments:</p>
          <div className="!mt-3 flex flex-wrap gap-2">
            {departments.map(({ dept, n }) => (
              <Link key={dept.slug} href={`/department/${dept.slug}`} className="rounded-full bg-page px-3.5 py-2 text-[13px] !font-medium !text-gray-700 !no-underline ring-1 ring-black/5 transition hover:bg-brand-light hover:!text-brand-dark hover:ring-brand">
                {dept.label} <span className="text-gray-400">{n}</span>
              </Link>
            ))}
          </div>
          {brands.length > 0 && <p>Brands we stock include {brands.join(", ")}.</p>}
        </LegalSection>

        <LegalSection {...S.buy}>
          <Steps items={[
            { title: "Find what you need", body: <>Browse by department or use the search. Every product page shows the price, whether it is in stock and its specifications. Products marked &ldquo;Ask for price&rdquo;: call or WhatsApp us for a quote.</> },
            { title: "Order online", body: "Add products to your cart and check out. You sign in or create an account at checkout, so you can follow your orders later." },
            { title: "Delivery", body: `Delivery is available, usually in less than 24 hours. It costs ${formatGHS(DELIVERY_FEE)}, and it's free on orders from ${formatGHS(FREE_DELIVERY_MIN)}.` },
            online
              ? { title: "Pay online or on delivery", body: "Pay at checkout through Paystack with Mobile Money (MTN, Telecel, AT) or a Visa or Mastercard card, on Paystack's secure page: we never see your card details or PIN. Or pay when your order arrives, with cash or Mobile Money (pay on delivery is available within Accra)." }
              : { title: "Pay on delivery", body: "Pay when your order arrives, with cash or Mobile Money. Pay on delivery is available within Accra." },
            { title: "Track your order", body: <>Use the tracking number (it starts with TRK-) on the <Link href="/track" className={link}>Track order</Link> page, or sign in to see all your orders.</> },
          ]} />
        </LegalSection>

        <LegalSection {...S.promise}>
          <InfoGrid items={[
            { icon: "✅", title: "Genuine products", text: "We sell genuine products from the brands we stock." },
            { icon: "🛡️", title: "Warranty", text: "Warranty depends on the product and its manufacturer. We tell you the warranty terms before you buy and help with warranty claims." },
            { icon: "🔄", title: "Returns", text: <>Change-of-mind returns within 2 calendar days for eligible items. See the <Link href="/refund-policy" className={link}>refund policy</Link>.</> },
            { icon: "🔒", title: "Your data", text: <>How we use and protect your details: <Link href="/privacy" className={link}>privacy policy</Link> and <Link href="/terms" className={link}>terms</Link>.</> },
          ]} />
        </LegalSection>

        <LegalSection {...S.visit}>
          <InfoGrid items={[
            { icon: "📍", title: "Address", text: <>{CONTACT.address}. <a href={MAPS_URL} target="_blank" rel="noopener noreferrer" className={link}>Open in Google Maps</a></> },
            { icon: "🕘", title: "Opening hours (Ghana time)", text: openingHoursLines().join(" · ") },
            { icon: "📞", title: "Phone and WhatsApp", text: <a href={`tel:${CONTACT.phoneLocal}`} className={link}>{CONTACT.phoneDisplay}</a> },
            { icon: "✉️", title: "Email", text: <a href={`mailto:${CONTACT.email}`} className={link}>{CONTACT.email}</a> },
          ]} />
          {(SOCIALS.facebook || SOCIALS.instagram) && (
            <p>Follow us on {[SOCIALS.facebook && <a key="fb" href={SOCIALS.facebook} target="_blank" rel="noopener noreferrer" className={link}>Facebook</a>, SOCIALS.instagram && <a key="ig" href={SOCIALS.instagram} target="_blank" rel="noopener noreferrer" className={link}>Instagram</a>].filter(Boolean).flatMap((a, i) => (i ? [" and ", a] : [a]))}.</p>
          )}
        </LegalSection>
      </LegalPage>
    </>
  );
}
