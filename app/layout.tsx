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

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-poppins" });

export const metadata: Metadata = {
  title: "TechRight Ghana — laptops & accessories marketplace",
  description: "Genuine laptops, gaming gear and accessories in Ghana. Pay with MoMo, card or on delivery.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const saved = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale = isLocale(saved) ? saved : DEFAULT_LOCALE;
  const categories = await getMenuCategories();
  return (
    <html lang={locale} dir={dirOf(locale)} className={poppins.variable}>
      <body className="flex min-h-dvh flex-col font-sans antialiased">
        <I18nProvider initial={locale}>
          <AuthProvider>
            <CategoriesProvider categories={categories}>
            <Providers>
              <HideOnAuth><TopStrip /><Header /></HideOnAuth>
              <StorefrontMain>{children}</StorefrontMain>
              <HideOnAuth><Footer /><MenuDrawer /><CartDrawer /><MobileTabBar /><WhatsAppFloat /></HideOnAuth>
              {aiEnabled() && <ChatWidget />}
            </Providers>
            </CategoriesProvider>
          </AuthProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
