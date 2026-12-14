import Link from "next/link";
import { Plus, Upload, Search } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { money } from "@/lib/format";
import {
  Badge, buttonClass, Card, CategoryBadge, EmptyState, inputClass, LinkButton, PageHeader,
  TableWrap, td, tdRight, th, thRight, tr,
} from "@/components/ui";

export const metadata = { title: "Products" };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { supabase } = await requirePermission("manageProducts");
  const { q = "" } = await searchParams;

  let query = supabase
    .from("products")
    .select("id, code, name, pcs_per_box, selling_price_box, selling_price_piece, min_stock_pcs, active, categories(short_code), product_costs(purchase_price_box)")
    .order("code")
    .limit(1000);
  const term = q.trim().replace(/[%,()"\\*]/g, " ").trim();
  if (term) query = query.or(`code.ilike."%${term}%",name.ilike."%${term}%"`);
  const { data } = await query;

  type Row = {
    id: string; code: string; name: string; pcs_per_box: number; selling_price_box: number;
    selling_price_piece: number; min_stock_pcs: number; active: boolean;
    categories: { short_code: string } | null; product_costs: { purchase_price_box: number } | null;
  };
  const rows = (data ?? []) as unknown as Row[];

  return (
    <>
      <PageHeader
        title="Products"
        subtitle="Product master: codes, box sizes, prices and minimum stock"
        actions={
          <>
            <LinkButton href="/products/import" variant="secondary"><Upload className="h-4 w-4" /> Import CSV</LinkButton>
            <LinkButton href="/products/new"><Plus className="h-4 w-4" /> Add product</LinkButton>
          </>
        }
      />
      <form className="mb-4 flex gap-2" method="get">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input name="q" defaultValue={q} placeholder="Search code or name" className={inputClass + " pl-9"} />
        </div>
        <button className={buttonClass("secondary")}>Search</button>
      </form>
      <Card>
        {!rows.length ? (
          <EmptyState>
            No products yet. <Link href="/products/new" className="text-brand-700 hover:underline">Add one</Link> or{" "}
            <Link href="/products/import" className="text-brand-700 hover:underline">import your list</Link>.
          </EmptyState>
        ) : (
          <TableWrap>
            <table className="w-full">
              <thead>
                <tr>
                  <th className={th}>Code</th>
                  <th className={th}>Product</th>
                  <th className={thRight}>Pcs/box</th>
                  <th className={thRight}>Box price</th>
                  <th className={thRight}>Piece price</th>
                  <th className={thRight}>Cost / box</th>
                  <th className={thRight}>Min pcs</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className={tr}>
                    <td className={td + " font-mono text-xs"}><Link href={`/products/${r.id}`} className="hover:underline">{r.code}</Link></td>
                    <td className={td}>
                      <Link href={`/products/${r.id}`} className="font-medium hover:underline">{r.name}</Link>{" "}
                      {r.categories && <CategoryBadge code={r.categories.short_code} />} {!r.active && <Badge>Inactive</Badge>}
                    </td>
                    <td className={tdRight}>{r.pcs_per_box}</td>
                    <td className={tdRight}>{money(r.selling_price_box)}</td>
                    <td className={tdRight}>{money(r.selling_price_piece)}</td>
                    <td className={tdRight}>{r.product_costs ? money(r.product_costs.purchase_price_box) : "—"}</td>
                    <td className={tdRight}>{r.min_stock_pcs}</td>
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
