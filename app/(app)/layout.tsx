import { getSession } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { AppShell } from "@/components/AppShell";
import { SignOutButton } from "@/components/SignOutButton";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user, profile } = await getSession();

  if (!profile || !profile.active) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-semibold">No access yet</h1>
          <p className="text-sm text-slate-600">
            You are signed in as <strong>{user.email}</strong>, but this login is not active. Ask the owner to
            activate it from the Users page.
          </p>
          <SignOutButton />
        </div>
      </div>
    );
  }

  let pending = 0;
  if (can(profile.role, "approve")) {
    const { count } = await supabase
      .from("adjustments")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending");
    pending = count ?? 0;
  }

  return (
    <AppShell role={profile.role} name={profile.full_name || profile.email || "User"} pendingApprovals={pending}>
      {children}
    </AppShell>
  );
}
