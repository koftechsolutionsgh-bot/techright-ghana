"use client";
import Link from "next/link";
import { useT } from "./I18n";

const FAQ = [1, 2, 3, 4, 5, 6] as const;
/** Answers that point to a full page: question number → link and the key of its translated label. */
const MORE: Partial<Record<(typeof FAQ)[number], { href: string; key: string }>> = { 4: { href: "/refund-policy", key: "refundTitle" } };

/** Native <details> accordions: keyboard friendly, no JavaScript needed to open or close. */
export default function FaqList() {
  const t = useT();
  return (
    <div className="space-y-2.5">
      {FAQ.map((n) => (
        <details key={n} className="group rounded-card bg-white shadow-card transition open:shadow-lg">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 text-sm font-semibold text-ink marker:hidden [&::-webkit-details-marker]:hidden">
            <span className="min-w-0">{t(`faq${n}q`)}</span>
            <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-light text-lg font-bold leading-none text-ink transition duration-300 group-open:rotate-45 group-open:bg-brand">+</span>
          </summary>
          <p className="animate-[fadeUp_.35s_ease-out_both] px-4 pb-4 text-sm leading-relaxed text-gray-600">{t(`faq${n}a`)}{MORE[n] && <> <Link href={MORE[n].href} className="whitespace-nowrap font-semibold text-brand-dark underline underline-offset-2 hover:text-ink">{t(MORE[n].key)} <span aria-hidden className="inline-block rtl:rotate-180">→</span></Link></>}</p>
        </details>
      ))}
    </div>
  );
}
