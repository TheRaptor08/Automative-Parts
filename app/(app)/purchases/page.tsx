import Link from "next/link";
import { Plus } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { date, daysAgoIST, docNo, money, todayIST } from "@/lib/format";
import { DateRange } from "@/components/DateRange";
import { Card, EmptyState, LinkButton, PageHeader, StatusBadge, TableWrap, td, tdRight, th, thRight, tr } from "@/components/ui";

export const metadata = { title: "Purchases" };

export default async function PurchasesPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const { supabase, profile } = await requirePermission("viewPurchases");
  const { from = daysAgoIST(30), to = todayIST() } = await searchParams;

  const { data } = await supabase
    .from("purchases")
    .select("id, doc_no, invoice_no, purchase_date, total_amount, status, suppliers(name), profiles!purchases_created_by_fkey(full_name)")
    .gte("purchase_date", from)
    .lte("purchase_date", to)
    .order("created_at", { ascending: false })
    .limit(500);

  type Row = {
    id: string; doc_no: number; invoice_no: string; purchase_date: string; total_amount: number; status: string;
    suppliers: { name: string } | null; profiles: { full_name: string } | null;
  };
  const rows = (data ?? []) as unknown as Row[];
  const total = rows.filter((r) => r.status === "posted").reduce((a, r) => a + Number(r.total_amount), 0);

  return (
    <>
      <PageHeader
        title="Purchases"
        subtitle={`${rows.length} entries · ${money(total)}`}
        actions={can(profile.role, "purchase") && <LinkButton href="/purchases/new"><Plus className="h-4 w-4" /> New purchase</LinkButton>}
      />
      <div className="mb-4"><DateRange from={from} to={to} /></div>
      <Card>
        {!rows.length ? (
          <EmptyState>No purchases in this period.</EmptyState>
        ) : (
          <TableWrap>
            <table className="w-full">
              <thead>
                <tr>
                  <th className={th}>No.</th><th className={th}>Date</th><th className={th}>Supplier</th>
                  <th className={th}>Invoice</th><th className={th}>By</th><th className={thRight}>Amount</th><th className={th}></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className={tr}>
                    <td className={td + " font-mono text-xs"}><Link href={`/purchases/${r.id}`} className="text-brand-700 hover:underline">{docNo("P", r.doc_no)}</Link></td>
                    <td className={td + " whitespace-nowrap"}>{date(r.purchase_date)}</td>
                    <td className={td}>{r.suppliers?.name}</td>
                    <td className={td}>{r.invoice_no}</td>
                    <td className={td}>{r.profiles?.full_name ?? "—"}</td>
                    <td className={tdRight + (r.status === "reversed" ? " text-slate-400 line-through" : "")}>{money(r.total_amount)}</td>
                    <td className={td}>{r.status === "reversed" && <StatusBadge status={r.status} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
      </Card>
    </>
  );
}
