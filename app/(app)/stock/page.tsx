import Link from "next/link";
import { Search } from "lucide-react";
import { getSession } from "@/lib/auth";
import { count } from "@/lib/format";
import type { StockRow } from "@/lib/types";
import {
  buttonClass, Card, CategoryBadge, EmptyState, inputClass, PageHeader, StockStatusBadge,
  TableWrap, td, tdRight, th, thRight, tr,
} from "@/components/ui";
import { ExportCsvButton } from "@/components/ExportCsvButton";

export const metadata = { title: "Stock" };

export default async function StockPage({
  searchParams,
}: { searchParams: Promise<{ q?: string; cat?: string; status?: string; inactive?: string }> }) {
  const { supabase } = await getSession();
  const { q = "", cat = "", status = "", inactive } = await searchParams;

  let query = supabase.from("stock_view").select("*").order("code").limit(1000);
  if (!inactive) query = query.eq("active", true);
  if (cat) query = query.eq("category_code", cat);
  if (status === "low") query = query.in("stock_status", ["low", "out"]);
  else if (status === "out") query = query.eq("stock_status", "out");
  const term = q.trim().replace(/[%,()"\\*]/g, " ").trim();
  if (term) {
    query = query.or(`code.ilike."%${term}%",name.ilike."%${term}%",barcode.eq."${term}",compatibility.ilike."%${term}%"`);
  }

  const { data } = await query;
  const rows = (data ?? []) as StockRow[];
  const totalPcs = rows.reduce((a, r) => a + r.total_pcs, 0);

  return (
    <>
      <PageHeader
        title="Stock"
        subtitle={`${count(rows.length)} products · ${count(totalPcs)} pieces`}
        actions={
          <ExportCsvButton
            filename="stock.csv"
            rows={rows.map((r) => ({
              Code: r.code, Product: r.name, Category: r.category, "Pcs per box": r.pcs_per_box,
              "Sealed boxes": r.sealed_boxes, "Loose pcs": r.loose_pcs, "Total pcs": r.total_pcs,
              "Minimum pcs": r.min_stock_pcs, Status: r.stock_status,
            }))}
          />
        }
      />

      <form className="mb-4 grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]" method="get">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input name="q" defaultValue={q} placeholder="Search code, name, vehicle or barcode" className={inputClass + " pl-9"} />
        </div>
        <select name="cat" defaultValue={cat} className={inputClass}>
          <option value="">All categories</option>
          <option value="2W">Two-wheeler parts</option>
          <option value="4W">Four-wheeler parts</option>
          <option value="MT">Two-wheeler maintenance</option>
        </select>
        <select name="status" defaultValue={status} className={inputClass}>
          <option value="">Any stock level</option>
          <option value="low">Low or out of stock</option>
          <option value="out">Out of stock</option>
        </select>
        <button className={buttonClass("secondary")}>Filter</button>
      </form>

      <Card>
        {!rows.length ? (
          <EmptyState>No products found.</EmptyState>
        ) : (
          <TableWrap>
            <table className="w-full">
              <thead>
                <tr>
                  <th className={th}>Code</th>
                  <th className={th}>Product</th>
                  <th className={thRight}>Sealed boxes</th>
                  <th className={thRight}>Loose pcs</th>
                  <th className={thRight}>Total pcs</th>
                  <th className={th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className={tr}>
                    <td className={td + " font-mono text-xs"}>
                      <Link href={`/stock/${r.id}`} className="hover:underline">{r.code}</Link>
                    </td>
                    <td className={td}>
                      <Link href={`/stock/${r.id}`} className="font-medium text-slate-900 hover:underline">{r.name}</Link>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                        <CategoryBadge code={r.category_code} />
                        {r.pcs_per_box} pcs/box{r.vehicle_type ? ` · ${r.vehicle_type}` : ""}
                        {!r.active && " · inactive"}
                      </div>
                    </td>
                    <td className={tdRight + " font-semibold"}>{count(r.sealed_boxes)}</td>
                    <td className={tdRight + " font-semibold"}>{count(r.loose_pcs)}</td>
                    <td className={tdRight}>{count(r.total_pcs)}</td>
                    <td className={td}><StockStatusBadge status={r.stock_status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
      </Card>
      <p className="mt-3 text-xs text-slate-500">
        <Link href={inactive ? "/stock" : "/stock?inactive=1"} className="hover:underline">
          {inactive ? "Hide inactive products" : "Show inactive products too"}
        </Link>
      </p>
    </>
  );
}
