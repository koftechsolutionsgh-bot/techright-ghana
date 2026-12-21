import { getCurrentUser } from "@/lib/auth";
import { T } from "@/components/I18n";
import ProfileForm from "@/components/ProfileForm";
import OffersToggle from "@/components/OffersToggle";
import { wantsOffers } from "@/lib/offers";

export default async function ProfilePage() {
  const user = (await getCurrentUser())!;
  return (
    <section className="rounded-card bg-white p-5 shadow-card md:p-6">
      <h1 className="mb-1 text-xl font-bold tracking-tight text-ink"><T k="editProfile" /></h1>
      <div className="mb-5 h-1 w-12 rounded-full bg-brand" />
      <ProfileForm name={user.name} phone={user.phone} email={user.email} />
      <OffersToggle on={await wantsOffers(user.id)} />
    </section>
  );
}
