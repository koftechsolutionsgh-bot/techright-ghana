import { T } from "./I18n";
import type { Qa } from "@/lib/answers";

/**
 * Questions and answers on a product, category or department page. The answers are in English in every language, like
 * the product names and descriptions. Native <details>, so the text is in the page for search engines while closed.
 */
export default function FaqSection({ items, className = "" }: { items: Qa[]; className?: string }) {
  if (!items.length) return null;
  return (
    <section className={`rounded-card bg-white p-4 shadow-card md:p-6 ${className}`}>
      <h2 className="mb-2 text-lg font-bold text-navy"><T k="faqTitle" /></h2>
      <div lang="en" dir="ltr" className="divide-y">
        {items.map(({ q, a }, i) => (
          <details key={q} open={i === 0} className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3.5 text-sm font-semibold text-ink [&::-webkit-details-marker]:hidden">
              <h3 className="min-w-0">{q}</h3>
              <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-light text-lg font-bold leading-none text-ink transition duration-300 group-open:rotate-45 group-open:bg-brand">+</span>
            </summary>
            <p className="max-w-3xl pb-4 text-sm leading-relaxed text-gray-600">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
