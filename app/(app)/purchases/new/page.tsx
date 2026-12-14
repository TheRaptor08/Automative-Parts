import { requirePermission } from "@/lib/auth";
import { PICKER_COLUMNS, type PickerProduct } from "@/lib/types";
import { PageHeader } from "@/components/ui";
import { PurchaseForm } from "./PurchaseForm";

export const metadata = { title: "New purchase" };

export default async function NewPurchasePage() {
  const { supabase } = await requirePermission("purchase");
  const [{ data: products }, { data: costs }, { data: suppliers }] = await Promise.all([
    supabase.from("stock_view").select(PICKER_COLUMNS).eq("active", true).order("code").limit(2000),
    supabase.from("product_costs").select("product_id, purchase_price_box").limit(2000),
    supabase.from("suppliers").select("id, name").eq("active", true).order("name"),
  ]);
  const costMap = new Map((costs ?? []).map((c) => [c.product_id, Number(c.purchase_price_box)]));
  const list = ((products ?? []) as unknown as PickerProduct[]).map((p) => ({ ...p, purchase_price_box: costMap.get(p.id) ?? null }));

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="New purchase" subtitle="Enter the goods received from a supplier. Stock goes up as soon as you confirm." />
      <PurchaseForm products={list} suppliers={suppliers ?? []} />
    </div>
  );
}
