import Link from "next/link";
import { requirePermission } from "@/lib/auth";
import { boxesAndPieces, count, date, daysAgoIST, money, todayIST } from "@/lib/format";
import { DateRange } from "@/components/DateRange";
import { ExportCsvButton } from "@/components/ExportCsvButton";
import { Card, cx, EmptyState, PageHeader, StatCard, StockStatusBadge, TableWrap, td, tdRight, th, thRight, tr } from "@/components/ui";

export const metadata = { title: "Reports" };

const TABS = [
  ["daily", "Daily sales"],
  ["product", "Sales by product"],
  ["employee", "Sales by employee"],
  ["low", "Low stock"],
  ["valuation", "Stock value"],
] as const;
type Tab = (typeof TABS)[number][0];

export default async function ReportsPage({
  searchParams,
}: { searchParams: Promise<{ tab?: string; from?: string; to?: string }> }) {
  const { supabase } = await requirePermission("reports");
  const sp = await searchParams;
  const tab: Tab = (TABS.find(([k]) => k === sp.tab)?.[0] ?? "daily") as Tab;
  const from = sp.from ?? daysAgoIST(30);
  const to = sp.to ?? todayIST();
  const usesDates = tab === "daily" || tab === "product" || tab === "employee";

  let body: React.ReactNode = null;
  let exportRows: Record<string, unknown>[] = [];
  let summary: React.ReactNode = null;

  if (tab === "daily") {
    const { data } = await supabase.rpc("report_daily_sales", { p_from: from, p_to: to });
    const rows = (data ?? []) as { day: string; bills: number; amount: number; boxes_sold: number; pieces_sold: number }[];
    const total = rows.reduce((a, r) => a + Number(r.amount), 0);
    const bills = rows.reduce((a, r) => a + Number(r.bills), 0);
    exportRows = rows.map((r) => ({ Date: r.day, Bills: r.bills, "Boxes sold": r.boxes_sold, "Pieces sold": r.pieces_sold, Amount: r.amount }));
    summary = (
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Sales" value={money(total)} tone="good" />
        <StatCard label="Bills" value={count(bills)} />
        <StatCard label="Average per day" value={money(rows.length ? total / rows.length : 0)} />
        <StatCard label="Average bill" value={money(bills ? total / bills : 0)} />
      </div>
    );
    body = rows.length ? (
      <table className="w-full">
        <thead><tr><th className={th}>Date</th><th className={thRight}>Bills</th><th className={thRight}>Boxes sold</th><th className={thRight}>Pieces sold</th><th className={thRight}>Amount</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.day} className={tr}>
              <td className={td}><Link href={`/sales?from=${r.day}&to=${r.day}`} className="hover:underline">{date(r.day)}</Link></td>
              <td className={tdRight}>{count(r.bills)}</td><td className={tdRight}>{count(r.boxes_sold)}</td>
              <td className={tdRight}>{count(r.pieces_sold)}</td><td className={tdRight}>{money(r.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    ) : null;
  }

  if (tab === "product") {
    const { data } = await supabase.rpc("report_sales_by_product", { p_from: from, p_to: to });
    const rows = (data ?? []) as { product_id: string; code: string; name: string; category: string; boxes_sold: number; pieces_sold: number; total_pcs: number; amount: number }[];
    exportRows = rows.map((r) => ({ Code: r.code, Product: r.name, Category: r.category, "Boxes sold": r.boxes_sold, "Loose pcs sold": r.pieces_sold, "Total pcs": r.total_pcs, Amount: r.amount }));
    body = rows.length ? (
      <table className="w-full">
        <thead><tr><th className={th}>Product</th><th className={thRight}>Boxes sold</th><th className={thRight}>Loose pcs sold</th><th className={thRight}>Total pcs</th><th className={thRight}>Amount</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.product_id} className={tr}>
              <td className={td}><Link href={`/stock/${r.product_id}`} className="hover:underline"><span className="font-mono text-xs text-slate-500">{r.code}</span> {r.name}</Link></td>
              <td className={tdRight}>{count(r.boxes_sold)}</td><td className={tdRight}>{count(r.pieces_sold)}</td>
              <td className={tdRight}>{count(r.total_pcs)}</td><td className={tdRight}>{money(r.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    ) : null;
  }

  if (tab === "employee") {
    const { data } = await supabase.rpc("report_sales_by_employee", { p_from: from, p_to: to });
    const rows = (data ?? []) as { user_id: string; full_name: string; bills: number; amount: number }[];
    exportRows = rows.map((r) => ({ Employee: r.full_name, Bills: r.bills, Amount: r.amount }));
    body = rows.length ? (
      <table className="w-full">
        <thead><tr><th className={th}>Employee</th><th className={thRight}>Bills</th><th className={thRight}>Amount</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.user_id ?? r.full_name} className={tr}>
              <td className={td}>{r.full_name}</td><td className={tdRight}>{count(r.bills)}</td><td className={tdRight}>{money(r.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    ) : null;
  }

  if (tab === "low") {
    const { data } = await supabase
      .from("stock_view")
      .select("id, code, name, category, sealed_boxes, loose_pcs, total_pcs, min_stock_pcs, pcs_per_box, stock_status")
      .eq("active", true)
      .in("stock_status", ["low", "out"])
      .order("total_pcs");
    const rows = (data ?? []) as { id: string; code: string; name: string; category: string; sealed_boxes: number; loose_pcs: number; total_pcs: number; min_stock_pcs: number; pcs_per_box: number; stock_status: "low" | "out" }[];
    // suggest enough whole boxes to get back to twice the minimum
    const suggest = (r: (typeof rows)[number]) => Math.max(1, Math.ceil((r.min_stock_pcs * 2 - r.total_pcs) / r.pcs_per_box));
    exportRows = rows.map((r) => ({
      Code: r.code, Product: r.name, Category: r.category, "Sealed boxes": r.sealed_boxes, "Loose pcs": r.loose_pcs,
      "Total pcs": r.total_pcs, "Minimum pcs": r.min_stock_pcs, "Suggested order (boxes)": suggest(r),
    }));
    body = rows.length ? (
      <table className="w-full">
        <thead><tr><th className={th}>Product</th><th className={thRight}>In stock</th><th className={thRight}>Minimum</th><th className={thRight}>Suggested order</th><th className={th}></th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={tr}>
              <td className={td}><Link href={`/stock/${r.id}`} className="hover:underline"><span className="font-mono text-xs text-slate-500">{r.code}</span> {r.name}</Link></td>
              <td className={tdRight}>{boxesAndPieces(r.sealed_boxes, r.loose_pcs)}</td>
              <td className={tdRight}>{count(r.min_stock_pcs)} pcs</td>
              <td className={tdRight}>{suggest(r)} box(es)</td>
              <td className={td}><StockStatusBadge status={r.stock_status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    ) : null;
  }

  if (tab === "valuation") {
    const { data } = await supabase.rpc("report_stock_valuation");
    const rows = (data ?? []) as { product_id: string; code: string; name: string; category: string; sealed_boxes: number; loose_pcs: number; total_pcs: number; purchase_price_box: number; stock_value: number }[];
    const total = rows.reduce((a, r) => a + Number(r.stock_value), 0);
    const missing = rows.filter((r) => Number(r.purchase_price_box) === 0 && r.total_pcs > 0).length;
    exportRows = rows.map((r) => ({ Code: r.code, Product: r.name, Category: r.category, "Sealed boxes": r.sealed_boxes, "Loose pcs": r.loose_pcs, "Total pcs": r.total_pcs, "Cost per box": r.purchase_price_box, Value: r.stock_value }));
    summary = (
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Stock value at purchase price" value={money(total)} tone="good" />
        <StatCard label="Products without a purchase price" value={count(missing)} tone={missing ? "warn" : "default"} />
      </div>
    );
    body = rows.length ? (
      <table className="w-full">
        <thead><tr><th className={th}>Product</th><th className={thRight}>In stock</th><th className={thRight}>Cost / box</th><th className={thRight}>Value</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.product_id} className={tr}>
              <td className={td}><Link href={`/stock/${r.product_id}`} className="hover:underline"><span className="font-mono text-xs text-slate-500">{r.code}</span> {r.name}</Link></td>
              <td className={tdRight}>{boxesAndPieces(r.sealed_boxes, r.loose_pcs)}</td>
              <td className={tdRight}>{money(r.purchase_price_box)}</td>
              <td className={tdRight}>{money(r.stock_value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    ) : null;
  }

  return (
    <>
      <PageHeader title="Reports" actions={<ExportCsvButton filename={`${tab}-report.csv`} rows={exportRows} />} />
      <div className="no-print mb-4 flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map(([key, label]) => (
          <Link
            key={key}
            href={`/reports?tab=${key}${usesDates ? `&from=${from}&to=${to}` : ""}`}
            className={cx("whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium", tab === key ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-800")}
          >
            {label}
          </Link>
        ))}
      </div>
      {usesDates && <div className="mb-4"><DateRange from={from} to={to} extra={{ tab }} /></div>}
      {summary}
      <Card>
        {body ? <TableWrap>{body}</TableWrap> : <EmptyState>Nothing to show for this period.</EmptyState>}
      </Card>
    </>
  );
}
