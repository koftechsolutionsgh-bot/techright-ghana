"use client";
import WhatsAppIcon from "./WhatsAppIcon";
import { whatsappLink } from "@/lib/whatsapp";
import { useT } from "./I18n";

/** Round floating WhatsApp button, bottom-right on every page. */
export default function WhatsAppFloat() {
  const t = useT();
  return (
    <a
      href={whatsappLink("Hello TechRight Computers, I need help with an order.")}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("chatWhatsApp")}
      title={t("chatWhatsApp")}
      className="group fixed bottom-20 end-4 md:bottom-5 md:end-5 z-30 grid h-12 w-12 place-items-center md:h-14 md:w-14 rounded-full bg-[#25D366] text-white shadow-lg ring-4 ring-white transition hover:scale-110 active:scale-95"
    >
      <span className="absolute inset-0 -z-10 animate-ping rounded-full bg-[#25D366] opacity-30" />
      <WhatsAppIcon className="h-7 w-7 md:h-8 md:w-8" />
      <span className="pointer-events-none absolute end-16 hidden whitespace-nowrap rounded-lg bg-ink px-3 py-1.5 text-xs font-medium opacity-0 transition group-hover:opacity-100 md:block">{t("chatWhatsApp")}</span>
    </a>
  );
}
