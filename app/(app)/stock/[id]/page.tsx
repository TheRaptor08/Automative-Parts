import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { boxesAndPieces, count, dateTime, money, MOVEMENT_LABELS, signedMovement } from "@/lib/format";
import type { StockRow } from "@/lib/types";
import {
  Badge, Card, CategoryBadge, EmptyState, LinkButton, PageHeader, StatCard, StockStatusBadge,
  TableWrap, td, tdRight, th, thRight, tr,
} from "@/components/ui";

const SOURCE_LINKS: Record<string, string> = {
  sales: "/sales/",
  purchases: "/purchases/",
  returns: "/returns/",
};

export default async function ProductStockPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getSession();
  const role = profile!.role;

  const { data: p } = await supabase.from("stock_view").select("*").eq("id", id).maybeSingle<StockRow>();
  if (!p) notFound();

  const [{ data: moves }, { data: cost }] = await Promise.all([
    supabase
      .from("movement_view")
      .select("id, movement_type, sealed_boxes_delta, loose_pcs_delta, pcs_delta, source_table, source_id, note, created_by_name, created_at")
      .eq("product_id", id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(300),
    can(role, "viewCosts")
      ? supabase.from("product_costs").select("purchase_price_box").eq("product_id", id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  return (
    <>
      <PageHeader
        title={p.name}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{p.code}</span>
            <CategoryBadge code={p.category_code} />
            <StockStatusBadge status={p.stock_status} />
            {!p.active && <Badge>Inactive</Badge>}
          </span>
        }
        actions={can(role, "manageProducts") && (
          <LinkButton href={`/products/${p.id}`} variant="secondary"><Pencil className="h-4 w-4" /> Edit product</LinkButton>
        )}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Sealed boxes" value={count(p.sealed_boxes)} />
        <StatCard label="Loose pieces" value={count(p.loose_pcs)} />
        <StatCard label="Total pieces" value={count(p.total_pcs)} tone={p.stock_status === "out" ? "danger" : p.stock_status === "low" ? "warn" : "default"} />
        <StatCard label="Minimum stock" value={`${count(p.min_stock_pcs)} pcs`} />
      </div>

      <Card className="mt-6" title="Details">
        <dl className="grid gap-x-6 gap-y-3 p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <Detail label="Pieces per box" value={p.pcs_per_box} />
          <Detail label="Selling price" value={`${money(p.selling_price_box)} / box · ${money(p.selling_price_piece)} / pc`} />
          {cost && <Detail label="Purchase price" value={`${money(cost.purchase_price_box)} / box`} />}
          <Detail label="Vehicle type" value={p.vehicle_type} />
          <Detail label="Fits" value={p.compatibility} />
          <Detail label="Barcode" value={p.barcode} />
        </dl>
      </Card>

      <Card className="mt-6" title="Stock history">
        {!moves?.length ? (
          <EmptyState>No stock changes yet.</EmptyState>
        ) : (
          <TableWrap>
            <table className="w-full">
              <thead>
                <tr>
                  <th className={th}>When</th>
                  <th className={th}>What</th>
                  <th className={thRight}>Change</th>
                  <th className={thRight}>Pcs</th>
                  <th className={th}>By</th>
                  <th className={th}>Note</th>
                </tr>
              </thead>
              <tbody>
                {moves.map((m) => {
                  const link = m.source_table && SOURCE_LINKS[m.source_table] ? SOURCE_LINKS[m.source_table] + m.source_id : null;
                  return (
                    <tr key={m.id} className={tr}>
                      <td className={td + " whitespace-nowrap"}>{dateTime(m.created_at)}</td>
                      <td className={td}>
                        {link ? <Link href={link} className="text-brand-700 hover:underline">{MOVEMENT_LABELS[m.movement_type]}</Link> : MOVEMENT_LABELS[m.movement_type]}
                      </td>
                      <td className={tdRight + " whitespace-nowrap"}>{signedMovement(m.sealed_boxes_delta, m.loose_pcs_delta)}</td>
                      <td className={tdRight + (m.pcs_delta < 0 ? " text-red-600" : m.pcs_delta > 0 ? " text-emerald-700" : "")}>
                        {m.pcs_delta > 0 ? "+" : ""}{count(m.pcs_delta)}
                      </td>
                      <td className={td}>{m.created_by_name ?? "—"}</td>
                      <td className={td + " text-slate-500"}>{m.note}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableWrap>
        )}
      </Card>
      <p className="mt-3 text-xs text-slate-500">Now: {boxesAndPieces(p.sealed_boxes, p.loose_pcs)}</p>
    </>
  );
}

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-slate-800">{value || "—"}</dd>
    </div>
  );
}
