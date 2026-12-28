import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { LegalSection, InfoGrid, Callout } from "@/components/LegalPage";
import { PAGE_UPDATED, longDate } from "@/lib/pageDates";
import { adSlot } from "@/lib/ads";

export const metadata: Metadata = { title: "Privacy policy", description: "What TechRight Computers collects when you use techrightghana.com, why, who it is shared with, and your rights under Ghana's Data Protection Act.", alternates: { canonical: "/privacy" } };

const S = {
  collect: { id: "what-we-collect", icon: "📋", title: "What we collect" },
  use: { id: "how-we-use-it", icon: "🎯", title: "How we use it" },
  ads: { id: "advertising", icon: "📣", title: "Advertising and cookies" },
  share: { id: "who-we-share-it-with", icon: "🤝", title: "Who we share it with" },
  keep: { id: "how-long-we-keep-it", icon: "⏳", title: "How long we keep it" },
  rights: { id: "your-rights", icon: "⚖️", title: "Your rights" },
  children: { id: "children", icon: "🧒", title: "Children" },
  changes: { id: "changes", icon: "🔄", title: "Changes" },
};

/** What the shop collects and why. Written from what the site actually does; keep it in step when that changes. The advertising wording appears only while ads are on (lib/ads.ts). */
export default function PrivacyPage() {
  const ads = adSlot() !== null;
  return (
    <LegalPage
      title="Privacy policy"
      updated={longDate(ads ? PAGE_UPDATED.privacyAds : PAGE_UPDATED.privacy)}
      intro={<>TechRight Computers (&ldquo;TechRight&rdquo;, &ldquo;we&rdquo;) runs techrightghana.com, an online shop for laptops and accessories in Ghana. This page explains what we collect when you use the site, why we collect it, and the choices you have.</>}
      badges={["We don't sell your information", ads ? "No ads at checkout or in your account" : "No advertising or tracking cookies", "Your rights under Ghana's Act 843"]}
      toc={Object.values(S).filter((s) => ads || s !== S.ads)}
      waMessage="Hello TechRight Computers, I have a question about my data and privacy."
    >
      <LegalSection {...S.collect}>
        <InfoGrid items={[
          { icon: "👤", title: "Your account", text: "Your name, email address, phone number and password. The password is stored only in a scrambled (hashed) form, never as you typed it." },
          { icon: "🔑", title: "Signing in with Google or Facebook", text: "Your name and email address from that account. We never see your Google or Facebook password, and we never post anything for you." },
          { icon: "📦", title: "Orders", text: "The products you buy, your delivery address and phone number, the payment method you choose, and the order's progress." },
          { icon: "💬", title: "Messages", text: "What you write in the support chat or your account inbox, and the replies from our team or our AI assistant." },
          { icon: "🔔", title: "Alerts and the contact form", text: <>The email address you leave for &ldquo;notify me&rdquo; alerts, and anything you send us through the contact page.</> },
          { icon: "📱", title: "On your device", text: ads
            ? <>Your cart, wishlist and chosen language are saved in your own browser. Our own cookies only keep you signed in and keep the site secure. Google also uses cookies to show ads on some pages: see <a href="#advertising">Advertising and cookies</a>.</>
            : "Your cart, wishlist and chosen language are saved in your own browser. We use cookies only to keep you signed in and to keep the site secure. We don't use advertising or tracking cookies." },
        ]} />
      </LegalSection>

      <LegalSection {...S.use}>
        <ul>
          <li>To run your account, take and deliver your orders, and keep you updated about them.</li>
          <li>To answer your questions in the support chat, through our team or the AI assistant.</li>
          <li>To keep the shop safe, for example by stopping fraud and repeated sign-in attempts.</li>
        </ul>
        <Callout icon="✅">{ads
          ? <>We don&apos;t sell your information, and we never give advertisers your name, contact details, orders or messages.</>
          : <>We don&apos;t sell your information, and we don&apos;t use it for advertising.</>}</Callout>
      </LegalSection>

      {ads && (
        <LegalSection {...S.ads}>
          <p>We show ads from Google AdSense at the bottom of our category and search pages. They are labelled &ldquo;Advertisements&rdquo;, and Google pays us for showing them. We don&apos;t place ads on product, checkout, sign-in, account or order pages.</p>
          <ul>
            <li>Third-party vendors, including Google, use cookies to serve ads based on your earlier visits to this website or other websites.</li>
            <li>Google&apos;s advertising cookies let Google and its partners show you ads based on your visits to this site and other sites on the internet.</li>
            <li>When an ad loads, Google receives your IP address, details about your browser and device, and the address of the page you&apos;re on. On a search page, that includes the words you searched for.</li>
          </ul>
          <p><b>Your choices.</b> You can turn off personalised ads in <a href="https://myadcenter.google.com/" target="_blank" rel="noopener noreferrer">Google&apos;s ad settings</a>, or opt out of other companies&apos; personalised ads at <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener noreferrer">aboutads.info</a>. You&apos;ll still see ads, but they won&apos;t be based on your interests. You can also block or delete cookies in your browser; if you block all of them, you won&apos;t be able to stay signed in.</p>
          <p>Read <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">how Google uses information from sites that use its services</a>.</p>
        </LegalSection>
      )}

      <LegalSection {...S.share}>
        <InfoGrid items={[
          { icon: "🛵", title: "Delivery", text: "The rider or courier bringing your order gets your name, phone number and delivery address." },
          { icon: "💳", title: "Payments", text: "When you pay by Mobile Money or card, the payment provider handles the payment. We don't store card numbers." },
          { icon: "🤖", title: "AI assistant", text: "What you type in the support chat is sent to Google's Gemini service so the assistant can write its reply." },
          { icon: "🎤", title: "Voice search", text: "If you search by voice, your short recording is sent to Khaya AI to turn it into text and translate it. We don't keep the recording." },
          { icon: "🖥️", title: "Hosting", text: "The website and its data are hosted by Hostinger." },
          ...(ads ? [{ icon: "📣", title: "Google AdSense", text: <>Google and its advertising partners collect information through cookies when they show ads. See <a href="#advertising">Advertising and cookies</a>.</> }] : []),
          { icon: "🔗", title: "Google or Facebook", text: "Only when you choose to sign in with them." },
          { icon: "🏛️", title: "The law", text: "When Ghanaian law requires us to." },
        ]} />
      </LegalSection>

      <LegalSection {...S.keep}>
        <dl className="divide-y divide-black/5 overflow-hidden rounded-2xl ring-1 ring-black/5">
          {[
            ["Your account and messages", "Until you delete your account or ask us to."],
            ["Orders", "As long as Ghana's tax and accounting rules require, even after an account is deleted."],
            ["Chats with the assistant when you aren't signed in", "Kept without your name, to improve its answers."],
          ].map(([what, howLong]) => (
            <div key={what} className="grid gap-1 bg-page/50 px-4 py-3.5 sm:grid-cols-[240px_minmax(0,1fr)] sm:gap-4">
              <dt className="font-semibold text-ink">{what}</dt>
              <dd>{howLong}</dd>
            </div>
          ))}
        </dl>
      </LegalSection>

      <LegalSection {...S.rights}>
        <div className="mb-4 grid gap-2.5 sm:grid-cols-3">
          {[["👀", "See what we hold"], ["✏️", "Have it corrected"], ["🗑️", "Have it deleted"]].map(([icon, label]) => (
            <div key={label} className="flex items-center gap-2.5 rounded-2xl bg-brand-light px-4 py-3 text-[14px] font-semibold text-ink ring-1 ring-brand/40"><span aria-hidden className="text-lg">{icon}</span>{label}</div>
          ))}
        </div>
        <p>Under Ghana&apos;s Data Protection Act, 2012 (Act 843), you can ask to see the information we hold about you, have it corrected, or have it deleted. You can change your name and phone number yourself under <Link href="/account/profile">My account</Link>. To delete your data, follow the steps on <Link href="/data-deletion">Delete my data</Link>. If you aren&apos;t happy with how we handle your information, you can also complain to Ghana&apos;s Data Protection Commission.</p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <Link href="/account/profile" className="!no-underline inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold !text-white transition duration-300 hover:-translate-y-0.5 hover:shadow-lg">✏️ Edit my details</Link>
          <Link href="/data-deletion" className="!no-underline inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-semibold !text-ink shadow-lg shadow-brand/30 transition duration-300 hover:-translate-y-0.5">🗑️ Delete my data <span aria-hidden>→</span></Link>
        </div>
      </LegalSection>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
        <LegalSection {...S.children}>
          <p>The shop is meant for adults. If you&apos;re under 18, please shop with a parent or guardian.</p>
        </LegalSection>
        <LegalSection {...S.changes}>
          <p>If we change how we handle your information, we&apos;ll update this page and the date at the top.</p>
        </LegalSection>
      </div>
    </LegalPage>
  );
}
