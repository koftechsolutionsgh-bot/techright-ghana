import type { Metadata } from "next";
import LegalPage, { LegalSection, InfoGrid, Callout, Steps, MarkList } from "@/components/LegalPage";
import { PAGE_UPDATED, longDate } from "@/lib/pageDates";

export const metadata: Metadata = { title: "Return & refund policy", alternates: { canonical: "/refund-policy" }, description: "Returns, exchanges and refunds at TechRight Computers: change-of-mind returns within 2 calendar days, faulty products, warranty, refunds and how to return an item." };

const S = {
  mind: { id: "change-of-mind-returns", icon: "🔄", title: "Change-of-mind returns" },
  conditions: { id: "conditions-for-returns", icon: "🔍", title: "Conditions for returns" },
  faulty: { id: "faulty-or-defective-products", icon: "🛠️", title: "Faulty or defective products" },
  warranty: { id: "warranty-conditions", icon: "🛡️", title: "Warranty conditions" },
  refunds: { id: "refunds", icon: "💳", title: "Refunds" },
  costs: { id: "return-and-delivery-costs", icon: "🚚", title: "Return and delivery costs" },
  special: { id: "special-orders-and-deposits", icon: "📝", title: "Special orders and deposits" },
  procedure: { id: "return-procedure", icon: "📋", title: "Return procedure" },
  notice: { id: "important-notice", icon: "⚖️", title: "Important notice" },
};

/** Returns, exchanges and refunds, in the owner's own wording (updated 1 November 2026). */
export default function RefundPolicyPage() {
  return (
    <LegalPage
      title="Refund policy"
      updated={longDate(PAGE_UPDATED.refund)}
      eyebrow="🤝 Returns, exchanges & refunds"
      intro="At TechRight Computers, we aim to provide quality products and reliable service. To protect both our customers and our business, the following terms apply to returns, exchanges and refunds."
      badges={["2 calendar days for change-of-mind returns", "Defects remedied under the product's warranty", "Your consumer rights under Ghana's laws still apply"]}
      toc={Object.values(S)}
      helpTitle="Need to return something?"
      helpText="Contact us and explain the reason for the return. Have your receipt, invoice or proof of purchase ready."
      waMessage="Hello TechRight Computers, I'd like to return an item. My receipt or order number is: "
    >
      <LegalSection {...S.mind}>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="grid h-28 w-28 shrink-0 place-items-center rounded-3xl bg-brand text-ink shadow-lg shadow-brand/30">
            <span className="text-center leading-none"><b className="block text-4xl">2</b><span className="mt-1 block text-[11px] font-semibold uppercase tracking-wider">calendar<br />days</span></span>
          </div>
          <ul className="min-w-0">
            <li>For eligible purchases made directly at our physical shop or any of our online platforms, return or exchange requests must be made within <b>2 calendar days of purchase</b>.</li>
            <li>Items must be unused, undamaged and returned in their original packaging, neat with all accessories, manuals, seals (where applicable) and proof of purchase.</li>
            <li>Change-of-mind returns are subject to inspection and approval by TechRight Computers.</li>
          </ul>
        </div>
      </LegalSection>

      <LegalSection {...S.conditions}>
        <p>A returned item must be presented for inspection before a return, exchange or refund is approved.</p>
        <p>TechRight Computers may decline a change-of-mind return where:</p>
        <MarkList tone="no" items={[
          "The product has been used, damaged, altered or mishandled after purchase.",
          "Accessories, packaging, parts or original components are missing or damaged including dirt or stains.",
          "The product's serial number, warranty label or identification markings have been removed or tampered with.",
          "The product is software or a digital product that has been activated, downloaded or used, subject to applicable legal rights.",
          "The item was clearly identified as non-returnable or sold on clearance, subject to applicable legal rights.",
        ]} />
      </LegalSection>

      <LegalSection {...S.faulty}>
        <ul>
          <li>Customers should report suspected manufacturing defects as soon as reasonably possible.</li>
          <li>Products will be inspected and tested by our technical team or an authorised service provider where necessary.</li>
          <li>Where a genuine manufacturing defect is confirmed, TechRight Computers will provide an appropriate remedy in accordance with the product&apos;s warranty terms. This may include repair, replacement or refund where required or appropriate.</li>
        </ul>
        <div className="mt-4 flex flex-wrap gap-2.5">
          {[["🔧", "Repair"], ["🔁", "Replacement"], ["💰", "Refund"]].map(([icon, label]) => (
            <span key={label} className="inline-flex items-center gap-2 rounded-full bg-brand-light px-4 py-2 text-[14px] font-semibold text-ink ring-1 ring-brand/40"><span aria-hidden>{icon}</span>{label}</span>
          ))}
        </div>
        <Callout tone="note" icon="⚠️">Damage caused by liquid spills, physical impact, electrical faults, power surges, misuse, unauthorised repairs, tampering or improper handling is not treated as a manufacturing defect.</Callout>
      </LegalSection>

      <LegalSection {...S.warranty}>
        <ul>
          <li>Warranty coverage depends on the product and the warranty provided by the manufacturer, distributor or TechRight Computers.</li>
          <li>Customers should retain their receipt, invoice or other proof of purchase.</li>
          <li>Warranty does not cover damage caused by misuse, negligence, accidents, unauthorised modifications or other exclusions stated in the applicable warranty terms.</li>
          <li>A manufacturer&apos;s warranty does not remove any rights a customer may have under applicable law.</li>
        </ul>
      </LegalSection>

      <LegalSection {...S.refunds}>
        <MarkList tone="yes" items={[
          "Refunds are subject to verification, inspection and approval.",
          "Where a refund is approved, it will normally be made through the original payment method.",
          "Where the original payment method is unavailable, an alternative method may be agreed with the customer.",
          "Refunds will be processed within a reasonable period.",
          "Refunds will not be withheld or delayed unreasonably.",
        ]} />
      </LegalSection>

      <LegalSection {...S.costs}>
        <InfoGrid items={[
          { icon: "📮", title: "Approved change-of-mind returns", text: "For approved change-of-mind returns, the customer is responsible for the cost of returning the item." },
          { icon: "✅", title: "Our error or a confirmed defect", text: "Where the return results from an error by TechRight Computers or a confirmed product defect for which we are responsible, reasonable return costs will be handled." },
        ]} />
      </LegalSection>

      <LegalSection {...S.special}>
        <ul>
          <li>Special orders, customised products and items sourced specifically at a customer&apos;s request may be subject to separate written terms agreed before payment.</li>
          <li>Any deposit, cancellation or refund arrangement must be communicated and agreed with the customer before the order is confirmed.</li>
          <li>These arrangements do not remove any refund or cancellation rights provided by law.</li>
        </ul>
      </LegalSection>

      <LegalSection {...S.procedure}>
        <p className="mb-4">Before bringing an item back:</p>
        <Steps items={[
          { title: "Contact TechRight Computers and explain the reason for the return." },
          { title: "Provide your receipt, invoice or proof of purchase." },
          { title: "Bring the product and all supplied accessories for inspection." },
          { title: "Wait for confirmation of the outcome and any approved remedy." },
        ]} />
      </LegalSection>

      <LegalSection {...S.notice}>
        <Callout tone="good" icon="🇬🇭">This policy does not exclude, restrict or replace any consumer rights or remedies that cannot legally be excluded under the laws of Ghana.</Callout>
      </LegalSection>
    </LegalPage>
  );
}
