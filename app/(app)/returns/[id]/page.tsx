import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { count, date, docNo, money } from "@/lib/format";
import { DocMeta } from "@/components/DocMeta";
import { ReverseButton } from "@/components/ReverseButton";
import { Badge, Card, PageHeader, StatusBadge, TableWrap, td, tdRight, th, thRight, tr } from "@/components/ui";

export default async function ReturnPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { id } = await params;
  const { saved } = await searchParams;
  const { supabase, profile } = await requirePermission(["customerReturn", "supplierReturn"]);

  const { data: r } = await supabase
    .from("returns")
    .select(`*, sales(doc_no), purchases(doc_no), creator:profiles!returns_created_by_fkey(full_name), reverser:profiles!returns_reversed_by_fkey(full_name),
             return_items(id, boxes, loose_pcs, amount, restock, products(id, code, name, pcs_per_box))`)
    .eq("id", id)
    .maybeSingle();
  if (!r) notFound();

  type Item = {
    id: number; boxes: number; loose_pcs: number; amount: number; restock: boolean;
    products: { id: string; code: string; name: string; pcs_per_box: number };
  };
  const items = (r.return_items ?? []) as Item[];
  const isCustomer = r.return_type === "sale_return";

  return (
    <div className="mx-auto max-w-4xl">
      {saved && <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Return saved and stock updated.</div>}
      <PageHeader
        title={`Return ${docNo("R", r.doc_no)}`}
        subtitle={<span className="flex gap-2">{isCustomer ? <Badge tone="green">From customer</Badge> : <Badge tone="purple">To supplier</Badge>}<StatusBadge status={r.status} /></span>}
        actions={r.status === "posted" && can(profile.role, "reverse") && <ReverseButton type="return" id={r.id} />}
      />
      <Card>
        <DocMeta
          items={[
            { label: isCustomer ? "Customer" : "Supplier", value: r.party_name },
            { label: "Date", value: date(r.return_date) },
            { label: "Reason", value: r.reason },
            { label: isCustomer ? "Credit note" : "Debit note", value: r.ref_no },
            {
              label: "Linked to",
              value: r.sale_id ? <Link className="text-brand-700 hover:underline" href={`/sales/${r.sale_id}`}>Sale {docNo("S", r.sales?.doc_no)}</Link>
                : r.purchase_id ? <Link className="text-brand-700 hover:underline" href={`/purchases/${r.purchase_id}`}>Purchase {docNo("P", r.purchases?.doc_no)}</Link>
                : null,
            },
          ]}
          createdBy={r.creator?.full_name}
          createdAt={r.created_at}
          reversedBy={r.reverser?.full_name}
          reversedAt={r.reversed_at}
          reversalReason={r.reversal_reason}
        />
      </Card>
      <Card className="mt-6" title="Items">
        <TableWrap>
          <table className="w-full">
            <thead>
              <tr>
                <th className={th}>Product</th><th className={thRight}>Boxes</th><th className={thRight}>Loose pcs</th>
                <th className={th}>Stock</th><th className={thRight}>Value</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => {
                const pcs = i.boxes * i.products.pcs_per_box + i.loose_pcs;
                return (
                  <tr key={i.id} className={tr}>
                    <td className={td}>
                      <Link href={`/stock/${i.products.id}`} className="hover:underline">
                        <span className="font-mono text-xs text-slate-500">{i.products.code}</span> {i.products.name}
                      </Link>
                    </td>
                    <td className={tdRight}>{count(i.boxes)}</td>
                    <td className={tdRight}>{count(i.loose_pcs)}</td>
                    <td className={td}>
                      {isCustomer ? (i.restock ? <span className="text-emerald-700">+{count(pcs)} pcs</span> : <Badge tone="amber">Damaged, not restocked</Badge>)
                        : <span>−{count(pcs)} pcs</span>}
                    </td>
                    <td className={tdRight}>{money(i.amount)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableWrap>
      </Card>
    </div>
  );
}
