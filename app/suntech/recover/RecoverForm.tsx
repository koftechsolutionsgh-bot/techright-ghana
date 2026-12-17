"use client";
import { useActionState } from "react";
import { recoverAction, type RecoverState } from "../auth-actions";
import { Notice, btn, input, label } from "@/components/admin/ui";

/** After a mistake the name and email stay filled in; the password and the key are typed again. */
export function RecoverForm() {
  const [state, action, pending] = useActionState<RecoverState, FormData>(recoverAction, null);
  return (
    <form key={state?.n ?? 0} action={action} className="space-y-4">
      <Notice err={state?.error} />
      <div><label className={label} htmlFor="name">Your name</label><input id="name" name="name" required minLength={2} maxLength={60} defaultValue={state?.name} className={input} autoComplete="name" /></div>
      <div><label className={label} htmlFor="email">Email</label><input id="email" name="email" type="email" required defaultValue={state?.email} className={input} autoComplete="username" /></div>
      <div><label className={label} htmlFor="password">New password</label><input id="password" name="password" type="password" required minLength={10} className={input} autoComplete="new-password" /><p className="mt-1 text-[12px] text-gray-500">At least 10 characters, with a letter and a number.</p></div>
      <div><label className={label} htmlFor="adminKey">Server ADMIN_KEY</label><input id="adminKey" name="adminKey" type="password" required className={input} autoComplete="off" /></div>
      <button disabled={pending} className={`${btn} w-full`}>{pending ? "Restoring access…" : "Make this email an Owner"}</button>
    </form>
  );
}
