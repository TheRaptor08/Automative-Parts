import { requirePermission } from "@/lib/auth";
import type { Category } from "@/lib/types";
import { PageHeader } from "@/components/ui";
import { EMPTY_PRODUCT, ProductForm } from "../ProductForm";

export const metadata = { title: "Add product" };

export default async function NewProductPage() {
  const { supabase } = await requirePermission("manageProducts");
  const { data } = await supabase.from("categories").select("id, name, short_code").order("sort_order");
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Add product" />
      <ProductForm categories={(data ?? []) as Category[]} initial={EMPTY_PRODUCT} />
    </div>
  );
}
