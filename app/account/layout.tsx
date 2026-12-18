import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import AccountNav from "@/components/AccountNav";

// Shared frame for every dashboard screen: the menu on the left, the chosen screen on the right.
export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/signin?next=/account");
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[250px_minmax(0,1fr)]">
      <AccountNav name={user.name} email={user.email} avatarUrl={user.avatarUrl} />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
