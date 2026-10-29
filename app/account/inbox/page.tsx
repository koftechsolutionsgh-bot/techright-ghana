import { getCurrentUser } from "@/lib/auth";
import { listMessages } from "@/lib/inbox";
import InboxClient from "@/components/InboxClient";

export default async function InboxPage() {
  const user = (await getCurrentUser())!; // the account layout has already required sign-in
  return <InboxClient initial={await listMessages(user.id)} />;
}
