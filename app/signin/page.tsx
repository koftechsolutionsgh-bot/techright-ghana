import AuthForm from "@/components/AuthForm";

type Props = { searchParams: Promise<{ next?: string | string[]; error?: string | string[]; reason?: string | string[] }> };

export default async function SignInPage({ searchParams }: Props) {
  const sp = await searchParams;
  const raw = sp.next;
  const reason = Array.isArray(sp.reason) ? sp.reason[0] : sp.reason;
  const error = Array.isArray(sp.error) ? sp.error[0] : sp.error;
  const n = Array.isArray(raw) ? raw[0] : raw;
  // Only allow same-site relative redirects.
  const next = n && n.startsWith("/") && !n.startsWith("//") ? n : "/";
  return <AuthForm mode="signin" next={next} error={error} reason={reason} />;
}
