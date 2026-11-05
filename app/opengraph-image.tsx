import { ImageResponse } from "next/og";

/** The picture shown when a link to the shop is shared (WhatsApp, Facebook, X). Product pages use their own photo. */
export const alt = "TechRight Ghana – Laptops, Computers & Accessories in Accra";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, color: "white", backgroundColor: "#2F333B", backgroundImage: "radial-gradient(circle at 88% 12%, rgba(255,193,7,0.38), rgba(47,51,59,0) 46%)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ display: "flex", background: "#FFC107", color: "#2F333B", fontSize: 44, fontWeight: 800, padding: "10px 24px", borderRadius: 18 }}>TechRight</div>
          <div style={{ display: "flex", fontSize: 30, color: "#FFC107" }}>Technology Done Right</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 70, fontWeight: 800, lineHeight: 1.1 }}>Genuine laptops, computers &amp; accessories in Accra</div>
          <div style={{ display: "flex", fontSize: 34, marginTop: 26, color: "rgba(255,255,255,0.78)" }}>HP · Dell · Lenovo · Apple · Printers · Toners · UPS</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, color: "rgba(255,255,255,0.82)" }}>
          <span>Kokomlemle, Near City Light, Accra</span>
          <span>Pay on delivery · techrightghana.com</span>
        </div>
      </div>
    ),
    size,
  );
}
