import Link from "next/link";
import { Plus } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { date, daysAgoIST, docNo, money, todayIST } from "@/lib/format";
import { DateRange } from "@/components/DateRange";
import { Badge, Card, EmptyState, LinkButton, PageHeader, StatusBadge, TableWrap, td, tdRight, th, thRight, tr } from "@/components/ui";

export const metadata = { title: "Returns" };

export default async function ReturnsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const { supabase } = await requirePermission(["customerReturn", "supplierReturn"]);
  const { from = daysAgoIST(30), to = todayIST() } = await searchParams;

  const { data } = await supabase
    .from("returns")
    .select("id, doc_no, return_type, party_name, ref_no, return_date, reason, total_amount, status, profiles!returns_created_by_fkey(full_name)")
    .gte("return_date", from)
    .lte("return_date", to)
    .order("created_at", { ascending: false })
    .limit(500);

  type Row = {
    id: string; doc_no: number; return_type: string; party_name: string; ref_no: string | null; return_date: string;
    reason: string; total_amount: number; status: string; profiles: { full_name: string } | null;
  };
  const rows = (data ?? []) as unknown as Row[];

  return (
    <>
      <PageHeader title="Returns" subtitle="Customer returns and returns to suppliers"
        actions={<LinkButton href="/returns/new"><Plus className="h-4 w-4" /> New return</LinkButton>} />
      <div className="mb-4"><DateRange from={from} to={to} /></div>
      <Card>
        {!rows.length ? (
          <EmptyState>No returns in this period.</EmptyState>
        ) : (
          <TableWrap>
            <table className="w-full">
              <thead>
                <tr>
                  <th className={th}>No.</th><th className={th}>Date</th><th className={th}>Type</th><th className={th}>Party</th>
                  <th className={th}>Reason</th><th className={th}>By</th><th className={thRight}>Value</th><th className={th}></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className={tr}>
                    <td className={td + " font-mono text-xs"}><Link href={`/returns/${r.id}`} className="text-brand-700 hover:underline">{docNo("R", r.doc_no)}</Link></td>
                    <td className={td + " whitespace-nowrap"}>{date(r.return_date)}</td>
                    <td className={td}>{r.return_type === "sale_return" ? <Badge tone="green">From customer</Badge> : <Badge tone="purple">To supplier</Badge>}</td>
                    <td className={td}>{r.party_name}</td>
                    <td className={td}>{r.reason}</td>
                    <td className={td}>{r.profiles?.full_name ?? "—"}</td>
                    <td className={tdRight}>{money(r.total_amount)}</td>
                    <td className={td}>{r.status === "reversed" && <StatusBadge status="reversed" />}</td>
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
