import { requirePermission } from "@/lib/auth";
import { PICKER_COLUMNS, type PickerProduct } from "@/lib/types";
import { PageHeader } from "@/components/ui";
import { SaleForm } from "./SaleForm";

export const metadata = { title: "New sale" };

export default async function NewSalePage() {
  const { supabase } = await requirePermission("sell");
  const [{ data: products }, { data: customers }] = await Promise.all([
    supabase.from("stock_view").select(PICKER_COLUMNS).eq("active", true).order("code").limit(2000),
    supabase.from("customers").select("id, name, customer_type").eq("active", true).order("name").limit(2000),
  ]);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="New sale" subtitle="Sell by the box or by the piece. Boxes are opened automatically when loose pieces run out." />
      <SaleForm products={(products ?? []) as unknown as PickerProduct[]} customers={customers ?? []} />
    </div>
  );
}
