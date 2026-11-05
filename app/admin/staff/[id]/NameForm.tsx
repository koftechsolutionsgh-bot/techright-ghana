"use client";
import { useActionState } from "react";
import { renameStaffAction, type RenameState } from "../../staff-actions";
import { FieldError, btn, input, inputBad, label } from "@/components/admin/ui";

/** A staff member's name. A mistake comes back marked, with what was typed still in the box. */
export function NameForm({ id, name }: { id: string; name: string }) {
  const [state, action, pending] = useActionState<RenameState, FormData>(renameStaffAction, null);
  return (
    <form key={state?.n ?? 0} action={action} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className={label} htmlFor="staff-name">Full name</label>
          <input id="staff-name" name="name" required minLength={2} maxLength={60} defaultValue={state?.name ?? name} className={`${input} ${state?.error ? inputBad : ""}`} {...(state?.error ? { "aria-invalid": true, "aria-describedby": "staff-name-err" } : {})} />
        </div>
        <button disabled={pending} className={btn}>{pending ? "Saving…" : "Save name"}</button>
      </div>
      <FieldError id="staff-name-err" msg={state?.error} />
      <p className="text-[12px] text-gray-500">Shown in the admin menu and on new audit log entries. Older entries keep the name they were made under.</p>
    </form>
  );
}
