import { requirePermission } from "@/lib/auth";
import { ROLE_DESCRIPTIONS, ROLE_LABELS, type Role } from "@/lib/permissions";
import type { Profile } from "@/lib/types";
import { Card, PageHeader, TableWrap, th } from "@/components/ui";
import { AddUserForm, UserRow } from "./UserForms";

export const metadata = { title: "Users" };

export default async function UsersPage() {
  const { supabase, user } = await requirePermission("users");
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, active, created_at")
    .order("active", { ascending: false })
    .order("full_name");
  const users = (data ?? []) as Profile[];

  return (
    <>
      <PageHeader title="Users" subtitle="Give each employee their own login so every entry shows who made it" />
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <AddUserForm />
          <Card title={`Logins (${users.length})`}>
            <TableWrap>
              <table className="w-full">
                <thead><tr><th className={th}>Person</th><th className={th}>Role</th><th className={th}>Access</th><th className={th}></th></tr></thead>
                <tbody>
                  {users.map((u) => <UserRow key={u.id} user={u} isMe={u.id === user.id} />)}
                </tbody>
              </table>
            </TableWrap>
          </Card>
        </div>
        <Card title="What each role can do" className="h-fit">
          <dl className="space-y-3 p-4 text-sm">
            {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
              <div key={r}>
                <dt className="font-medium">{ROLE_LABELS[r]}</dt>
                <dd className="text-slate-600">{ROLE_DESCRIPTIONS[r]}</dd>
              </div>
            ))}
            <p className="border-t border-slate-100 pt-3 text-xs text-slate-500">
              Everyone can see stock levels. Only the owner, managers and purchase staff see purchase prices.
              Blocking a login stops it immediately; past entries keep the person&apos;s name.
            </p>
          </dl>
        </Card>
      </div>
    </>
  );
}
