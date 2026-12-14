import Link from "next/link";
import { ShoppingCart, Truck, PackageOpen, ShieldAlert } from "lucide-react";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { boxesAndPieces, count, dateTime, money, MOVEMENT_LABELS, signedMovement } from "@/lib/format";
import {
  Card, CategoryBadge, EmptyState, LinkButton, PageHeader, StatCard, StockStatusBadge,
  TableWrap, td, tdRight, th, thRight, tr,
} from "@/components/ui";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const { supabase, profile } = await getSession();
  const role = profile!.role;
  const { denied } = await searchParams;

  const [{ data: summary }, { data: low }, { data: moves }] = await Promise.all([
    supabase.rpc("dashboard_summary"),
    supabase
      .from("stock_view")
      .select("id, code, name, category_code, sealed_boxes, loose_pcs, total_pcs, min_stock_pcs, stock_status")
      .eq("active", true)
      .in("stock_status", ["low", "out"])
      .order("total_pcs")
      .limit(10),
    supabase
      .from("movement_view")
      .select("id, code, product_name, product_id, movement_type, sealed_boxes_delta, loose_pcs_delta, created_by_name, created_at")
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const s = (summary ?? {}) as Record<string, number>;

  return (
    <>
      <PageHeader
        title={`Hello, ${profile!.full_name.split(" ")[0] || "there"}`}
        subtitle="Live stock across all products"
        actions={
          <>
            {can(role, "sell") && <LinkButton href="/sales/new"><ShoppingCart className="h-4 w-4" /> New sale</LinkButton>}
            {can(role, "purchase") && <LinkButton href="/purchases/new" variant="secondary"><Truck className="h-4 w-4" /> New purchase</LinkButton>}
            {can(role, "openBox") && <LinkButton href="/box-opening" variant="secondary"><PackageOpen className="h-4 w-4" /> Open box</LinkButton>}
            {can(role, "requestAdjustment") && <LinkButton href="/adjustments" variant="secondary"><ShieldAlert className="h-4 w-4" /> Report damage</LinkButton>}
          </>
        }
      />

      {denied && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Your role does not have access to that page.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Active products" value={count(s.active_products)} href="/stock" />
        <StatCard label="Total pieces in stock" value={count(s.total_pcs)} href="/stock" />
        <StatCard label="Low-stock products" value={count(s.low_stock)} tone={s.low_stock ? "warn" : "default"} href="/stock?status=low" />
        <StatCard label="Out-of-stock products" value={count(s.out_of_stock)} tone={s.out_of_stock ? "danger" : "default"} href="/stock?status=out" />
        {"today_sales" in s && (
          <>
            <StatCard label="Sales today" value={money(s.today_sales)} tone="good" href="/sales" />
            <StatCard label="Bills today" value={count(s.today_bills)} href="/sales" />
          </>
        )}
        {can(role, "approve") && (
          <StatCard label="Waiting for your approval" value={count(s.pending_adjustments)} tone={s.pending_adjustments ? "warn" : "default"} href="/adjustments" />
        )}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card title="Needs reordering" actions={<Link href="/stock?status=low" className="text-sm text-brand-700 hover:underline">See all</Link>}>
          {!low?.length ? (
            <EmptyState>Everything is above its minimum stock level.</EmptyState>
          ) : (
            <TableWrap>
              <table className="w-full">
                <thead><tr><th className={th}>Product</th><th className={thRight}>In stock</th><th className={thRight}>Minimum</th><th className={th}></th></tr></thead>
                <tbody>
                  {low.map((p) => (
                    <tr key={p.id} className={tr}>
                      <td className={td}>
                        <Link href={`/stock/${p.id}`} className="hover:underline">
                          <span className="font-mono text-xs text-slate-500">{p.code}</span> {p.name}
                        </Link>{" "}
                        <CategoryBadge code={p.category_code} />
                      </td>
                      <td className={tdRight}>{boxesAndPieces(p.sealed_boxes, p.loose_pcs)}</td>
                      <td className={tdRight}>{count(p.min_stock_pcs)} pcs</td>
                      <td className={td}><StockStatusBadge status={p.stock_status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          )}
        </Card>

        <Card title="Latest stock changes">
          {!moves?.length ? (
            <EmptyState>No stock changes yet.</EmptyState>
          ) : (
            <ul className="divide-y divide-slate-100">
              {moves.map((m) => (
                <li key={m.id} className="flex items-start justify-between gap-3 px-4 py-2.5 text-sm">
                  <div className="min-w-0">
                    <Link href={`/stock/${m.product_id}`} className="font-medium hover:underline">
                      {m.code} · {m.product_name}
                    </Link>
                    <div className="text-xs text-slate-500">
                      {MOVEMENT_LABELS[m.movement_type]} · {m.created_by_name ?? "System"} · {dateTime(m.created_at)}
                    </div>
                  </div>
                  <span className={"shrink-0 tabular-nums " + (m.sealed_boxes_delta < 0 || m.loose_pcs_delta < 0 ? "text-slate-700" : "text-emerald-700")}>
                    {signedMovement(m.sealed_boxes_delta, m.loose_pcs_delta)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
