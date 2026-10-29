"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Eye, EyeOff, FacebookF, GoogleG, Lock, Mail, User } from "./Icons";
import { useAuth } from "./Auth";
import { useT } from "./I18n";
import PhoneInput from "./PhoneInput";
import { Logo } from "./Header";
import { isValidPhone } from "@/lib/phone";

const ERRORS: Record<string, string> = {
  email_taken: "errEmailTaken", bad_login: "errBadLogin", weak_password: "errWeakPw", invalid: "errInvalid", rate_limited: "errRate",
  oauth_failed: "errOauth", oauth_denied: "errOauth", oauth_not_set: "errOauthNotSet", oauth_no_email: "errOauthNoEmail",
};

function strength(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
  return pw ? Math.max(1, s) : 0;
}

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());

function Field({ icon, label, msg, delay = 0, children }: { icon: React.ReactNode; label: string; msg?: string; delay?: number; children: React.ReactNode }) {
  return (
    <div className="animate-[fadeUp_.5s_ease-out_both]" style={{ animationDelay: `${delay}ms` }}>
      <label className="block">
        <span className="mb-1.5 block text-[13px] font-medium text-gray-700">{label}</span>
        <span className={`flex items-center gap-2 rounded-xl border bg-white px-3.5 transition focus-within:ring-4 ${msg ? "border-sale focus-within:ring-sale/15" : "border-gray-200 focus-within:border-brand focus-within:ring-brand/20"}`}>
          <span className="text-gray-400">{icon}</span>
          {children}
        </span>
      </label>
      {msg && <p role="alert" className="mt-1 text-[12px] text-sale">{msg}</p>}
    </div>
  );
}
const input = "w-full bg-transparent py-3 text-sm outline-none placeholder:text-gray-400";

export default function AuthForm({ mode, next = "/", error = "", reason = "" }: { mode: "signin" | "signup"; next?: string; error?: string; reason?: string }) {
  const t = useT();
  const router = useRouter();
  const { user, setUser } = useAuth();
  const up = mode === "signup";
  const [f, setF] = useState({ name: "", phone: "", email: "", password: "", confirm: "" });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [tried, setTried] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState(error && ERRORS[error] ? t(ERRORS[error]) : "");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const blur = (k: string) => () => setTouched((x) => ({ ...x, [k]: true }));
  const score = strength(f.password);

  const rules = { len: f.password.length >= 8, letter: /[A-Za-z]/.test(f.password), num: /\d/.test(f.password) };
  // Sign up needs every field to be valid; sign in only needs an email and a password.
  const problems: Record<string, string> = {};
  if (up && f.name.trim().split(/\s+/).filter(Boolean).length < 2) problems.name = t("errName");
  if (up && !isValidPhone(f.phone)) problems.phone = t("errPhone");
  if (!emailOk(f.email)) problems.email = t("errEmail");
  if (up ? !(rules.len && rules.letter && rules.num) : !f.password) problems.password = up ? t("errWeakPw") : t("errBadLogin");
  if (up && (!f.confirm || f.confirm !== f.password)) problems.confirm = t("pwMismatch");
  const show = (k: string) => ((touched[k] || tried) && problems[k]) || undefined;

  // Already signed in (or just signed in): go where the visitor was heading.
  useEffect(() => { if (user) router.replace(next); }, [user, next, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setTried(true);
    if (Object.keys(problems).length) {
      setErr(t("completeAll"));
      setTimeout(() => document.querySelector<HTMLInputElement>("form [aria-invalid='true']")?.focus(), 0);
      return;
    }
    setBusy(true);
    const res = await fetch(`/api/auth/${mode}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(up ? { name: f.name, phone: f.phone, email: f.email, password: f.password } : { email: f.email, password: f.password }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) return setErr(t(ERRORS[data?.error] ?? "errInvalid"));
    setUser(data.user);
  }

  const qs = next !== "/" ? `?next=${encodeURIComponent(next)}${reason ? `&reason=${reason}` : ""}` : "";
  return (
    <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-[460px] flex-col justify-center py-4">
      <div className="mb-5 flex justify-center"><Logo tone="dark" /></div>
      <div className="min-w-0 animate-[fadeUp_.6s_ease-out_both] rounded-[28px] bg-white p-5 shadow-xl ring-1 ring-black/5 min-[400px]:p-6 sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight text-ink">{up ? t("createAccount") : t("welcomeBack")}</h1>
        <p className="mt-1 text-sm text-gray-500">{up ? t("signUpSub") : t("signInSub")}</p>

        {reason === "checkout" && (
          <p className="mt-5 flex items-start gap-2 rounded-xl bg-brand-light px-3.5 py-3 text-[13px] text-ink">
            <span aria-hidden>🛒</span>{t("signInToCheckout")}
          </p>
        )}
        <div className="mt-6 grid gap-3">
          {([
            ["google", GoogleG, "continueGoogle", "border border-gray-200 bg-white text-ink shadow-sm hover:shadow-xl hover:shadow-black/10", "bg-gradient-to-r from-transparent via-brand/30 to-transparent"],
            ["facebook", FacebookF, "continueFacebook", "bg-[#1877F2] text-white shadow-md shadow-[#1877F2]/30 hover:shadow-xl hover:shadow-[#1877F2]/40", "bg-gradient-to-r from-transparent via-white/40 to-transparent"],
          ] as const).map(([p, Icon, k, skin, shine], n) => (
            <a
              key={p}
              href={`/api/auth/oauth/${p}?next=${encodeURIComponent(next)}`}
              style={{ animationDelay: `${n * 90}ms` }}
              className={`group relative flex w-full animate-[fadeUp_.5s_ease-out_both] items-center gap-2.5 overflow-hidden rounded-full py-2 ps-2 pe-3 text-[13px] font-semibold min-[400px]:gap-3 min-[400px]:pe-5 min-[400px]:text-[14px] transition duration-300 hover:-translate-y-1 active:translate-y-0 active:scale-[.97] ${skin}`}
            >
              {/* a soft light sweeps across now and then, and again on hover */}
              <span aria-hidden className={`pointer-events-none absolute inset-y-0 -start-1/2 w-1/3 -skew-x-12 animate-[shine_5s_ease-in-out_infinite] ${shine}`} style={{ animationDelay: `${n * 1.2 + 1}s` }} />
              <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white shadow-md ring-1 ring-black/5 transition duration-500 group-hover:rotate-[360deg] group-hover:scale-110">
                <Icon className="h-6 w-6" />
              </span>
              <span className="relative min-w-0 flex-1 text-center">{t(k)}</span>
              <span aria-hidden className="relative hidden h-7 w-7 shrink-0 place-items-center min-[400px]:grid rounded-full bg-black/5 text-base transition duration-300 group-hover:translate-x-1 group-hover:bg-brand group-hover:text-ink rtl:rotate-180 rtl:group-hover:-translate-x-1">→</span>
            </a>
          ))}
        </div>
        <div className="my-5 flex items-center gap-3 text-[12px] text-gray-400"><span className="h-px flex-1 bg-gray-200" />{t("orWithEmail")}<span className="h-px flex-1 bg-gray-200" /></div>

        <form onSubmit={submit} className="space-y-4" noValidate>
          {up && (
            <>
              <Field icon={<User className="h-5 w-5" />} label={`${t("fullName")} *`} msg={show("name")} delay={60}>
                <input required autoComplete="name" value={f.name} onChange={set("name")} onBlur={blur("name")} aria-invalid={!!show("name")} className={input} placeholder="Ama Mensah" />
              </Field>
              <div className="animate-[fadeUp_.5s_ease-out_both]" style={{ animationDelay: "120ms" }}>
                <label className="mb-1.5 block text-[13px] font-medium text-gray-700" htmlFor="su-phone">{t("phone")} *</label>
                <PhoneInput id="su-phone" value={f.phone} onChange={(v) => setF((x) => ({ ...x, phone: v }))} onBlur={blur("phone")} invalid={!!show("phone")} />
                {show("phone") && <p role="alert" className="mt-1 text-[12px] text-sale">{show("phone")}</p>}
              </div>
            </>
          )}
          <Field icon={<Mail />} label={`${t("email")}${up ? " *" : ""}`} msg={show("email")} delay={up ? 180 : 60}>
            <input required type="email" autoComplete="email" value={f.email} onChange={set("email")} onBlur={blur("email")} aria-invalid={!!show("email")} className={input} placeholder="you@example.com" />
          </Field>
          <div>
            <Field icon={<Lock />} label={`${t("password")}${up ? " *" : ""}`} msg={show("password")} delay={up ? 240 : 120}>
              <input required type={showPw ? "text" : "password"} autoComplete={up ? "new-password" : "current-password"} value={f.password} onChange={set("password")} onBlur={blur("password")} aria-invalid={!!show("password")} className={input} placeholder="••••••••" />
              <button type="button" onClick={() => setShowPw(!showPw)} aria-label={showPw ? t("hide") : t("show")} className="text-gray-400 hover:text-ink">
                {showPw ? <EyeOff /> : <Eye />}
              </button>
            </Field>
            {up && (
              <div className="mt-2">
                <div className="flex gap-1" aria-hidden>
                  {[1, 2, 3, 4].map((n) => (
                    <span key={n} className={`h-1.5 flex-1 rounded-full transition ${score >= n ? (score <= 1 ? "bg-sale" : score <= 2 ? "bg-brand" : "bg-green-500") : "bg-gray-200"}`} />
                  ))}
                </div>
                <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
                  {([["len", "pwRuleLen"], ["letter", "pwRuleLetter"], ["num", "pwRuleNumber"]] as const).map(([k, label]) => (
                    <li key={k} className={`flex items-center gap-1 transition ${rules[k] ? "text-green-600" : "text-gray-400"}`}>
                      <span className={`grid h-3.5 w-3.5 place-items-center rounded-full ${rules[k] ? "bg-green-500 text-white" : "bg-gray-200"}`}>{rules[k] && <Check className="h-2.5 w-2.5" />}</span>
                      {t(label)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          {up && (
            <Field icon={<Lock />} label={`${t("confirmPassword")} *`} msg={show("confirm")} delay={300}>
              <input required type={showPw ? "text" : "password"} autoComplete="new-password" value={f.confirm} onChange={set("confirm")} onBlur={blur("confirm")} aria-invalid={!!show("confirm")} className={input} placeholder="••••••••" />
              {f.confirm && f.confirm === f.password && <span className="text-green-500"><Check /></span>}
            </Field>
          )}

          {err && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-[13px] text-sale">{err}</p>}

          <button disabled={busy} className="w-full rounded-full bg-brand py-3 text-sm font-bold text-ink shadow-lg shadow-brand/30 transition hover:bg-brand-dark hover:text-white active:scale-[.99] disabled:opacity-60">
            {busy ? (up ? t("creating") : t("signingIn")) : up ? t("signUp") : t("signIn")}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-600">
          {up ? t("haveAccount") : t("newHere")}{" "}
          <Link href={`${up ? "/signin" : "/signup"}${qs}`} className="font-semibold text-ink underline decoration-brand decoration-2 underline-offset-4">{up ? t("signIn") : t("signUp")}</Link>
        </p>
        <p className="mt-3 text-center"><Link href="/" className="text-[13px] text-gray-500 hover:text-ink">{t("continueGuest")} →</Link></p>
      </div>
    </div>
  );
}
