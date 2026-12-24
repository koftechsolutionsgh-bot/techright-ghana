import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import { cookies } from "next/headers";
import { I18nProvider } from "@/components/I18n";
import { AuthProvider } from "@/components/Auth";
import { DEFAULT_LOCALE, LOCALE_COOKIE, dirOf, isLocale } from "@/lib/i18n";
import Providers from "@/components/Providers";
import TopStrip from "@/components/TopStrip";
import Header from "@/components/Header";
import CartDrawer from "@/components/CartDrawer";
import Footer from "@/components/Footer";
import WhatsAppFloat from "@/components/WhatsAppFloat";
import ChatWidget from "@/components/ChatWidget";
import { aiEnabled } from "@/lib/ai/provider";
import MenuDrawer from "@/components/MenuDrawer";
import MobileTabBar from "@/components/MobileTabBar";
import HideOnAuth from "@/components/HideOnAuth";
import StorefrontMain from "@/components/StorefrontMain";
import { CategoriesProvider } from "@/components/CategoriesProvider";
import { getMenuCategories } from "@/lib/categoryStore";
import JsonLd from "@/components/JsonLd";
import AgentTools from "@/components/AgentTools";
import { paystackEnabled } from "@/lib/paystack";
import { BRAND, storeLd, websiteLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/siteUrl";
import { festiveNow } from "@/lib/festive";
import { khayaEnabled } from "@/lib/khaya";

// Google Search Console ownership check (the "HTML tag" method): Google reads it from the home page's <head>, so it is
// public by design. Setting GOOGLE_SITE_VERIFICATION on the server replaces it, e.g. after re-verifying with a new code.
const GOOGLE_SITE_VERIFICATION = process.env.GOOGLE_SITE_VERIFICATION?.trim() || "I0tWNr8vZAXi2Dc9hszzbumpxlKdaELLibgCHeNYVkc";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-poppins" });

// Each page sets its own title, description and canonical address; these are the defaults and the shared settings.
// No canonical here: a layout's canonical would be inherited by every page that doesn't set its own.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "TechRight Ghana – Laptops, Computers & Accessories in Accra", template: `%s | ${BRAND}` },
  description: "Buy genuine HP, Dell, Lenovo and Apple laptops, desktops, printers, toners, UPS and accessories at TechRight Computers, Kokomlemle, Accra. Official warranty, fast delivery and pay on delivery in Ghana.",
  applicationName: BRAND,
  keywords: ["laptops in Ghana", "laptop prices in Ghana", "buy laptop Accra", "HP laptops Ghana", "Dell laptops Ghana", "Lenovo ThinkPad Ghana", "computer shop Accra", "Kokomlemle", "printers and toners Ghana", "UPS Ghana", "TechRight Computers"],
  openGraph: { type: "website", siteName: BRAND, locale: "en_GH" },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  verification: { google: GOOGLE_SITE_VERIFICATION },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const saved = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale = isLocale(saved) ? saved : DEFAULT_LOCALE;
  const categories = await getMenuCategories();
  const festive = festiveNow();
  return (
    <html lang={locale} dir={dirOf(locale)} className={poppins.variable}>
      <body className="flex min-h-dvh flex-col font-sans antialiased">
        <JsonLd data={[storeLd(paystackEnabled()), websiteLd()]} />
        <I18nProvider initial={locale}>
          <AuthProvider>
            <CategoriesProvider categories={categories}>
            <Providers>
              <HideOnAuth><TopStrip /><Header festive={festive?.season ?? null} voice={khayaEnabled()} /></HideOnAuth>
              <StorefrontMain>{children}</StorefrontMain>
              <HideOnAuth><Footer online={paystackEnabled()} /><MenuDrawer /><CartDrawer /><MobileTabBar /><WhatsAppFloat /></HideOnAuth>
              {aiEnabled() && <ChatWidget />}
              <AgentTools />
            </Providers>
            </CategoriesProvider>
          </AuthProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
