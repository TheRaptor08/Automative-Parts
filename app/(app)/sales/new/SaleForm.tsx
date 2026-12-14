"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { PickerProduct } from "@/lib/types";
import { boxesAndPieces, count, money, todayIST } from "@/lib/format";
import { ProductPicker } from "@/components/ProductPicker";
import { buttonClass, Card, cx, ErrorBox, Field, inputClass } from "@/components/ui";

type Unit = "box" | "piece";
interface Line { key: number; productId: string | null; unit: Unit; qty: number | ""; price: number | "" }

let nextKey = 1;
const newLine = (): Line => ({ key: nextKey++, productId: null, unit: "box", qty: "", price: "" });

export function SaleForm({ products, customers }: {
  products: PickerProduct[];
  customers: { id: string; name: string; customer_type: string }[];
}) {
  const router = useRouter();
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const [customerId, setCustomerId] = useState("");
  const [walkIn, setWalkIn] = useState("");
  const [billNo, setBillNo] = useState("");
  const [saleDate, setSaleDate] = useState(todayIST());
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<Line[]>([newLine()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (key: number, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  // Walk through the lines in order, using up stock the same way the database will.
  const preview = useMemo(() => {
    const left = new Map<string, { boxes: number; loose: number }>();
    return lines.map((l) => {
      const p = l.productId ? byId.get(l.productId) : undefined;
      const qty = Number(l.qty) || 0;
      if (!p || qty <= 0) return { pcs: 0, open: 0, problem: null as string | null, amount: 0 };
      const s = left.get(p.id) ?? { boxes: p.sealed_boxes, loose: p.loose_pcs };
      let open = 0;
      let problem: string | null = null;
      if (l.unit === "box") {
        if (s.boxes < qty) problem = `Only ${s.boxes} sealed box(es) left. Sell the rest as pieces.`;
        else s.boxes -= qty;
      } else {
        if (s.loose < qty) {
          open = Math.ceil((qty - s.loose) / p.pcs_per_box);
          if (s.boxes < open) {
            problem = `Only ${count(s.boxes * p.pcs_per_box + s.loose)} pcs in stock in total.`;
            open = 0;
          } else {
            s.boxes -= open;
            s.loose += open * p.pcs_per_box;
          }
        }
        if (!problem) s.loose -= qty;
      }
      left.set(p.id, s);
      return {
        pcs: l.unit === "box" ? qty * p.pcs_per_box : qty,
        open,
        problem,
        amount: Math.round(qty * (Number(l.price) || 0) * 100) / 100,
      };
    });
  }, [lines, byId]);

  const total = preview.reduce((a, p) => a + p.amount, 0);
  const totalPcs = preview.reduce((a, p) => a + p.pcs, 0);
  const ready = lines.some((l) => l.productId && Number(l.qty) > 0) && !preview.some((p) => p.problem);

  function chooseProduct(key: number, p: PickerProduct | null, unit: Unit) {
    if (!p) return update(key, { productId: null, price: "" });
    // a product with no sealed boxes left can only be sold by the piece
    const u: Unit = unit === "box" && p.sealed_boxes === 0 && p.loose_pcs > 0 ? "piece" : unit;
    update(key, { productId: p.id, unit: u, price: Number(u === "box" ? p.selling_price_box : p.selling_price_piece) });
  }

  function chooseUnit(l: Line, unit: Unit) {
    const p = l.productId ? byId.get(l.productId) : undefined;
    update(l.key, { unit, price: p ? Number(unit === "box" ? p.selling_price_box : p.selling_price_piece) : l.price });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const items = lines
      .filter((l) => l.productId && Number(l.qty) > 0)
      .map((l) => ({ product_id: l.productId, unit: l.unit, qty: Number(l.qty), unit_price: l.price === "" ? null : Number(l.price) }));
    const { data, error } = await createClient().rpc("post_sale", {
      p: {
        customer_id: customerId || null,
        customer_name: customerId ? null : walkIn,
        bill_no: billNo,
        sale_date: saleDate,
        notes,
        items,
      },
    });
    setBusy(false);
    if (error) return setError(error.message);
    router.push(`/sales/${data}?saved=1`);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <Card title="Customer and bill">
        <div className="grid gap-4 p-4 sm:grid-cols-2">
          <Field label="Customer">
            <select className={inputClass} value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">Walk-in / not in list</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.customer_type})</option>)}
            </select>
          </Field>
          {!customerId && (
            <Field label="Walk-in customer name (optional)">
              <input className={inputClass} value={walkIn} onChange={(e) => setWalkIn(e.target.value)} placeholder="Walk-in customer" />
            </Field>
          )}
          <Field label="Bill number in accounting software" hint="Links this sale to the GST invoice. Each number can be used once.">
            <input className={inputClass} value={billNo} onChange={(e) => setBillNo(e.target.value)} />
          </Field>
          <Field label="Date">
            <input type="date" className={inputClass} value={saleDate} max={todayIST()} onChange={(e) => setSaleDate(e.target.value)} required />
          </Field>
        </div>
      </Card>

      <Card title="Products">
        <div className="divide-y divide-slate-100">
          {lines.map((l, i) => {
            const p = l.productId ? byId.get(l.productId) : undefined;
            const pv = preview[i];
            return (
              <div key={l.key} className="space-y-3 p-4">
                <div className="flex items-start gap-2">
                  <div className="flex-1">
                    <ProductPicker products={products} value={l.productId} onChange={(prod) => chooseProduct(l.key, prod, l.unit)} autoFocus={i === lines.length - 1 && i > 0} />
                  </div>
                  {lines.length > 1 && (
                    <button type="button" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label="Remove line">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="col-span-2 flex rounded-lg border border-slate-300 p-0.5 sm:col-span-1">
                    {(["box", "piece"] as Unit[]).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => chooseUnit(l, u)}
                        className={cx("flex-1 rounded-md py-1.5 text-sm font-medium", l.unit === u ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100")}
                      >
                        {u === "box" ? "Box" : "Piece"}
                      </button>
                    ))}
                  </div>
                  <input
                    type="number" inputMode="numeric" min={1} step={1} placeholder={l.unit === "box" ? "Boxes" : "Pieces"}
                    className={inputClass} value={l.qty}
                    onChange={(e) => update(l.key, { qty: e.target.value === "" ? "" : Math.floor(Number(e.target.value)) })}
                  />
                  <input
                    type="number" inputMode="decimal" min={0} step="0.01" placeholder={`₹ per ${l.unit}`}
                    className={inputClass} value={l.price}
                    onChange={(e) => update(l.key, { price: e.target.value === "" ? "" : Number(e.target.value) })}
                  />
                  <div className="flex items-center justify-end text-sm font-semibold tabular-nums">{money(pv.amount)}</div>
                </div>
                {p && Number(l.qty) > 0 && (
                  <div className={cx("text-xs", pv.problem ? "text-red-600" : "text-slate-500")}>
                    {pv.problem ?? (
                      <>
                        Takes {count(pv.pcs)} pcs from stock
                        {pv.open > 0 && <span className="font-medium text-amber-700"> · opens {pv.open} sealed box(es) automatically</span>}
                        {" "}· now {boxesAndPieces(p.sealed_boxes, p.loose_pcs)}
                      </>
                    )}
                  </div>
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

      <Field label="Notes (optional)">
        <input className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>

      <ErrorBox message={error} />

      <div className="sticky bottom-0 -mx-4 flex items-center justify-between gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <div>
          <div className="text-xs text-slate-500">{count(totalPcs)} pcs out of stock</div>
          <div className="text-lg font-semibold tabular-nums">{money(total)}</div>
        </div>
        <button className={buttonClass("primary")} disabled={!ready || busy}>{busy ? "Saving…" : "Confirm sale"}</button>
      </div>
    </form>
  );
}
