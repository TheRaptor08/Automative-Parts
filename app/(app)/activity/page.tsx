import Link from "next/link";
import { requirePermission } from "@/lib/auth";
import { dateTime, daysAgoIST, todayIST } from "@/lib/format";
import { Badge, buttonClass, Card, EmptyState, inputClass, PageHeader, TableWrap, td, th, tr } from "@/components/ui";

export const metadata = { title: "Activity log" };

const ENTITY_LINKS: Record<string, string> = {
  sale: "/sales/", purchase: "/purchases/", return: "/returns/", product: "/stock/",
};
const ACTION_TONE: Record<string, "green" | "blue" | "red" | "amber" | "gray"> = {
  create: "green", update: "blue", reverse: "red", reject: "gray", approve: "green", request: "amber", import: "blue",
};
const PAGE = 100;

export default async function ActivityPage({
  searchParams,
}: { searchParams: Promise<{ user?: string; entity?: string; from?: string; to?: string; page?: string }> }) {
  const { supabase } = await requirePermission("activity");
  const sp = await searchParams;
  const from = sp.from ?? daysAgoIST(7);
  const to = sp.to ?? todayIST();
  const page = Math.max(0, Number(sp.page ?? 0) || 0);

  const { data: users } = await supabase.from("profiles").select("id, full_name").order("full_name");

  let q = supabase
    .from("activity_log")
    .select("id, action, entity, entity_id, summary, created_at, profiles(full_name)")
    .gte("created_at", `${from}T00:00:00+05:30`)
    .lte("created_at", `${to}T23:59:59.999+05:30`)
    .order("created_at", { ascending: false })
    .range(page * PAGE, page * PAGE + PAGE);
  if (sp.user) q = q.eq("actor", sp.user);
  if (sp.entity) q = q.eq("entity", sp.entity);
  const { data } = await q;

  type Row = { id: number; action: string; entity: string; entity_id: string | null; summary: string; created_at: string; profiles: { full_name: string } | null };
  const all = (data ?? []) as unknown as Row[];
  const rows = all.slice(0, PAGE);
  const hasMore = all.length > PAGE;
  const qs = (p: number) => new URLSearchParams({ ...(sp.user && { user: sp.user }), ...(sp.entity && { entity: sp.entity }), from, to, page: String(p) }).toString();

  return (
    <>
      <PageHeader title="Activity log" subtitle="Every entry, edit, approval and reversal, with who did it and when. It cannot be edited or deleted." />
      <form method="get" className="mb-4 grid gap-2 sm:grid-cols-[1fr_1fr_auto_auto_auto]">
        <select name="user" defaultValue={sp.user ?? ""} className={inputClass}>
          <option value="">Everyone</option>
          {(users ?? []).map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
        </select>
        <select name="entity" defaultValue={sp.entity ?? ""} className={inputClass}>
          <option value="">All kinds</option>
          {["sale", "purchase", "return", "box_opening", "adjustment", "product", "customer", "supplier", "user"].map((e) => (
            <option key={e} value={e}>{e.replace("_", " ")}</option>
          ))}
        </select>
        <input type="date" name="from" defaultValue={from} className={inputClass} />
        <input type="date" name="to" defaultValue={to} className={inputClass} />
        <button className={buttonClass("secondary")}>Filter</button>
      </form>
      <Card>
        {!rows.length ? (
          <EmptyState>No activity for these filters.</EmptyState>
        ) : (
          <TableWrap>
            <table className="w-full">
              <thead><tr><th className={th}>When</th><th className={th}>Who</th><th className={th}>Action</th><th className={th}>Details</th></tr></thead>
              <tbody>
                {rows.map((r) => {
                  const link = r.entity_id && ENTITY_LINKS[r.entity] ? ENTITY_LINKS[r.entity] + r.entity_id : null;
                  return (
                    <tr key={r.id} className={tr}>
                      <td className={td + " whitespace-nowrap"}>{dateTime(r.created_at)}</td>
                      <td className={td + " whitespace-nowrap"}>{r.profiles?.full_name ?? "System"}</td>
                      <td className={td}><Badge tone={ACTION_TONE[r.action] ?? "gray"}>{r.action}</Badge></td>
                      <td className={td}>{link ? <Link href={link} className="hover:underline">{r.summary}</Link> : r.summary}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableWrap>
        )}
      </Card>
      <div className="mt-4 flex justify-between">
        {page > 0 ? <Link className={buttonClass("secondary", "sm")} href={`/activity?${qs(page - 1)}`}>Newer</Link> : <span />}
        {hasMore && <Link className={buttonClass("secondary", "sm")} href={`/activity?${qs(page + 1)}`}>Older</Link>}
      </div>
    </>
  );
}
