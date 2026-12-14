"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Party } from "@/lib/types";
import { Badge, buttonClass, Card, EmptyState, ErrorBox, Field, inputClass, TableWrap, td, th, tr } from "./ui";

const CUSTOMER_TYPES = ["retail", "garage", "dealer", "fleet", "other"];

export function PartyManager({ kind, rows }: { kind: "customers" | "suppliers"; rows: Party[] }) {
  const router = useRouter();
  const isCustomer = kind === "customers";
  const noun = isCustomer ? "customer" : "supplier";
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Partial<Party> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return rows;
    return rows.filter((r) => [r.name, r.phone, r.gstin].some((v) => v?.toLowerCase().includes(t)));
  }, [rows, q]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const record: Record<string, unknown> = {
      name: editing.name?.trim(),
      phone: editing.phone?.trim() || null,
      gstin: editing.gstin?.trim().toUpperCase() || null,
      address: editing.address?.trim() || null,
      notes: editing.notes?.trim() || null,
      active: editing.active ?? true,
    };
    if (isCustomer) record.customer_type = editing.customer_type || "retail";
    else record.email = editing.email?.trim() || null;

    const { error } = editing.id
      ? await supabase.from(kind).update(record).eq("id", editing.id)
      : await supabase.from(kind).insert(record);
    setBusy(false);
    if (error) return setError(error.message);
    setEditing(null);
    router.refresh();
  }

  const set = (k: keyof Party, v: unknown) => setEditing((e) => ({ ...e, [k]: v }));

  return (
    <>
      <div className="mb-4 flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone or GSTIN" className={inputClass + " pl-9"} />
        </div>
        <button className={buttonClass("primary")} onClick={() => { setError(null); setEditing({ active: true, customer_type: "retail" }); }}>
          <Plus className="h-4 w-4" /> Add {noun}
        </button>
      </div>

      <Card>
        {!list.length ? (
          <EmptyState>No {kind} yet.</EmptyState>
        ) : (
          <TableWrap>
            <table className="w-full">
              <thead>
                <tr>
                  <th className={th}>Name</th>{isCustomer && <th className={th}>Type</th>}
                  <th className={th}>Phone</th><th className={th}>GSTIN</th><th className={th}></th>
                </tr>
              </thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.id} className={tr}>
                    <td className={td}>
                      <span className="font-medium">{r.name}</span> {!r.active && <Badge>Inactive</Badge>}
                      {r.address && <div className="text-xs text-slate-500">{r.address}</div>}
                    </td>
                    {isCustomer && <td className={td + " capitalize"}>{r.customer_type}</td>}
                    <td className={td}>{r.phone ?? "—"}</td>
                    <td className={td + " font-mono text-xs"}>{r.gstin ?? "—"}</td>
                    <td className={td + " text-right"}>
                      <button className={buttonClass("ghost", "sm")} onClick={() => { setError(null); setEditing(r); }}>
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
      </Card>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-4 sm:items-center">
          <form onSubmit={save} className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-semibold">{editing.id ? `Edit ${noun}` : `Add ${noun}`}</h3>
            <Field label="Name"><input className={inputClass} required autoFocus value={editing.name ?? ""} onChange={(e) => set("name", e.target.value)} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              {isCustomer ? (
                <Field label="Type">
                  <select className={inputClass + " capitalize"} value={editing.customer_type ?? "retail"} onChange={(e) => set("customer_type", e.target.value)}>
                    {CUSTOMER_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </Field>
              ) : (
                <Field label="Email"><input type="email" className={inputClass} value={editing.email ?? ""} onChange={(e) => set("email", e.target.value)} /></Field>
              )}
              <Field label="Phone"><input type="tel" className={inputClass} value={editing.phone ?? ""} onChange={(e) => set("phone", e.target.value)} /></Field>
              <Field label="GSTIN"><input className={inputClass + " uppercase"} value={editing.gstin ?? ""} onChange={(e) => set("gstin", e.target.value)} /></Field>
              <Field label="Status">
                <select className={inputClass} value={editing.active === false ? "0" : "1"} onChange={(e) => set("active", e.target.value === "1")}>
                  <option value="1">Active</option>
                  <option value="0">Inactive</option>
                </select>
              </Field>
            </div>
            <Field label="Address"><input className={inputClass} value={editing.address ?? ""} onChange={(e) => set("address", e.target.value)} /></Field>
            <Field label="Notes"><input className={inputClass} value={editing.notes ?? ""} onChange={(e) => set("notes", e.target.value)} /></Field>
            <ErrorBox message={error} />
            <div className="flex justify-end gap-2">
              <button type="button" className={buttonClass("secondary")} onClick={() => setEditing(null)}>Cancel</button>
              <button className={buttonClass("primary")} disabled={busy}>{busy ? "Saving…" : "Save"}</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
