"use client";
import { useAuth } from "./Auth";
import { useT } from "./I18n";

export default function SignOutButton({ className = "" }: { className?: string }) {
  const { signOut } = useAuth();
  const t = useT();
  return (
    <button onClick={async () => { await signOut(); window.location.href = "/"; }} className={className}>{t("signOut")}</button>
  );
}
