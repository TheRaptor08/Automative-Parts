import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { can, type Permission } from "@/lib/permissions";
import type { Profile } from "@/lib/types";

/** The signed-in user and their profile. Cached for one request. */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, active")
    .eq("id", user.id)
    .maybeSingle<Profile>();

  return { supabase, user, profile };
});

/** Use at the top of a page: sends people without access back to the dashboard. */
export async function requirePermission(permission: Permission | Permission[]) {
  const session = await getSession();
  const list = Array.isArray(permission) ? permission : [permission];
  if (!session.profile?.active || !list.some((p) => can(session.profile!.role, p))) {
    redirect("/?denied=1");
  }
  return { ...session, profile: session.profile! };
}
