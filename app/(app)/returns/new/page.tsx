import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { docNo } from "@/lib/format";
import { PICKER_COLUMNS, type PickerProduct } from "@/lib/types";
import { PageHeader } from "@/components/ui";
import { ReturnForm, type ReturnLine } from "./ReturnForm";

export const metadata = { title: "New return" };

export default async function NewReturnPage({
  searchParams,
}: { searchParams: Promise<{ type?: string; sale?: string; purchase?: string }> }) {
  const { supabase, profile } = await requirePermission(["customerReturn", "supplierReturn"]);
  const sp = await searchParams;

  const allowed = [
    ...(can(profile.role, "customerReturn") ? (["sale_return"] as const) : []),
    ...(can(profile.role, "supplierReturn") ? (["purchase_return"] as const) : []),
  ];
  let type = (sp.type === "purchase_return" ? "purchase_return" : "sale_return") as (typeof allowed)[number];
  if (!allowed.includes(type)) type = allowed[0];

  const [{ data: products }, { data: customers }, suppliersRes] = await Promise.all([
    supabase.from("stock_view").select(PICKER_COLUMNS).order("code").limit(2000),
    supabase.from("customers").select("id, name").eq("active", true).order("name"),
    can(profile.role, "supplierReturn")
      ? supabase.from("suppliers").select("id, name").eq("active", true).order("name")
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
  ]);

  // Pre-fill from the sale or purchase the return came from
  const initial: Parameters<typeof ReturnForm>[0]["initial"] = { type, lines: [] };
  let key = 1;
  if (type === "sale_return" && sp.sale) {
    const { data: s } = await supabase
      .from("sales")
      .select("id, doc_no, customer_id, customer_name, bill_no, sale_items(product_id, unit, qty, line_total)")
      .eq("id", sp.sale).eq("status", "posted").maybeSingle();
    if (s) {
      Object.assign(initial, {
        saleId: s.id, customerId: s.customer_id ?? "", partyName: s.customer_id ? "" : s.customer_name,
        linkedLabel: `sale ${docNo("S", s.doc_no)}${s.bill_no ? ` (bill ${s.bill_no})` : ""}. Remove or reduce the lines that are not coming back`,
      });
      initial.lines = (s.sale_items ?? []).map((i: { product_id: string; unit: string; qty: number; line_total: number }): ReturnLine => ({
        key: key++, productId: i.product_id,
        boxes: i.unit === "box" ? i.qty : "", loose: i.unit === "piece" ? i.qty : "",
        amount: Number(i.line_total), restock: true,
      }));
    }
  } else if (type === "purchase_return" && sp.purchase) {
    const { data: d } = await supabase
      .from("purchases")
      .select("id, doc_no, supplier_id, invoice_no, purchase_items(product_id, boxes, loose_pcs, line_total)")
      .eq("id", sp.purchase).eq("status", "posted").maybeSingle();
    if (d) {
      Object.assign(initial, {
        purchaseId: d.id, supplierId: d.supplier_id,
        linkedLabel: `purchase ${docNo("P", d.doc_no)} (invoice ${d.invoice_no}). Remove or reduce the lines that are not going back`,
      });
      initial.lines = (d.purchase_items ?? []).map((i: { product_id: string; boxes: number; loose_pcs: number; line_total: number }): ReturnLine => ({
        key: key++, productId: i.product_id, boxes: i.boxes || "", loose: i.loose_pcs || "", amount: Number(i.line_total), restock: false,
      }));
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="New return" subtitle="Goods coming back from a customer, or going back to a supplier" />
      <ReturnForm
        products={(products ?? []) as unknown as PickerProduct[]}
        customers={customers ?? []}
        suppliers={suppliersRes.data ?? []}
        allowed={[...allowed]}
        initial={initial}
      />
    </div>
  );
}
