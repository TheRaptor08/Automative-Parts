import Link from "next/link";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { count, dateTime, docNo } from "@/lib/format";
import { PICKER_COLUMNS, type PickerProduct } from "@/lib/types";
import { ReverseButton } from "@/components/ReverseButton";
import { Badge, Card, EmptyState, PageHeader, StatusBadge, TableWrap, td, tdRight, th, thRight, tr } from "@/components/ui";
import { BoxOpenForm } from "./BoxOpenForm";

export const metadata = { title: "Open boxes" };

export default async function BoxOpeningPage() {
  const { supabase, profile } = await requirePermission("openBox");
  const [{ data: products }, { data: recent }] = await Promise.all([
    supabase.from("stock_view").select(PICKER_COLUMNS).eq("active", true).order("code").limit(2000),
    supabase
      .from("box_openings")
      .select("id, doc_no, boxes, reason, sale_id, status, created_at, products(id, code, name, pcs_per_box), profiles!box_openings_created_by_fkey(full_name), sales(doc_no)")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  type Row = {
    id: string; doc_no: number; boxes: number; reason: string | null; sale_id: string | null; status: string; created_at: string;
    products: { id: string; code: string; name: string; pcs_per_box: number };
    profiles: { full_name: string } | null; sales: { doc_no: number } | null;
  };
  const rows = (recent ?? []) as unknown as Row[];
  const mayReverse = can(profile.role, "reverse");

  return (
    <>
      <PageHeader title="Open boxes" subtitle="Turn sealed boxes into loose pieces, with a record of who did it" />
      <div className="mx-auto max-w-3xl">
        <BoxOpenForm products={(products ?? []) as unknown as PickerProduct[]} />
      </div>
      <Card className="mt-6" title="Recent box openings">
        {!rows.length ? (
          <EmptyState>No boxes opened yet.</EmptyState>
        ) : (
          <TableWrap>
            <table className="w-full">
              <thead>
                <tr>
                  <th className={th}>When</th><th className={th}>Product</th><th className={thRight}>Boxes</th>
                  <th className={thRight}>Pcs added</th><th className={th}>Why</th><th className={th}>By</th><th className={th}></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className={tr}>
                    <td className={td + " whitespace-nowrap"}>{dateTime(r.created_at)}</td>
                    <td className={td}>
                      <Link href={`/stock/${r.products.id}`} className="hover:underline">
                        <span className="font-mono text-xs text-slate-500">{r.products.code}</span> {r.products.name}
                      </Link>
                    </td>
                    <td className={tdRight}>{r.boxes}</td>
                    <td className={tdRight}>+{count(r.boxes * r.products.pcs_per_box)}</td>
                    <td className={td}>
                      {r.sale_id ? (
                        <Link href={`/sales/${r.sale_id}`} className="text-brand-700 hover:underline">
                          <Badge tone="blue">Auto</Badge> for sale {r.sales ? docNo("S", r.sales.doc_no) : ""}
                        </Link>
                      ) : r.reason ?? "—"}
                    </td>
                    <td className={td}>{r.profiles?.full_name ?? "—"}</td>
                    <td className={td}>
                      {r.status === "reversed" ? <StatusBadge status="reversed" /> : mayReverse && !r.sale_id && <ReverseButton type="box_opening" id={r.id} />}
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
