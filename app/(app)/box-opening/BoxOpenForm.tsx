"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { PickerProduct } from "@/lib/types";
import { count } from "@/lib/format";
import { ProductPicker } from "@/components/ProductPicker";
import { buttonClass, Card, ErrorBox, Field, inputClass } from "@/components/ui";

export function BoxOpenForm({ products }: { products: PickerProduct[] }) {
  const router = useRouter();
  const [product, setProduct] = useState<PickerProduct | null>(null);
  const [boxes, setBoxes] = useState<number | "">(1);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;
    setBusy(true);
    setError(null);
    setDone(null);
    const { error } = await createClient().rpc("open_box", { p_product: product.id, p_boxes: Number(boxes), p_reason: reason });
    setBusy(false);
    if (error) return setError(error.message);
    setDone(`Opened ${boxes} box(es) of ${product.code}: +${count(Number(boxes) * product.pcs_per_box)} loose pieces.`);
    setProduct(null);
    setBoxes(1);
    setReason("");
    router.refresh();
  }

  return (
    <Card title="Open sealed boxes">
      <form onSubmit={submit} className="space-y-4 p-4">
        <p className="text-sm text-slate-600">
          Use this when you open a box to keep loose pieces on the counter. You do not need it for sales: a piece sale opens a box by itself when loose pieces run out.
        </p>
        <ProductPicker products={products.filter((p) => p.sealed_boxes > 0)} value={product?.id ?? null} onChange={setProduct} placeholder="Product with sealed boxes" />
        <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
          <Field label="Boxes to open" hint={product ? `${product.sealed_boxes} sealed in stock` : undefined}>
            <input type="number" inputMode="numeric" min={1} max={product?.sealed_boxes} step={1} required className={inputClass}
              value={boxes} onChange={(e) => setBoxes(e.target.value === "" ? "" : Math.floor(Number(e.target.value)))} />
          </Field>
          <Field label="Reason (optional)">
            <input className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Counter display" />
          </Field>
        </div>
        {product && Number(boxes) > 0 && (
          <p className="text-sm text-slate-600">
            {product.code}: −{boxes} sealed box(es), +{count(Number(boxes) * product.pcs_per_box)} loose pcs
          </p>
        )}
        <ErrorBox message={error} />
        {done && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{done}</div>}
        <div className="flex justify-end">
          <button className={buttonClass("primary")} disabled={!product || !boxes || busy}>{busy ? "Saving…" : "Open boxes"}</button>
        </div>
      </form>
    </Card>
  );
}
