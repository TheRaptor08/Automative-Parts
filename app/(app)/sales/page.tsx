import Link from "next/link";
import { Plus } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { date, daysAgoIST, docNo, money, todayIST } from "@/lib/format";
import { DateRange } from "@/components/DateRange";
import { Card, EmptyState, LinkButton, PageHeader, StatusBadge, TableWrap, td, tdRight, th, thRight, tr } from "@/components/ui";

export const metadata = { title: "Sales" };

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const { supabase } = await requirePermission("sell");
  const { from = daysAgoIST(7), to = todayIST() } = await searchParams;

  const { data } = await supabase
    .from("sales")
    .select("id, doc_no, customer_name, bill_no, sale_date, total_amount, status, created_at, profiles!sales_created_by_fkey(full_name)")
    .gte("sale_date", from)
    .lte("sale_date", to)
    .order("created_at", { ascending: false })
    .limit(500);

  type Row = {
    id: string; doc_no: number; customer_name: string; bill_no: string | null; sale_date: string;
    total_amount: number; status: string; profiles: { full_name: string } | null;
  };
  const rows = (data ?? []) as unknown as Row[];
  const total = rows.filter((r) => r.status === "posted").reduce((a, r) => a + Number(r.total_amount), 0);

  return (
    <>
      <PageHeader
        title="Sales"
        subtitle={`${rows.length} entries · ${money(total)}`}
        actions={<LinkButton href="/sales/new"><Plus className="h-4 w-4" /> New sale</LinkButton>}
      />
      <div className="mb-4"><DateRange from={from} to={to} /></div>
      <Card>
        {!rows.length ? (
          <EmptyState>No sales in this period.</EmptyState>
        ) : (
          <TableWrap>
            <table className="w-full">
              <thead>
                <tr>
                  <th className={th}>No.</th><th className={th}>Date</th><th className={th}>Customer</th>
                  <th className={th}>Bill no.</th><th className={th}>By</th><th className={thRight}>Amount</th><th className={th}></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className={tr}>
                    <td className={td + " font-mono text-xs"}><Link href={`/sales/${r.id}`} className="text-brand-700 hover:underline">{docNo("S", r.doc_no)}</Link></td>
                    <td className={td + " whitespace-nowrap"}>{date(r.sale_date)}</td>
                    <td className={td}>{r.customer_name}</td>
                    <td className={td}>{r.bill_no ?? "—"}</td>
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
