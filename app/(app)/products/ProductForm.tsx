"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Category } from "@/lib/types";
import { money } from "@/lib/format";
import { buttonClass, Card, ErrorBox, Field, inputClass } from "@/components/ui";

export interface ProductValues {
  id?: string;
  code: string;
  name: string;
  category_id: number | "";
  vehicle_type: string;
  compatibility: string;
  description: string;
  barcode: string;
  pcs_per_box: number | "";
  selling_price_box: number | "";
  selling_price_piece: number | "";
  purchase_price_box: number | "";
  min_stock_pcs: number | "";
  active: boolean;
  opening_boxes: number | "";
  opening_loose_pcs: number | "";
}

export const EMPTY_PRODUCT: ProductValues = {
  code: "", name: "", category_id: "", vehicle_type: "", compatibility: "", description: "", barcode: "",
  pcs_per_box: "", selling_price_box: "", selling_price_piece: "", purchase_price_box: "", min_stock_pcs: "",
  active: true, opening_boxes: "", opening_loose_pcs: "",
};

export function ProductForm({ categories, initial, pcsLocked }: {
  categories: Category[]; initial: ProductValues; pcsLocked?: boolean;
}) {
  const router = useRouter();
  const isNew = !initial.id;
  const [v, setV] = useState<ProductValues>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof ProductValues>(k: K, value: ProductValues[K]) => setV((old) => ({ ...old, [k]: value }));
  const numberInput = (k: keyof ProductValues, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input
      type="number"
      inputMode="decimal"
      min={0}
      className={inputClass}
      value={v[k] as number | ""}
      onChange={(e) => set(k, (e.target.value === "" ? "" : Number(e.target.value)) as never)}
      {...props}
    />
  );

  const suggestedPiece =
    v.selling_price_box !== "" && v.pcs_per_box ? Math.round((Number(v.selling_price_box) / Number(v.pcs_per_box)) * 100) / 100 : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const payload = { ...v };
    delete payload.id;
    const { data, error } = isNew
      ? await supabase.rpc("create_product", { p: payload })
      : await supabase.rpc("update_product", { p_id: initial.id, p: payload });
    setBusy(false);
    if (error) return setError(error.message);
    router.push(`/stock/${isNew ? data : initial.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <Card title="Product">
        <div className="grid gap-4 p-4 sm:grid-cols-2">
          <Field label="Product code" hint={isNew ? "Short and unique, e.g. 2W-BP-001. Cannot be changed later." : "Codes cannot be changed."}>
            <input className={inputClass + " font-mono uppercase"} required disabled={!isNew} value={v.code} onChange={(e) => set("code", e.target.value.toUpperCase())} />
          </Field>
          <Field label="Product name">
            <input className={inputClass} required value={v.name} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <Field label="Category">
            <select className={inputClass} required value={v.category_id} onChange={(e) => set("category_id", e.target.value ? Number(e.target.value) : "")}>
              <option value="">Choose…</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Vehicle type" hint="e.g. Scooter, Motorcycle, Hatchback">
            <input className={inputClass} value={v.vehicle_type} onChange={(e) => set("vehicle_type", e.target.value)} />
          </Field>
          <Field label="Fits (vehicle compatibility)" hint="e.g. Activa 5G, Jupiter, Access 125" className="sm:col-span-2">
            <input className={inputClass} value={v.compatibility} onChange={(e) => set("compatibility", e.target.value)} />
          </Field>
          <Field label="Barcode (optional)">
            <input className={inputClass + " font-mono"} value={v.barcode} onChange={(e) => set("barcode", e.target.value)} />
          </Field>
          <Field label="Description (optional)">
            <input className={inputClass} value={v.description} onChange={(e) => set("description", e.target.value)} />
          </Field>
        </div>
      </Card>

      <Card title="Box, prices and stock level">
        <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field
            label="Pieces per box"
            hint={pcsLocked ? "Locked: purchases or sales already use this box size." : "Fixed for this product. Locked once it is bought or sold."}
          >
            {numberInput("pcs_per_box", { required: true, min: 1, step: 1, disabled: pcsLocked })}
          </Field>
          <Field label="Selling price per box (₹)">{numberInput("selling_price_box", { step: "0.01" })}</Field>
          <Field
            label="Selling price per piece (₹)"
            hint={suggestedPiece !== null && (
              <button type="button" className="text-brand-700 hover:underline" onClick={() => set("selling_price_piece", suggestedPiece)}>
                Use box price ÷ pieces = {money(suggestedPiece)}
              </button>
            )}
          >
            {numberInput("selling_price_piece", { step: "0.01" })}
          </Field>
          <Field label="Purchase price per box (₹)" hint="Only owner, managers and purchase staff see this.">
            {numberInput("purchase_price_box", { step: "0.01" })}
          </Field>
          <Field label="Minimum stock (pieces)" hint="Below this, the product shows as low stock.">
            {numberInput("min_stock_pcs", { step: 1 })}
          </Field>
          {!isNew && (
            <Field label="Status">
              <select className={inputClass} value={v.active ? "1" : "0"} onChange={(e) => set("active", e.target.value === "1")}>
                <option value="1">Active</option>
                <option value="0">Inactive (hidden from sales and purchases)</option>
              </select>
            </Field>
          )}
        </div>
      </Card>

      {isNew && (
        <Card title="Opening stock">
          <div className="grid gap-4 p-4 sm:grid-cols-2">
            <Field label="Sealed boxes on the shelf now">{numberInput("opening_boxes", { step: 1 })}</Field>
            <Field label="Loose pieces on the shelf now">{numberInput("opening_loose_pcs", { step: 1 })}</Field>
          </div>
          <p className="px-4 pb-4 text-xs text-slate-500">
            Count what you have today. After this, stock changes only through purchases, sales, returns, box openings and approved corrections.
          </p>
        </Card>
      )}

      <ErrorBox message={error} />
      <div className="flex justify-end gap-2">
        <button type="button" className={buttonClass("secondary")} onClick={() => router.back()}>Cancel</button>
        <button className={buttonClass("primary")} disabled={busy}>{busy ? "Saving…" : isNew ? "Add product" : "Save changes"}</button>
      </div>
    </form>
  );
}
