"use client";
import { useT } from "./I18n";

const FAQ = [1, 2, 3, 4, 5, 6] as const;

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
          <p className="animate-[fadeUp_.35s_ease-out_both] px-4 pb-4 text-sm leading-relaxed text-gray-600">{t(`faq${n}a`)}</p>
        </details>
      ))}
    </div>
  );
}
