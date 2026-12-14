import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { count, date, docNo, money } from "@/lib/format";
import { DocMeta } from "@/components/DocMeta";
import { ReverseButton } from "@/components/ReverseButton";
import { Card, LinkButton, PageHeader, StatusBadge, TableWrap, td, tdRight, th, thRight, tr } from "@/components/ui";

export default async function SalePage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { id } = await params;
  const { saved } = await searchParams;
  const { supabase, profile } = await requirePermission("sell");

  const { data: s } = await supabase
    .from("sales")
    .select(`*, creator:profiles!sales_created_by_fkey(full_name), reverser:profiles!sales_reversed_by_fkey(full_name),
             sale_items(id, unit, qty, unit_price, line_total, pcs, boxes_opened, products(id, code, name, pcs_per_box))`)
    .eq("id", id)
    .maybeSingle();
  if (!s) notFound();

  type Item = {
    id: number; unit: "box" | "piece"; qty: number; unit_price: number; line_total: number; pcs: number;
    boxes_opened: number; products: { id: string; code: string; name: string; pcs_per_box: number };
  };
  const items = (s.sale_items ?? []) as Item[];

  return (
    <div className="mx-auto max-w-4xl">
      {saved && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Sale saved and stock updated.
        </div>
      )}
      <PageHeader
        title={`Sale ${docNo("S", s.doc_no)}`}
        subtitle={<StatusBadge status={s.status} />}
        actions={
          <>
            {s.status === "posted" && can(profile.role, "reverse") && <ReverseButton type="sale" id={s.id} />}
            {s.status === "posted" && can(profile.role, "customerReturn") && (
              <LinkButton href={`/returns/new?type=sale_return&sale=${s.id}`} variant="secondary" size="sm">Customer return</LinkButton>
            )}
            <LinkButton href="/sales/new" size="sm"><Plus className="h-3.5 w-3.5" /> New sale</LinkButton>
          </>
        }
      />
      <Card>
        <DocMeta
          items={[
            { label: "Customer", value: s.customer_name },
            { label: "Bill no.", value: s.bill_no },
            { label: "Date", value: date(s.sale_date) },
            { label: "Notes", value: s.notes },
          ]}
          createdBy={s.creator?.full_name}
          createdAt={s.created_at}
          reversedBy={s.reverser?.full_name}
          reversedAt={s.reversed_at}
          reversalReason={s.reversal_reason}
        />
      </Card>
      <Card className="mt-6" title="Items">
        <TableWrap>
          <table className="w-full">
            <thead>
              <tr>
                <th className={th}>Product</th><th className={thRight}>Qty</th><th className={thRight}>Rate</th>
                <th className={thRight}>Pcs</th><th className={thRight}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id} className={tr}>
                  <td className={td}>
                    <Link href={`/stock/${i.products.id}`} className="hover:underline">
                      <span className="font-mono text-xs text-slate-500">{i.products.code}</span> {i.products.name}
                    </Link>
                    {i.boxes_opened > 0 && <div className="text-xs text-amber-700">{i.boxes_opened} box(es) opened for this line</div>}
                  </td>
                  <td className={tdRight}>{count(i.qty)} {i.unit === "box" ? (i.qty === 1 ? "box" : "boxes") : "pcs"}</td>
                  <td className={tdRight}>{money(i.unit_price)}</td>
                  <td className={tdRight}>{count(i.pcs)}</td>
                  <td className={tdRight}>{money(i.line_total)}</td>
                </tr>
              ))}
              <tr className="border-t border-slate-200">
                <td className={td + " font-semibold"} colSpan={4}>Total</td>
                <td className={tdRight + " font-semibold"}>{money(s.total_amount)}</td>
              </tr>
            </tbody>
          </table>
        </TableWrap>
      </Card>
    </div>
  );
}
