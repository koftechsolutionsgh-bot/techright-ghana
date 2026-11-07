import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { LegalSection, Callout, Steps } from "@/components/LegalPage";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import Reveal from "@/components/Reveal";
import { CONTACT } from "@/lib/contactInfo";
import { whatsappLink } from "@/lib/whatsapp";
import { PAGE_UPDATED, longDate } from "@/lib/pageDates";

export const metadata: Metadata = { title: "Delete my data", description: "How to have your TechRight account and personal information deleted, including accounts created with Facebook or Google.", alternates: { canonical: "/data-deletion" } };

const S = {
  how: { id: "how-to-ask", icon: "📝", title: "How to ask" },
  remove: { id: "what-we-delete", icon: "🗑️", title: "What we delete" },
  keep: { id: "what-we-keep", icon: "🧾", title: "What we have to keep" },
  facebook: { id: "facebook", icon: "📘", title: "If you signed in with Facebook" },
};

// Staff read WhatsApp in English, whatever language the customer uses the site in.
const DELETE_WA = "Hello TechRight Computers, please delete my TechRight account and my data. The email address on my account is: ";

/** How a customer has their data deleted. Facebook asks for this page ("Data deletion instructions URL"). */
export default function DataDeletionPage() {
  const steps = [
    {
      title: "Send us your request",
      body: (
        <>
          <p>Email <a href={`mailto:${CONTACT.email}?subject=${encodeURIComponent("Delete my data")}`}>{CONTACT.email}</a> from the email address on your account, with the subject <b>Delete my data</b>. You can also send a WhatsApp message to <a href={whatsappLink(DELETE_WA)} target="_blank" rel="noopener noreferrer">{CONTACT.phoneDisplay}</a>, and we&apos;ll confirm it&apos;s you by email.</p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <a href={`mailto:${CONTACT.email}?subject=${encodeURIComponent("Delete my data")}`} className="!no-underline inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-semibold !text-ink shadow-lg shadow-brand/30 transition duration-300 hover:-translate-y-0.5">✉️ Email my request</a>
            <a href={whatsappLink(DELETE_WA)} target="_blank" rel="noopener noreferrer" className="!no-underline inline-flex items-center gap-2 rounded-full bg-[#25D366] px-5 py-2.5 text-sm font-semibold !text-white shadow-lg shadow-[#25D366]/30 transition duration-300 hover:-translate-y-0.5"><WhatsAppIcon className="h-4 w-4" /> WhatsApp us</a>
          </div>
        </>
      ),
    },
    { title: "We reply", body: <p>We reply within 2 working days.</p> },
    { title: "Your data is deleted", body: <p>Your data is deleted within 30 days.</p> },
  ];

  return (
    <LegalPage
      title="Delete my data"
      updated={longDate(PAGE_UPDATED.dataDeletion)}
      intro="You can ask us to delete your TechRight account and the personal information that comes with it at any time. This includes accounts you created by signing in with Facebook or Google."
      badges={["We reply within 2 working days", "Deleted within 30 days"]}
      toc={Object.values(S)}
      waMessage="Hello TechRight Computers, I have a question about deleting my data."
    >
      <LegalSection {...S.how}>
        <Steps items={steps} />
      </LegalSection>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
        <LegalSection {...S.remove}>
          <ul className="!space-y-2.5 [&>li]:!ps-8 [&>li]:before:!hidden">
            {["Your account (name, email address, phone number and password)", "Your saved delivery details", "Your inbox and support chat messages", "Your product alerts", "The link to your Facebook or Google sign-in"].map((item) => (
              <li key={item}><span aria-hidden className="absolute start-0 top-1 grid h-5 w-5 place-items-center rounded-full bg-green-100 text-[11px] font-bold text-green-700">✓</span>{item}</li>
            ))}
          </ul>
        </LegalSection>
        <LegalSection {...S.keep}>
          <p><b>Records of orders you&apos;ve paid for</b>, because Ghana&apos;s tax and accounting rules require them.</p>
          <Callout tone="note" icon="🔓">They stay in our books but are no longer linked to an account.</Callout>
        </LegalSection>
      </div>

      <LegalSection {...S.facebook}>
        <p>You can also remove TechRight from your Facebook account. On Facebook, open:</p>
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[13px] font-semibold text-ink">
          {["Settings & privacy", "Settings", "Apps and websites", "TechRight", "Remove"].map((step, i, all) => (
            <span key={step} className="inline-flex items-center gap-1.5">
              <span className={`rounded-full px-3 py-1.5 ring-1 ${i === all.length - 1 ? "bg-sale/10 text-sale ring-sale/30" : i === all.length - 2 ? "bg-[#1877F2]/10 text-[#1877F2] ring-[#1877F2]/30" : "bg-page ring-black/5"}`}>{step}</span>
              {i < all.length - 1 && <span aria-hidden className="text-gray-400">→</span>}
            </span>
          ))}
        </div>
        <p className="!mt-4">That stops Facebook sharing your details with us. To delete what we already hold, send us the request above as well.</p>
      </LegalSection>

      <Reveal className="min-w-0">
        <Link href="/privacy" className="group flex items-center gap-4 rounded-card bg-white p-4 shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-lg">
          <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ink text-xl transition group-hover:scale-110">🔐</span>
          <span className="min-w-0 flex-1"><span className="block text-[12px] text-gray-500">Read more about how we handle your information</span><b className="text-ink">Our privacy policy</b></span>
          <span aria-hidden className="text-ink transition group-hover:translate-x-1">→</span>
        </Link>
      </Reveal>
    </LegalPage>
  );
}
