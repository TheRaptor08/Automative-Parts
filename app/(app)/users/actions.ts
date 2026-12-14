"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Role } from "@/lib/permissions";

const ROLES: Role[] = ["owner", "manager", "purchase", "sales", "inventory"];

async function assertOwner() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not signed in");
  const { data } = await supabase.from("profiles").select("role, active").eq("id", user.id).single();
  if (data?.role !== "owner" || !data.active) throw new Error("Only the owner can manage logins");
  return supabase;
}

export interface ActionResult { ok: boolean; message: string }

/** Owner creates a login for an employee. The role goes in app_metadata, which only the server can set. */
export async function createStaffUser(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const supabase = await assertOwner();
    const fullName = String(form.get("full_name") ?? "").trim();
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    const password = String(form.get("password") ?? "");
    const role = String(form.get("role") ?? "") as Role;

    if (!fullName || !email) return { ok: false, message: "Enter a name and email." };
    if (password.length < 8) return { ok: false, message: "The password must be at least 8 characters." };
    if (!ROLES.includes(role)) return { ok: false, message: "Choose a role." };

    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
      app_metadata: { role },
    });
    if (error) {
      if (/already|registered|exists/i.test(error.message)) {
        return { ok: false, message: `${email} already has a login. Find it in the list below and change its role or access there.` };
      }
      return { ok: false, message: error.message };
    }

    // Supabase may store app_metadata just after the account row is created, so the
    // database may not see the role yet. Set the role and switch the login on explicitly,
    // as the owner, so the new employee can sign in straight away.
    const { error: accessError } = await supabase.rpc("set_user_access", {
      p_user: data.user.id,
      p_role: role,
      p_active: true,
      p_full_name: fullName,
    });
    if (accessError) {
      revalidatePath("/users");
      return {
        ok: false,
        message: `The login was created, but its role could not be set: ${accessError.message}. Set the role and tick "Can sign in" in the list below.`,
      };
    }

    revalidatePath("/users");
    return { ok: true, message: `Login created for ${fullName}. Share the email and password with them privately.` };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Something went wrong" };
  }
}

export async function resetPassword(userId: string, password: string): Promise<ActionResult> {
  try {
    await assertOwner();
    if (password.length < 8) return { ok: false, message: "The password must be at least 8 characters." };
    const { error } = await createAdminClient().auth.admin.updateUserById(userId, { password });
    if (error) return { ok: false, message: error.message };
    return { ok: true, message: "Password changed." };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Something went wrong" };
  }
}
