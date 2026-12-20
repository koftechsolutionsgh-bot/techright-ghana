export type ArtKind =
  | "laptop" | "gaming" | "headphones" | "keyboard" | "ssd" | "backpack" | "monitor"
  | "mouse" | "webcam" | "charger" | "dock" | "stand" | "tablet" | "giftcard" | "desktop" | "printer" | "box";

/** Low-stock alert level for products that don't set their own: alert only when sold out. */
export const LOW_STOCK_DEFAULT = 0;

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  price: number;
  oldPrice: number;
  rating: number;
  reviews: number;
  left: number;
  stockTotal: number;
  flash: boolean;
  tags: string[];
  art: ArtKind;
  color: string;
  description: string;
  specs: Record<string, string>;
  /** Photo URLs under /products, filled in automatically by lib/db.ts. */
  images?: string[];
  /** Low-stock alert level; staff can change it in the admin. Defaults to LOW_STOCK_DEFAULT. */
  lowStockThreshold?: number;
  /** Transparent-background picture for the home-page hero (public/products/hero/<slug>.png), when one exists. */
  heroImage?: string;
}

export interface CartItem {
  id: string;
  slug: string;
  name: string;
  price: number;
  art: ArtKind;
  color: string;
  image?: string;
  qty: number;
}

export interface OrderInput {
  items: { id: string; qty: number }[];
  customer: { name: string; phone: string; email?: string; address: string; city: string };
  payment:
    | { method: "momo"; network: "MTN MoMo" | "Telecel Cash" | "AT Money"; number: string }
    | { method: "card"; last4: string; brand: string }
    | { method: "pod" }
    /**
     * Paid online through Paystack (Mobile Money or card on Paystack's own page). The customer only sends the method;
     * the server fills in the latest Paystack reference, and the channel and a readable label once Paystack confirms.
     */
    | { method: "paystack"; reference?: string; channel?: string; detail?: string };
  /** A Spin & Win reward to use on this order (mobile app). Checked and priced on the server (lib/spin.ts). */
  rewardId?: string;
}
