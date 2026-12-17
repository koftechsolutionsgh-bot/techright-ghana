"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { saveRoleAction, type RoleFormState } from "../../../role-actions";
import { OWNER_ONLY, PERM_GROUPS, needs, neededBy, type Perm } from "@/lib/admin/perms";
import { FieldError, btn, btnGhost, input, inputBad, label } from "@/components/admin/ui";

/** A role's name and tick boxes. A mistake comes back marked, with the name and every tick left as it was. */
export function RoleForm({ id, name, perms }: { id?: string; name: string; perms: Perm[] }) {
  const [state, action, pending] = useActionState<RoleFormState, FormData>(saveRoleAction, null);
  return <Fields key={state?.n ?? 0} id={id} name={state?.name ?? name} perms={(state?.perms as Perm[] | undefined) ?? perms} error={state?.error} action={action} pending={pending} />;
}

function Fields({ id, name, perms, error, action, pending }: { id?: string; name: string; perms: Perm[]; error?: string; action: (f: FormData) => void; pending: boolean }) {
  const [ticked, setTicked] = useState(() => new Set<Perm>(perms));
  // Ticking "Cancel orders" also ticks "See orders", which then stays on while anything that needs it is ticked.
  const toggle = (p: Perm, on: boolean) => setTicked((cur) => {
    const next = new Set(cur);
    if (on) { next.add(p); const n = needs(p); if (n) next.add(n); } else next.delete(p);
    return next;
  });
  return (
    <form action={action} className="space-y-5">
      {id && <input type="hidden" name="id" value={id} />}
      <div className="max-w-sm">
        <label className={label} htmlFor="role-name">Role name</label>
        <input id="role-name" name="name" required minLength={2} maxLength={40} defaultValue={name} placeholder="e.g. Cashier, Sales, Technician" className={`${input} ${error ? inputBad : ""}`} {...(error ? { "aria-invalid": true, "aria-describedby": "role-err" } : {})} />
        <FieldError id="role-err" msg={error} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {PERM_GROUPS.map((g) => (
          <fieldset key={g.title} className="rounded-2xl border border-gray-100 px-4 pb-4 pt-2">
            <legend className="px-1 text-[12px] font-bold uppercase tracking-[0.08em] text-gray-500">{g.title}</legend>
            <ul className="space-y-3">
              {g.items.map(({ perm, label: text, hint }) => {
                const ownerOnly = OWNER_ONLY.includes(perm);
                const required = !ownerOnly && neededBy(perm).some((d) => ticked.has(d));
                const note = ownerOnly ? "Owner only" : required ? "Needed for what's ticked below it" : hint;
                return (
                  <li key={perm}>
                    <label className={`flex items-start gap-3 ${ownerOnly ? "cursor-not-allowed opacity-55" : "cursor-pointer"}`}>
                      {/* A disabled box isn't sent; the server adds the permissions that ticked ones need. */}
                      <input type="checkbox" name="perm" value={perm} checked={!ownerOnly && (ticked.has(perm) || required)} disabled={ownerOnly || required} onChange={(e) => toggle(perm, e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#FFC107]" />
                      <span className="text-sm leading-snug"><span className="font-semibold text-ink">{text}</span>{note && <span className="block text-[12px] text-gray-500">{note}</span>}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className={btn}>{pending ? "Saving…" : id ? "Save role" : "Add role"}</button>
        <Link href="/suntech/staff#roles" className={btnGhost}>Cancel</Link>
      </div>
    </form>
  );
}
