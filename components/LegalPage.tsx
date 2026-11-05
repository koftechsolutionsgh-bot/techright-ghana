import Reveal from "./Reveal";
import LegalToc, { type TocItem } from "./LegalToc";
import WhatsAppIcon from "./WhatsAppIcon";
import { CONTACT } from "@/lib/contactInfo";
import { whatsappLink } from "@/lib/whatsapp";

/**
 * Frame for the privacy, data-deletion, refund and terms pages, styled like the contact page. Their wording is English only (like
 * receipts), because legal text shouldn't be guessed into the other languages; the links to them in the footer are translated.
 */
export default function LegalPage({ title, intro, updated, badges, toc, waMessage, children, eyebrow = "🔒 Your data, your rights", helpTitle = "Questions about your data?", helpText = "Talk to a real person at TechRight. We're happy to help." }: {
  title: string; intro: React.ReactNode; updated: string; badges: string[]; toc: TocItem[];
  /** Pre-filled WhatsApp message for the "Questions?" panel. Staff read WhatsApp in English. */
  waMessage: string; children: React.ReactNode;
  /** The small label above the title, and the heading and line of the help panel at the bottom. */
  eyebrow?: string; helpTitle?: string; helpText?: string;
}) {
  return (
    <div lang="en" dir="ltr" className="space-y-4">
      <section className="relative overflow-hidden rounded-[28px] bg-ink p-6 text-white md:p-10">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 animate-glow rounded-full bg-brand opacity-30 blur-[80px]" />
        <p className="relative inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[12px] font-semibold text-brand">{eyebrow}</p>
        <h1 className="relative mt-3 text-3xl font-bold tracking-tight md:text-4xl">{title}</h1>
        <p className="relative mt-2 max-w-2xl text-sm leading-relaxed text-white/70 md:text-base">{intro}</p>
        <div className="relative mt-5 flex flex-wrap gap-2 text-[12px] font-semibold">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">📅 Last updated {updated}</span>
          {badges.map((b) => <span key={b} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5"><span className="text-brand">✓</span>{b}</span>)}
        </div>
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="min-w-0 lg:sticky lg:top-28 lg:self-start">
          <LegalToc items={toc} />
        </aside>
        <div className="min-w-0 space-y-4">
          {children}
          <Reveal className="min-w-0">
            <section className="relative overflow-hidden rounded-[28px] bg-ink p-6 text-white md:p-8">
              <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 animate-glow rounded-full bg-brand opacity-25 blur-[80px]" />
              <h2 className="relative text-xl font-bold tracking-tight md:text-2xl">{helpTitle}</h2>
              <p className="relative mt-1 text-sm text-white/70">{helpText}</p>
              <div className="relative mt-5 grid gap-2.5 sm:grid-cols-3">
                <a href={`mailto:${CONTACT.email}`} className="group flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/10 transition duration-300 hover:-translate-y-0.5 hover:bg-brand hover:text-ink">
                  <span aria-hidden className="text-xl">✉️</span><span className="min-w-0"><b className="block text-sm">Email us</b><span className="block truncate text-[12px] opacity-70">{CONTACT.email}</span></span>
                </a>
                <a href={whatsappLink(waMessage)} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/10 transition duration-300 hover:-translate-y-0.5 hover:bg-[#25D366]">
                  <WhatsAppIcon className="h-6 w-6 shrink-0 text-[#25D366] transition group-hover:text-white" /><span className="min-w-0"><b className="block text-sm">WhatsApp</b><span className="block text-[12px] opacity-70">Tap to chat</span></span>
                </a>
                <a href={`tel:${CONTACT.phoneLocal}`} className="group flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/10 transition duration-300 hover:-translate-y-0.5 hover:bg-brand hover:text-ink">
                  <span aria-hidden className="text-xl">📞</span><span className="min-w-0"><b className="block text-sm">Call us</b><span className="block text-[12px] opacity-70">{CONTACT.phoneDisplay}</span></span>
                </a>
              </div>
            </section>
          </Reveal>
        </div>
      </div>
    </div>
  );
}

/** Text styles inside a section card: links, bold words, paragraphs and lists with yellow dots. */
const prose = "text-[15px] leading-7 text-gray-600 [&_a]:font-semibold [&_a]:text-brand-dark [&_a]:underline [&_a]:underline-offset-2 [&_a:hover]:text-ink [&_b]:font-semibold [&_b]:text-ink [&_p+p]:mt-3 [&_p+ul]:mt-3 [&_ul+p]:mt-3 [&_ul]:space-y-2 [&_ul>li]:relative [&_ul>li]:ps-5 [&_ul>li]:before:absolute [&_ul>li]:before:start-0 [&_ul>li]:before:top-[0.7em] [&_ul>li]:before:h-1.5 [&_ul>li]:before:w-1.5 [&_ul>li]:before:rounded-full [&_ul>li]:before:bg-brand [&_ul>li]:before:content-['']";

/** One white card with an icon, a heading and the yellow bar, like the sections on the contact page. */
export function LegalSection({ id, icon, title, children }: TocItem & { children: React.ReactNode }) {
  return (
    <Reveal className="min-w-0">
      <section id={id} className="scroll-mt-36 rounded-card bg-white p-5 shadow-card md:p-7">
        <div className="flex items-center gap-3">
          <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-light text-lg ring-1 ring-brand/40">{icon}</span>
          <h2 className="text-xl font-bold tracking-tight text-ink">{title}</h2>
        </div>
        <div className="mb-4 ms-14 mt-1 h-1 w-12 rounded-full bg-brand" />
        <div className={prose}>{children}</div>
      </section>
    </Reveal>
  );
}

/** A grid of small tiles: icon, bold label and a line of text. */
export function InfoGrid({ items }: { items: { icon: string; title: string; text: React.ReactNode }[] }) {
  return (
    <div className="grid gap-2.5 sm:grid-cols-2">
      {items.map((i) => (
        <div key={i.title} className="flex gap-3 rounded-2xl bg-page/70 p-4 ring-1 ring-black/5 transition duration-300 hover:-translate-y-0.5 hover:bg-white hover:shadow-lg">
          <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-lg shadow-card ring-1 ring-black/5">{i.icon}</span>
          <div className="min-w-0 text-[14px] leading-6"><b className="block text-ink">{i.title}</b><span className="text-gray-600">{i.text}</span></div>
        </div>
      ))}
    </div>
  );
}

/** Numbered steps joined by a line, e.g. how to ask for something. A step without a body shows its title alone. */
export function Steps({ items }: { items: { title: React.ReactNode; body?: React.ReactNode }[] }) {
  return (
    <ol className="relative space-y-6">
      {items.map((s, i) => (
        <li key={i} className="relative flex gap-4">
          {i < items.length - 1 && <span aria-hidden className="absolute start-[18px] top-11 -bottom-6 w-0.5 bg-brand/40" />}
          <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold text-ink ring-4 ring-brand-light">{i + 1}</span>
          <div className="min-w-0 pt-1">
            <b className="block text-[16px]">{s.title}</b>
            {s.body && <div className="mt-1">{s.body}</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** A list where every line carries a green ✓ (what applies) or a red ✕ (what doesn't). */
export function MarkList({ tone, items }: { tone: "yes" | "no"; items: React.ReactNode[] }) {
  return (
    <ul className="!mt-3 !space-y-2.5 [&>li]:!ps-0 [&>li]:before:!hidden">
      {items.map((item, i) => (
        <li key={i} className={`flex items-start gap-3 rounded-2xl px-4 py-3 text-[14px] font-medium leading-6 text-ink ring-1 ${tone === "yes" ? "bg-green-50/60 ring-green-200" : "bg-sale/5 ring-sale/20"}`}>
          <span aria-hidden className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold ${tone === "yes" ? "bg-green-100 text-green-700" : "bg-sale/10 text-sale"}`}>{tone === "yes" ? "✓" : "✕"}</span>
          <span className="min-w-0">{item}</span>
        </li>
      ))}
    </ul>
  );
}

/** A highlighted line: "good" is green (a promise), "note" is yellow (something to know). */
export function Callout({ tone = "good", icon, children }: { tone?: "good" | "note"; icon: string; children: React.ReactNode }) {
  return (
    <div className={`mt-4 flex items-start gap-3 rounded-2xl p-4 text-[14px] font-medium leading-6 ring-1 ${tone === "good" ? "bg-green-50 text-green-900 ring-green-200" : "bg-brand-light text-ink ring-brand/40"}`}>
      <span aria-hidden className="text-lg leading-6">{icon}</span><div className="min-w-0">{children}</div>
    </div>
  );
}
