import Link from "next/link";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { boxesAndPieces, dateTime, signedMovement } from "@/lib/format";
import { PICKER_COLUMNS, type PickerProduct } from "@/lib/types";
import { Badge, Card, EmptyState, PageHeader, StatusBadge, TableWrap, td, tdRight, th, thRight, tr } from "@/components/ui";
import { AdjustmentForm } from "./AdjustmentForm";
import { DecisionButtons } from "./DecisionButtons";

export const metadata = { title: "Damage & corrections" };

type Row = {
  id: string; adj_type: string; sealed_boxes_delta: number; loose_pcs_delta: number; reason: string; status: string;
  requested_at: string; decided_at: string | null; decision_note: string | null;
  products: { id: string; code: string; name: string; pcs_per_box: number };
  requester: { full_name: string } | null; decider: { full_name: string } | null;
};

const SELECT = `id, adj_type, sealed_boxes_delta, loose_pcs_delta, reason, status, requested_at, decided_at, decision_note,
  products(id, code, name, pcs_per_box), requester:profiles!adjustments_requested_by_fkey(full_name), decider:profiles!adjustments_decided_by_fkey(full_name)`;

export default async function AdjustmentsPage() {
  const { supabase, profile } = await requirePermission(["requestAdjustment", "approve"]);
  const approver = can(profile.role, "approve");

  const [{ data: products }, { data: pending }, { data: history }, { data: stock }] = await Promise.all([
    supabase.from("stock_view").select(PICKER_COLUMNS).eq("active", true).order("code").limit(2000),
    supabase.from("adjustments").select(SELECT).eq("status", "pending").order("requested_at"),
    supabase.from("adjustments").select(SELECT).neq("status", "pending").order("requested_at", { ascending: false }).limit(100),
    supabase.from("stock_view").select("id, sealed_boxes, loose_pcs"),
  ]);
  const stockMap = new Map((stock ?? []).map((s) => [s.id, s]));
  const pendingRows = (pending ?? []) as unknown as Row[];
  const historyRows = (history ?? []) as unknown as Row[];
  const label = (t: string) => (t === "damage" ? <Badge tone="red">Damage</Badge> : <Badge tone="blue">Correction</Badge>);

  return (
    <>
      <PageHeader
        title="Damage & corrections"
        subtitle={approver ? "Your entries apply at once. Staff entries wait here for your approval." : "Your entries change stock only after the owner or a manager approves them."}
      />

      {can(profile.role, "requestAdjustment") && (
        <div className="mx-auto mb-6 max-w-3xl">
          <AdjustmentForm products={(products ?? []) as unknown as PickerProduct[]} autoApproved={approver} />
        </div>
      )}

      <Card title={`Waiting for approval (${pendingRows.length})`}>
        {!pendingRows.length ? (
          <EmptyState>Nothing waiting.</EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100">
            {pendingRows.map((r) => {
              const s = stockMap.get(r.products.id);
              return (
                <li key={r.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      {label(r.adj_type)}
                      <Link href={`/stock/${r.products.id}`} className="font-medium hover:underline">{r.products.code} · {r.products.name}</Link>
                      <span className="font-semibold tabular-nums">{signedMovement(r.sealed_boxes_delta, r.loose_pcs_delta)}</span>
                    </div>
                    <div className="mt-1 text-slate-600">{r.reason}</div>
                    <div className="mt-1 text-xs text-slate-500">
                      {r.requester?.full_name} · {dateTime(r.requested_at)}
                      {s && <> · now in stock: {boxesAndPieces(s.sealed_boxes, s.loose_pcs)}</>}
                    </div>
                  </div>
                  {approver && <DecisionButtons id={r.id} />}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card className="mt-6" title="History">
        {!historyRows.length ? (
          <EmptyState>No damage or corrections recorded yet.</EmptyState>
        ) : (
          <TableWrap>
            <table className="w-full">
              <thead>
                <tr>
                  <th className={th}>Requested</th><th className={th}>Type</th><th className={th}>Product</th><th className={thRight}>Change</th>
                  <th className={th}>Reason</th><th className={th}>By</th><th className={th}>Decision</th>
                </tr>
              </thead>
              <tbody>
                {historyRows.map((r) => (
                  <tr key={r.id} className={tr}>
                    <td className={td + " whitespace-nowrap"}>{dateTime(r.requested_at)}</td>
                    <td className={td}>{label(r.adj_type)}</td>
                    <td className={td}><Link href={`/stock/${r.products.id}`} className="hover:underline">{r.products.code}</Link></td>
                    <td className={tdRight + " whitespace-nowrap"}>{signedMovement(r.sealed_boxes_delta, r.loose_pcs_delta)}</td>
                    <td className={td}>{r.reason}</td>
                    <td className={td}>{r.requester?.full_name}</td>
                    <td className={td}>
                      <StatusBadge status={r.status} />
                      <div className="text-xs text-slate-500">{r.decider?.full_name}{r.decision_note ? ` – ${r.decision_note}` : ""}</div>
                    </td>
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
