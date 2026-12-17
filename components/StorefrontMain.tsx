"use client";
import { usePathname } from "next/navigation";

/** The storefront's page container. The staff admin has its own layout, so it is left unwrapped there. */
export default function StorefrontMain({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  if (path?.startsWith("/suntech")) return <>{children}</>;
  return <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-4 md:pb-8">{children}</main>;
}
