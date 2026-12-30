import { formatGHS } from "./format";
import { formatIntl } from "./phone";

// International format, digits only. Override with NEXT_PUBLIC_WHATSAPP_NUMBER.
export const WHATSAPP_NUMBER = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "233240986467";

export const whatsappLink = (message: string) =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

/** Koftech Solutions, who built the site: the footer credit opens a chat with them, not with the shop. */
export const DEVELOPER_WHATSAPP = `https://wa.me/233201926578?text=${encodeURIComponent("Hello Koftech Solutions, I saw your work on the TechRight Ghana website and I'd like to talk about a project.")}`;

interface Line { name: string; price: number; qty: number }

export function cartMessage(lines: Line[], customer?: { name?: string; phone?: string; address?: string; city?: string }) {
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const rows = lines.map((l) => `• ${l.qty} × ${l.name} — ${formatGHS(l.price * l.qty)}`).join("\n");
  const who = [customer?.name && `Name: ${customer.name}`, customer?.phone && `Phone: ${formatIntl(customer.phone)}`, customer?.address && `Address: ${[customer.address, customer.city].filter(Boolean).join(", ")}`].filter(Boolean).join("\n");
  return `Hello TechRight Computers, I'd like to order:\n\n${rows}\n\nTotal: ${formatGHS(total)}${who ? `\n\n${who}` : ""}`;
}

export const productMessage = (name: string, price: number, qty: number, url: string) =>
  `Hello TechRight Computers, I'm interested in ${qty} × ${name} (${formatGHS(price)}).\n${url}`;
