"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ROLE_DESCRIPTIONS, ROLE_LABELS, type Role } from "@/lib/permissions";
import type { Profile } from "@/lib/types";
import { Badge, buttonClass, Card, ErrorBox, Field, inputClass, td, tr } from "@/components/ui";
import { createStaffUser, resetPassword, type ActionResult } from "./actions";

const ROLES = Object.keys(ROLE_LABELS) as Role[];

export function AddUserForm() {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(createStaffUser, null);
  const [role, setRole] = useState<Role>("sales");
  return (
    <Card title="Add an employee login">
      <form action={action} className="grid gap-4 p-4 sm:grid-cols-2" key={state?.ok ? Date.now() : "form"}>
        <Field label="Full name"><input name="full_name" required className={inputClass} /></Field>
        <Field label="Email (used to sign in)"><input name="email" type="email" required className={inputClass} /></Field>
        <Field label="Starting password" hint="At least 8 characters. Ask them to keep it private.">
          <input name="password" type="text" minLength={8} required className={inputClass} autoComplete="off" />
        </Field>
        <Field label="Role" hint={ROLE_DESCRIPTIONS[role]}>
          <select name="role" className={inputClass} value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
          </select>
        </Field>
        <div className="sm:col-span-2">
          {state && !state.ok && <ErrorBox message={state.message} />}
          {state?.ok && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{state.message}</div>}
        </div>
        <div className="flex justify-end sm:col-span-2">
          <button className={buttonClass("primary")} disabled={pending}>{pending ? "Creating…" : "Create login"}</button>
        </div>
      </form>
    </Card>
  );
}

export function UserRow({ user, isMe }: { user: Profile; isMe: boolean }) {
  const router = useRouter();
  const [role, setRole] = useState<Role>(user.role);
  const [active, setActive] = useState(user.active);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const changed = role !== user.role || active !== user.active;

  async function save() {
    setBusy(true);
    setMsg(null);
    const { error } = await createClient().rpc("set_user_access", { p_user: user.id, p_role: role, p_active: active, p_full_name: null });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: error.message });
    setMsg({ ok: true, text: "Saved" });
    router.refresh();
  }

  async function newPassword() {
    const pw = window.prompt(`New password for ${user.full_name} (at least 8 characters)`);
    if (!pw) return;
    setBusy(true);
    const res = await resetPassword(user.id, pw);
    setBusy(false);
    setMsg({ ok: res.ok, text: res.message });
  }

  return (
    <tr className={tr}>
      <td className={td}>
        <div className="font-medium">{user.full_name} {isMe && <Badge tone="blue">You</Badge>}</div>
        <div className="text-xs text-slate-500">{user.email}</div>
      </td>
      <td className={td}>
        <select className={inputClass + " min-w-40"} value={role} onChange={(e) => setRole(e.target.value as Role)}>
          {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
        </select>
      </td>
      <td className={td}>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
          {active ? "Can sign in" : <span className="text-red-600">Blocked</span>}
        </label>
      </td>
      <td className={td}>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {msg && <span className={"text-xs " + (msg.ok ? "text-emerald-700" : "text-red-600")}>{msg.text}</span>}
          <button className={buttonClass("ghost", "sm")} disabled={busy} onClick={newPassword}>Reset password</button>
          <button className={buttonClass("primary", "sm")} disabled={!changed || busy} onClick={save}>Save</button>
        </div>
      </td>
    </tr>
  );
}
