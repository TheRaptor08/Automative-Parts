import { requirePermission } from "@/lib/auth";
import type { Party } from "@/lib/types";
import { PageHeader } from "@/components/ui";
import { PartyManager } from "@/components/PartyManager";

export const metadata = { title: "Customers" };

export default async function CustomersPage() {
  const { supabase } = await requirePermission("manageCustomers");
  const { data } = await supabase
    .from("customers")
    .select("id, name, customer_type, phone, gstin, address, notes, active")
    .order("active", { ascending: false })
    .order("name")
    .limit(5000);
  return (
    <>
      <PageHeader title="Customers" subtitle="Garages, dealers and regular buyers" />
      <PartyManager kind="customers" rows={(data ?? []) as Party[]} />
    </>
  );
}
