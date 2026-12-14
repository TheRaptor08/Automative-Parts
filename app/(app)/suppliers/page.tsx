import { requirePermission } from "@/lib/auth";
import type { Party } from "@/lib/types";
import { PageHeader } from "@/components/ui";
import { PartyManager } from "@/components/PartyManager";

export const metadata = { title: "Suppliers" };

export default async function SuppliersPage() {
  const { supabase } = await requirePermission("manageSuppliers");
  const { data } = await supabase
    .from("suppliers")
    .select("id, name, email, phone, gstin, address, notes, active")
    .order("active", { ascending: false })
    .order("name")
    .limit(5000);
  return (
    <>
      <PageHeader title="Suppliers" subtitle="Who you buy from" />
      <PartyManager kind="suppliers" rows={(data ?? []) as Party[]} />
    </>
  );
}
