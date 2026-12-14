"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { PickerProduct } from "@/lib/types";
import { count, money, todayIST } from "@/lib/format";
import { ProductPicker } from "@/components/ProductPicker";
import { buttonClass, Card, cx, ErrorBox, Field, inputClass } from "@/components/ui";

type ReturnType = "sale_return" | "purchase_return";
export interface ReturnLine { key: number; productId: string | null; boxes: number | ""; loose: number | ""; amount: number | ""; restock: boolean }

let nextKey = 1000;
const newLine = (): ReturnLine => ({ key: nextKey++, productId: null, boxes: "", loose: "", amount: "", restock: true });

export function ReturnForm({
  products, customers, suppliers, allowed, initial,
}: {
  products: PickerProduct[];
  customers: { id: string; name: string }[];
  suppliers: { id: string; name: string }[];
  allowed: ReturnType[];
  initial: {
    type: ReturnType; customerId?: string; supplierId?: string; partyName?: string;
    saleId?: string; purchaseId?: string; refNo?: string; lines: ReturnLine[]; linkedLabel?: string;
  };
}) {
  const router = useRouter();
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const [type, setType] = useState<ReturnType>(initial.type);
  const [customerId, setCustomerId] = useState(initial.customerId ?? "");
  const [supplierId, setSupplierId] = useState(initial.supplierId ?? "");
  const [partyName, setPartyName] = useState(initial.partyName ?? "");
  const [refNo, setRefNo] = useState(initial.refNo ?? "");
  const [returnDate, setReturnDate] = useState(todayIST());
  const [reason, setReason] = useState("");
  const [lines, setLines] = useState<ReturnLine[]>(initial.lines.length ? initial.lines : [newLine()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const linked = type === "sale_return" ? initial.saleId : initial.purchaseId;

  const update = (key: number, patch: Partial<ReturnLine>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const isCustomer = type === "sale_return";
  const valid = lines.filter((l) => l.productId && (Number(l.boxes) > 0 || Number(l.loose) > 0));
  const total = valid.reduce((a, l) => a + (Number(l.amount) || 0), 0);
  const ready = valid.length > 0 && reason.trim() && (isCustomer || supplierId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { data, error } = await createClient().rpc("post_return", {
      p: {
        return_type: type,
        customer_id: isCustomer ? customerId || null : null,
        party_name: isCustomer && !customerId ? partyName : null,
        supplier_id: isCustomer ? null : supplierId,
        sale_id: isCustomer ? initial.saleId ?? null : null,
        purchase_id: isCustomer ? null : initial.purchaseId ?? null,
        ref_no: refNo,
        return_date: returnDate,
        reason,
        items: valid.map((l) => ({
          product_id: l.productId, boxes: Number(l.boxes) || 0, loose_pcs: Number(l.loose) || 0,
          amount: Number(l.amount) || 0, restock: isCustomer ? l.restock : false,
        })),
      },
    });
    setBusy(false);
    if (error) return setError(error.message);
    router.push(`/returns/${data}?saved=1`);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      {allowed.length > 1 && !linked && (
        <div className="flex rounded-lg border border-slate-300 bg-white p-0.5">
          {allowed.map((t) => (
            <button key={t} type="button" onClick={() => setType(t)}
              className={cx("flex-1 rounded-md py-2 text-sm font-medium", type === t ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100")}>
              {t === "sale_return" ? "Customer return (stock comes in)" : "Return to supplier (stock goes out)"}
            </button>
          ))}
        </div>
      )}

      <Card title={isCustomer ? "Customer" : "Supplier"}>
        <div className="grid gap-4 p-4 sm:grid-cols-2">
          {linked && <p className="text-sm text-slate-600 sm:col-span-2">Linked to {initial.linkedLabel}.</p>}
          {isCustomer ? (
            <>
              <Field label="Customer">
                <select className={inputClass} value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                  <option value="">Walk-in / not in list</option>
                  {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              {!customerId && (
                <Field label="Customer name">
                  <input className={inputClass} value={partyName} onChange={(e) => setPartyName(e.target.value)} placeholder="Walk-in customer" />
                </Field>
              )}
            </>
          ) : (
            <Field label="Supplier">
              <select className={inputClass} required value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                <option value="">Choose…</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
          )}
          <Field label={isCustomer ? "Credit note no. (optional)" : "Debit note no. (optional)"}>
            <input className={inputClass} value={refNo} onChange={(e) => setRefNo(e.target.value)} />
          </Field>
          <Field label="Date">
            <input type="date" className={inputClass} value={returnDate} max={todayIST()} onChange={(e) => setReturnDate(e.target.value)} />
          </Field>
          <Field label="Reason" className="sm:col-span-2">
            <input className={inputClass} required value={reason} onChange={(e) => setReason(e.target.value)} placeholder={isCustomer ? "e.g. Wrong part, not fitting" : "e.g. Defective batch"} />
          </Field>
        </div>
      </Card>

      <Card title="Products">
        <div className="divide-y divide-slate-100">
          {lines.map((l) => {
            const p = l.productId ? byId.get(l.productId) : undefined;
            const pcs = p ? (Number(l.boxes) || 0) * p.pcs_per_box + (Number(l.loose) || 0) : 0;
            return (
              <div key={l.key} className="space-y-3 p-4">
                <div className="flex items-start gap-2">
                  <div className="flex-1">
                    <ProductPicker products={products} value={l.productId} onChange={(prod) => update(l.key, { productId: prod?.id ?? null })} />
                  </div>
                  {lines.length > 1 && (
                    <button type="button" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label="Remove line">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <Field label="Boxes">
                    <input type="number" inputMode="numeric" min={0} step={1} className={inputClass} value={l.boxes}
                      onChange={(e) => update(l.key, { boxes: e.target.value === "" ? "" : Math.floor(Number(e.target.value)) })} />
                  </Field>
                  <Field label="Loose pcs">
                    <input type="number" inputMode="numeric" min={0} step={1} className={inputClass} value={l.loose}
                      onChange={(e) => update(l.key, { loose: e.target.value === "" ? "" : Math.floor(Number(e.target.value)) })} />
                  </Field>
                  <Field label="Value (₹)">
                    <input type="number" inputMode="decimal" min={0} step="0.01" className={inputClass} value={l.amount}
                      onChange={(e) => update(l.key, { amount: e.target.value === "" ? "" : Number(e.target.value) })} />
                  </Field>
                </div>
                {isCustomer && (
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={l.restock} onChange={(e) => update(l.key, { restock: e.target.checked })} className="h-4 w-4 rounded border-slate-300" />
                    Good condition – put back into stock
                    {!l.restock && <span className="text-xs text-amber-700">(damaged: recorded, not added to stock)</span>}
                  </label>
                )}
                {pcs > 0 && (
                  <p className={cx("text-xs", isCustomer ? (l.restock ? "text-emerald-700" : "text-slate-500") : "text-slate-700")}>
                    {isCustomer ? (l.restock ? `+${count(pcs)} pcs back into stock` : `${count(pcs)} pcs not restocked`) : `−${count(pcs)} pcs out of stock`}
                  </p>
                )}
              </div>
            );
          })}
        </div>
        <div className="border-t border-slate-100 p-4">
          <button type="button" className={buttonClass("secondary", "sm")} onClick={() => setLines((ls) => [...ls, newLine()])}>
            <Plus className="h-3.5 w-3.5" /> Add product
          </button>
        </div>
      </Card>

      <ErrorBox message={error} />
      <div className="sticky bottom-0 -mx-4 flex items-center justify-between gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <div className="text-lg font-semibold tabular-nums">{money(total)}</div>
        <button className={buttonClass("primary")} disabled={!ready || busy}>{busy ? "Saving…" : "Confirm return"}</button>
      </div>
    </form>
  );
}
