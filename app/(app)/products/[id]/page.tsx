import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import type { Category } from "@/lib/types";
import { PageHeader } from "@/components/ui";
import { EMPTY_PRODUCT, ProductForm } from "../ProductForm";

export const metadata = { title: "Edit product" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requirePermission("manageProducts");

  const [{ data: p }, { data: cats }, { count: used }] = await Promise.all([
    supabase.from("products").select("*, product_costs(purchase_price_box)").eq("id", id).maybeSingle(),
    supabase.from("categories").select("id, name, short_code").order("sort_order"),
    supabase.from("stock_movements").select("id", { count: "exact", head: true }).eq("product_id", id).neq("movement_type", "opening"),
  ]);
  if (!p) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={`Edit ${p.code}`} subtitle={p.name} />
      <ProductForm
        categories={(cats ?? []) as Category[]}
        pcsLocked={(used ?? 0) > 0}
        initial={{
          ...EMPTY_PRODUCT,
          id: p.id,
          code: p.code,
          name: p.name,
          category_id: p.category_id,
          vehicle_type: p.vehicle_type ?? "",
          compatibility: p.compatibility ?? "",
          description: p.description ?? "",
          barcode: p.barcode ?? "",
          pcs_per_box: p.pcs_per_box,
          selling_price_box: Number(p.selling_price_box),
          selling_price_piece: Number(p.selling_price_piece),
          purchase_price_box: p.product_costs ? Number(p.product_costs.purchase_price_box) : "",
          min_stock_pcs: p.min_stock_pcs,
          active: p.active,
        }}
      />
    </div>
  );
}
