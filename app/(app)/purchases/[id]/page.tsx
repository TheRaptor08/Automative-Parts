import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { count, date, docNo, money } from "@/lib/format";
import { DocMeta } from "@/components/DocMeta";
import { ReverseButton } from "@/components/ReverseButton";
import { Card, LinkButton, PageHeader, StatusBadge, TableWrap, td, tdRight, th, thRight, tr } from "@/components/ui";

export default async function PurchasePage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { id } = await params;
  const { saved } = await searchParams;
  const { supabase, profile } = await requirePermission("viewPurchases");

  const { data: d } = await supabase
    .from("purchases")
    .select(`*, suppliers(name), creator:profiles!purchases_created_by_fkey(full_name), reverser:profiles!purchases_reversed_by_fkey(full_name),
             purchase_items(id, boxes, loose_pcs, price_per_box, line_total, products(id, code, name, pcs_per_box))`)
    .eq("id", id)
    .maybeSingle();
  if (!d) notFound();

  type Item = {
    id: number; boxes: number; loose_pcs: number; price_per_box: number; line_total: number;
    products: { id: string; code: string; name: string; pcs_per_box: number };
  };
  const items = (d.purchase_items ?? []) as Item[];

  return (
    <div className="mx-auto max-w-4xl">
      {saved && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Purchase saved and stock updated.</div>
      )}
      <PageHeader
        title={`Purchase ${docNo("P", d.doc_no)}`}
        subtitle={<StatusBadge status={d.status} />}
        actions={
          <>
            {d.status === "posted" && can(profile.role, "reverse") && <ReverseButton type="purchase" id={d.id} />}
            {d.status === "posted" && can(profile.role, "supplierReturn") && (
              <LinkButton href={`/returns/new?type=purchase_return&purchase=${d.id}`} variant="secondary" size="sm">Return to supplier</LinkButton>
            )}
          </>
        }
      />
      <Card>
        <DocMeta
          items={[
            { label: "Supplier", value: d.suppliers?.name },
            { label: "Invoice no.", value: d.invoice_no },
            { label: "Date received", value: date(d.purchase_date) },
            { label: "Notes", value: d.notes },
          ]}
          createdBy={d.creator?.full_name}
          createdAt={d.created_at}
          reversedBy={d.reverser?.full_name}
          reversedAt={d.reversed_at}
          reversalReason={d.reversal_reason}
        />
      </Card>
      <Card className="mt-6" title="Items">
        <TableWrap>
          <table className="w-full">
            <thead>
              <tr>
                <th className={th}>Product</th><th className={thRight}>Boxes</th><th className={thRight}>Loose pcs</th>
                <th className={thRight}>Total pcs</th><th className={thRight}>Price / box</th><th className={thRight}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id} className={tr}>
                  <td className={td}>
                    <Link href={`/stock/${i.products.id}`} className="hover:underline">
                      <span className="font-mono text-xs text-slate-500">{i.products.code}</span> {i.products.name}
                    </Link>
                  </td>
                  <td className={tdRight}>{count(i.boxes)}</td>
                  <td className={tdRight}>{count(i.loose_pcs)}</td>
                  <td className={tdRight}>{count(i.boxes * i.products.pcs_per_box + i.loose_pcs)}</td>
                  <td className={tdRight}>{money(i.price_per_box)}</td>
                  <td className={tdRight}>{money(i.line_total)}</td>
                </tr>
              ))}
              <tr className="border-t border-slate-200">
                <td className={td + " font-semibold"} colSpan={5}>Total</td>
                <td className={tdRight + " font-semibold"}>{money(d.total_amount)}</td>
              </tr>
            </tbody>
          </table>
        </TableWrap>
      </Card>
    </div>
  );
}
