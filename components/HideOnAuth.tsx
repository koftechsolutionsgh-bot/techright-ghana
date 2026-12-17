"use client";
import { usePathname } from "next/navigation";

/** Sign in / sign up show only the form and the admin has its own layout, so the storefront chrome is left out there. */
export default function HideOnAuth({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return path === "/signin" || path === "/signup" || path?.startsWith("/suntech") ? null : <>{children}</>;
}
