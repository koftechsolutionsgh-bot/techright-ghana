import type { Metadata } from "next";
import Link from "next/link";
import { T } from "@/components/I18n";
import ContactForm from "@/components/ContactForm";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import Reveal from "@/components/Reveal";
import OpenStatus from "@/components/OpenStatus";
import HoursCard from "@/components/HoursCard";
import MapCard from "@/components/MapCard";
import FaqList from "@/components/FaqList";
import { FacebookF } from "@/components/Icons";
import { CONTACT, SOCIALS } from "@/lib/contactInfo";
import { whatsappLink } from "@/lib/whatsapp";
import JsonLd from "@/components/JsonLd";
import en from "@/lib/i18n/en";

export const metadata: Metadata = {
  title: "Contact TechRight Computers – Kokomlemle, Accra",
  description: `Call or WhatsApp ${CONTACT.phoneDisplay}, email ${CONTACT.email} or visit TechRight Computers at ${CONTACT.address}, Ghana. Help with orders, products, warranty and bulk orders.`,
  alternates: { canonical: "/contact" },
};

// The FAQ on this page, as structured data (English, like the rest of the search data).
const faqLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: ([1, 2, 3, 4, 5, 6] as const).map((n) => ({ "@type": "Question", name: en[`faq${n}q`], acceptedAnswer: { "@type": "Answer", text: en[`faq${n}a`] } })),
};

const card = "group flex items-center gap-4 rounded-card bg-white p-4 shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-lg";

// Staff read WhatsApp messages in English, whatever language the customer uses the site in.
const QUICK_WA = [
  { key: "waOrder", icon: "💻", msg: "Hello TechRight Computers, I'd like to order a laptop." },
  { key: "waWarranty", icon: "🛡️", msg: "Hello TechRight Computers, I need help with a warranty claim. My order number is: " },
  { key: "waDelivery", icon: "🚚", msg: "Hello TechRight Computers, I have a question about delivery." },
] as const;

const CHIPS = [
  { key: "qhTrack", icon: "📦", href: "/track" },
  { key: "qhWarranty", icon: "🛡️", href: "/contact?subject=subjWarranty#send-message" },
  { key: "qhBulk", icon: "🏢", href: "/contact?subject=subjBulk#send-message" },
  { key: "qhLaptop", icon: "💻", href: "/contact?subject=subjProduct#send-message" },
] as const;

const InstagramIcon = ({ className = "h-5 w-5" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
  </svg>
);

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ subject?: string }> }) {
  const { subject } = await searchParams;
  return (
    <div className="space-y-4">
      <JsonLd data={faqLd} />
      <section className="relative overflow-hidden rounded-[28px] bg-ink p-6 text-white md:p-10">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 animate-glow rounded-full bg-brand opacity-30 blur-[80px]" />
        <h1 className="relative text-3xl font-bold tracking-tight md:text-4xl"><T k="contactTitle" /></h1>
        <p className="relative mt-2 max-w-xl text-sm text-white/70 md:text-base"><T k="contactSub" /></p>
        <OpenStatus />
      </section>

      <Reveal className="min-w-0">
        <p className="mb-2 text-sm font-semibold text-ink"><T k="quickHelpTitle" /></p>
        <div className="flex flex-wrap gap-2">
          {CHIPS.map((c) => (
            <Link key={c.key} href={c.href} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-ink shadow-card ring-1 ring-black/5 transition duration-300 hover:-translate-y-0.5 hover:bg-brand hover:shadow-lg">
              <span aria-hidden>{c.icon}</span><T k={c.key} />
            </Link>
          ))}
        </div>
      </Reveal>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
        <Reveal className="min-w-0 space-y-3">
          <a href={`tel:${CONTACT.phoneLocal}`} className={card}>
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ink text-xl transition group-hover:scale-110">📞</span>
            <span><span className="block text-[12px] text-gray-500"><T k="callUs" /></span><b className="text-ink">{CONTACT.phoneDisplay}</b><span className="block text-[11px] text-brand-dark"><T k="tapToCall" /></span></span>
          </a>
          <a href={whatsappLink("Hello TechRight Computers, I have a question.")} target="_blank" rel="noopener noreferrer" className={card}>
            <span className="relative grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#25D366] text-white transition group-hover:scale-110">
              <span className="absolute inset-0 -z-10 animate-ping rounded-full bg-[#25D366]/40" />
              <WhatsAppIcon className="h-6 w-6" />
            </span>
            <span><span className="block text-[12px] text-gray-500"><T k="whatsappUs" /></span><b className="text-ink">{CONTACT.phoneLocal}</b><span className="block text-[11px] text-brand-dark"><T k="tapToChat" /></span></span>
          </a>
          {CONTACT.email && (
            <a href={`mailto:${CONTACT.email}`} className={card}>
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ink text-xl transition group-hover:scale-110">✉️</span>
              <span className="min-w-0"><span className="block text-[12px] text-gray-500"><T k="emailUs" /></span><b className="block break-all text-[14px] leading-snug text-ink">{CONTACT.email}</b></span>
            </a>
          )}
          {CONTACT.address && (
            <div className={card}>
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ink text-xl">📍</span>
              <span><span className="block text-[12px] text-gray-500"><T k="ourAddress" /></span><b className="text-ink">{CONTACT.address}</b></span>
            </div>
          )}
          <HoursCard />
          {(SOCIALS.facebook || SOCIALS.instagram) && (
            <div className="rounded-card bg-white p-4 shadow-card">
              <span className="block text-[12px] text-gray-500"><T k="followUs" /></span>
              <div className="mt-2 flex gap-2.5">
                {SOCIALS.facebook && <a href={SOCIALS.facebook} target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="grid h-11 w-11 place-items-center rounded-full bg-[#1877F2] text-white transition duration-300 hover:-translate-y-1 hover:shadow-lg"><FacebookF className="h-5 w-5 [&_path]:fill-white" /></a>}
                {SOCIALS.instagram && <a href={SOCIALS.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-tr from-[#F9A03F] via-[#E1306C] to-[#833AB4] text-white transition duration-300 hover:-translate-y-1 hover:shadow-lg"><InstagramIcon /></a>}
              </div>
            </div>
          )}
        </Reveal>

        <Reveal delay={120} className="min-w-0">
          <section id="send-message" className="scroll-mt-24 rounded-card bg-white p-5 shadow-card md:p-6">
            <h2 className="mb-1 text-xl font-bold tracking-tight text-ink"><T k="sendUsMessage" /></h2>
            <div className="mb-5 h-1 w-12 rounded-full bg-brand" />
            <ContactForm key={subject ?? ""} initialSubject={subject} />
          </section>
        </Reveal>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <Reveal className="min-w-0"><MapCard /></Reveal>
        <Reveal delay={120} className="min-w-0">
          <section className="h-full rounded-card bg-white p-5 shadow-card md:p-6">
            <h2 className="mb-1 flex items-center gap-2 text-xl font-bold tracking-tight text-ink"><WhatsAppIcon className="h-5 w-5 text-[#25D366]" /><T k="waQuickTitle" /></h2>
            <div className="mb-4 h-1 w-12 rounded-full bg-brand" />
            <div className="grid gap-2.5">
              {QUICK_WA.map((q) => (
                <a key={q.key} href={whatsappLink(q.msg)} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-3 rounded-2xl bg-gray-50 px-4 py-3.5 text-sm font-semibold text-ink ring-1 ring-black/5 transition duration-300 hover:-translate-y-0.5 hover:bg-[#25D366] hover:text-white hover:shadow-lg">
                  <span aria-hidden className="text-xl">{q.icon}</span>
                  <span className="min-w-0 flex-1"><T k={q.key} /></span>
                  <span aria-hidden className="transition group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1">→</span>
                </a>
              ))}
            </div>
          </section>
        </Reveal>
      </div>

      <Reveal className="min-w-0">
        <h2 className="mb-1 text-xl font-bold tracking-tight text-ink"><T k="faqTitle" /></h2>
        <div className="mb-4 h-1 w-12 rounded-full bg-brand" />
        <FaqList />
      </Reveal>
    </div>
  );
}
