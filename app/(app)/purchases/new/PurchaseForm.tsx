"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { PickerProduct } from "@/lib/types";
import { count, money, todayIST } from "@/lib/format";
import { ProductPicker } from "@/components/ProductPicker";
import { buttonClass, Card, ErrorBox, Field, inputClass } from "@/components/ui";

interface Line { key: number; productId: string | null; boxes: number | ""; loose: number | ""; price: number | "" }
let nextKey = 1;
const newLine = (): Line => ({ key: nextKey++, productId: null, boxes: "", loose: "", price: "" });

export function PurchaseForm({ products, suppliers }: {
  products: PickerProduct[]; suppliers: { id: string; name: string }[];
}) {
  const router = useRouter();
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const [supplierId, setSupplierId] = useState("");
  const [invoiceNo, setInvoiceNo] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(todayIST());
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<Line[]>([newLine()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const calc = lines.map((l) => {
    const p = l.productId ? byId.get(l.productId) : undefined;
    const boxes = Number(l.boxes) || 0;
    const loose = Number(l.loose) || 0;
    if (!p) return { pcs: 0, amount: 0 };
    return {
      pcs: boxes * p.pcs_per_box + loose,
      amount: Math.round((boxes + loose / p.pcs_per_box) * (Number(l.price) || 0) * 100) / 100,
    };
  });
  const total = calc.reduce((a, c) => a + c.amount, 0);
  const totalPcs = calc.reduce((a, c) => a + c.pcs, 0);
  const ready = supplierId && invoiceNo.trim() && lines.some((l) => l.productId && (Number(l.boxes) > 0 || Number(l.loose) > 0));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const items = lines
      .filter((l) => l.productId && (Number(l.boxes) > 0 || Number(l.loose) > 0))
      .map((l) => ({ product_id: l.productId, boxes: Number(l.boxes) || 0, loose_pcs: Number(l.loose) || 0, price_per_box: Number(l.price) || 0 }));
    const { data, error } = await createClient().rpc("post_purchase", {
      p: { supplier_id: supplierId, invoice_no: invoiceNo, purchase_date: purchaseDate, notes, items },
    });
    setBusy(false);
    if (error) return setError(error.message);
    router.push(`/purchases/${data}?saved=1`);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <Card title="Supplier invoice">
        <div className="grid gap-4 p-4 sm:grid-cols-3">
          <Field label="Supplier" hint={!suppliers.length && <Link href="/suppliers" className="text-brand-700 hover:underline">Add a supplier first</Link>}>
            <select className={inputClass} required value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
              <option value="">Choose…</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <Field label="Supplier invoice no.">
            <input className={inputClass} required value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} />
          </Field>
          <Field label="Date received">
            <input type="date" className={inputClass} required value={purchaseDate} max={todayIST()} onChange={(e) => setPurchaseDate(e.target.value)} />
          </Field>
        </div>
      </Card>

      <Card title="Products received">
        <div className="divide-y divide-slate-100">
          {lines.map((l, i) => {
            const p = l.productId ? byId.get(l.productId) : undefined;
            return (
              <div key={l.key} className="space-y-3 p-4">
                <div className="flex items-start gap-2">
                  <div className="flex-1">
                    <ProductPicker
                      products={products}
                      value={l.productId}
                      autoFocus={i === lines.length - 1 && i > 0}
                      onChange={(prod) => update(l.key, { productId: prod?.id ?? null, price: prod?.purchase_price_box ? Number(prod.purchase_price_box) : "" })}
                    />
                  </div>
                  {lines.length > 1 && (
                    <button type="button" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label="Remove line">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Field label="Boxes">
                    <input type="number" inputMode="numeric" min={0} step={1} className={inputClass} value={l.boxes}
                      onChange={(e) => update(l.key, { boxes: e.target.value === "" ? "" : Math.floor(Number(e.target.value)) })} />
                  </Field>
                  <Field label="Loose pieces">
                    <input type="number" inputMode="numeric" min={0} step={1} className={inputClass} value={l.loose}
                      onChange={(e) => update(l.key, { loose: e.target.value === "" ? "" : Math.floor(Number(e.target.value)) })} />
                  </Field>
                  <Field label="Price per box (₹)">
                    <input type="number" inputMode="decimal" min={0} step="0.01" className={inputClass} value={l.price}
                      onChange={(e) => update(l.key, { price: e.target.value === "" ? "" : Number(e.target.value) })} />
                  </Field>
                  <div className="flex flex-col items-end justify-end text-sm">
                    <span className="font-semibold tabular-nums">{money(calc[i].amount)}</span>
                    {p && calc[i].pcs > 0 && <span className="text-xs text-emerald-700">+{count(calc[i].pcs)} pcs</span>}
                  </div>
                </div>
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
          <div className="text-xs text-emerald-700">+{count(totalPcs)} pcs into stock</div>
          <div className="text-lg font-semibold tabular-nums">{money(total)}</div>
        </div>
        <button className={buttonClass("primary")} disabled={!ready || busy}>{busy ? "Saving…" : "Confirm purchase"}</button>
      </div>
    </form>
  );
}
