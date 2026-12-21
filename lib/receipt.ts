import "server-only";
import path from "path";
import PDFDocument from "pdfkit";
import type { Order } from "./db";
import { formatIntl } from "./phone";

// Helvetica has no cedi sign, so amounts print as "GHS".
const money = (n: number) => `GHS ${n.toLocaleString("en-GH")}`;
const date = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

function paymentLabel(p: Order["payment"]) {
  if (p.method === "momo") { const n = p.number.replace(/\s/g, ""); return `${p.network} (${n.slice(0, 4)}•••${n.slice(-3)})`; }
  if (p.method === "card") return `${p.brand} card ending ${p.last4}`;
  if (p.method === "paystack") return `Paystack${p.detail ? `: ${p.detail}` : ""}`;
  return "Pay on delivery";
}

/** Renders a PDF receipt for a paid order and resolves with the file bytes. */
export function buildReceipt(o: Order): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50, info: { Title: `Receipt ${o.id}`, Author: "TechRight Computers" } });
    const chunks: Buffer[] = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const ink = "#2F333B", muted = "#6b7280", yellow = "#FFC107";
    const left = 50, right = doc.page.width - 50, width = right - left;

    try { doc.image(path.join(process.cwd(), "public", "logo-mark.png"), left, 45, { height: 56 }); } catch {}
    doc.fillColor(ink).font("Helvetica-Bold").fontSize(18).text("TechRight Computers", left + 70, 52);
    doc.font("Helvetica").fontSize(9).fillColor(muted).text("Ghana's laptop & accessories marketplace", left + 70, 74).text("+233 24 098 6467", left + 70, 86);
    doc.font("Helvetica-Bold").fontSize(22).fillColor(ink).text("RECEIPT", left, 52, { width, align: "right" });
    doc.rect(left, 115, width, 3).fill(yellow);

    let y = 135;
    const kv = (label: string, value: string, x: number, yy: number, w = 240) => {
      doc.font("Helvetica").fontSize(8).fillColor(muted).text(label.toUpperCase(), x, yy, { width: w });
      doc.font("Helvetica-Bold").fontSize(10).fillColor(ink).text(value, x, yy + 11, { width: w });
    };
    kv("Receipt / order no.", o.id, left, y);
    kv("Date paid", date(o.paidAt ?? o.createdAt), left + 270, y);
    y += 40;
    kv("Tracking number", o.trackingNumber, left, y);
    kv("Payment method", paymentLabel(o.payment), left + 270, y);
    y += 40;
    if (o.paymentRef) {
      kv(o.payment.method === "momo" ? "MoMo transaction ID" : o.payment.method === "paystack" ? "Paystack reference" : "Payment reference", o.paymentRef, left, y);
      y += 40;
    }
    kv("Billed to", `${o.customer.name}\n${formatIntl(o.customer.phone)}`, left, y);
    kv("Delivery address", `${o.customer.address}\n${o.customer.city}`, left + 270, y);
    y += 62;

    // Items table
    doc.rect(left, y, width, 22).fill(ink);
    doc.font("Helvetica-Bold").fontSize(9).fillColor("#ffffff");
    doc.text("ITEM", left + 10, y + 7, { width: 280 }).text("QTY", left + 300, y + 7, { width: 40, align: "right" }).text("PRICE", left + 345, y + 7, { width: 70, align: "right" }).text("AMOUNT", left + 420, y + 7, { width: 75, align: "right" });
    y += 22;
    doc.font("Helvetica").fontSize(10).fillColor(ink);
    for (const l of o.lines) {
      const h = Math.max(24, doc.heightOfString(l.name, { width: 280 }) + 12);
      if (y + h > doc.page.height - 160) { doc.addPage(); y = 60; }
      doc.fillColor(ink).text(l.name, left + 10, y + 7, { width: 280 });
      doc.text(String(l.qty), left + 300, y + 7, { width: 40, align: "right" }).text(money(l.price), left + 345, y + 7, { width: 70, align: "right" }).text(money(l.price * l.qty), left + 420, y + 7, { width: 75, align: "right" });
      y += h;
      doc.moveTo(left, y).lineTo(right, y).lineWidth(0.5).strokeColor("#e5e7eb").stroke();
    }

    y += 14;
    const total = (label: string, value: string, bold = false) => {
      doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(bold ? 13 : 10).fillColor(ink).text(label, left + 300, y, { width: 110 }).text(value, left + 400, y, { width: 95, align: "right" });
      y += bold ? 24 : 18;
    };
    total("Subtotal", money(o.subtotal));
    if (o.discount) total(`Spin & Win ${o.discount.percent}% off`, `-${money(o.discount.amount)}`);
    total("Delivery", o.delivery ? money(o.delivery) : "Available at a fee");
    doc.moveTo(left + 300, y).lineTo(right, y).lineWidth(1).strokeColor(yellow).stroke();
    y += 8;
    total("Total paid", money(o.total), true);

    if (o.testPayment) {
      y += 6;
      doc.roundedRect(left, y, width, 30, 6).fill("#FFF6D6");
      doc.font("Helvetica-Bold").fontSize(9).fillColor(ink).text("TEST PAYMENT: this receipt was generated in test mode. No money was charged.", left + 12, y + 10, { width: width - 24 });
      y += 40;
    }

    // Payment terms (wording supplied by the shop).
    y += 8;
    if (y > doc.page.height - 230) { doc.addPage(); y = 60; }
    doc.font("Helvetica-Bold").fontSize(10).fillColor(ink).text("PAYMENT TERMS", left, y);
    y += 16;
    doc.font("Helvetica").fontSize(9).fillColor(ink);
    doc.text("WE ACCEPT PAYMENT VIA CASH, BANK TRANSFER AND MOBILE MONEY.", left, y, { width });
    y = doc.y + 6;
    for (const line of [
      "ITEMS WILL BE GIVEN OUT ONLY WHEN CHEQUE CLEARS OR PAYMENT IS CONFIRMED.",
      "WARRANTY: ONE MONTH WARRANTY. IT COVERS HDD/SSD AND MEMORY ONLY.",
      "FOR FURTHER ENQUIRIES, PLEASE CALL OR WHATSAPP: 0240986467.",
    ]) {
      doc.text("\u2022", left + 4, y, { width: 10 });
      doc.text(line, left + 18, y, { width: width - 18 });
      y = doc.y + 4;
    }

    doc.font("Helvetica").fontSize(9).fillColor(muted).text("Thank you for shopping with TechRight Computers.", left, doc.page.height - 80, { width, align: "center" });
    doc.end();
  });
}
