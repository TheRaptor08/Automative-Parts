"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { PickerProduct } from "@/lib/types";
import { count } from "@/lib/format";
import { ProductPicker } from "@/components/ProductPicker";
import { buttonClass, Card, cx, ErrorBox, Field, inputClass } from "@/components/ui";

type Kind = "damage" | "count_correction";

export function AdjustmentForm({ products, autoApproved }: { products: PickerProduct[]; autoApproved: boolean }) {
  const router = useRouter();
  const [kind, setKind] = useState<Kind>("damage");
  const [direction, setDirection] = useState<1 | -1>(-1);
  const [product, setProduct] = useState<PickerProduct | null>(null);
  const [boxes, setBoxes] = useState<number | "">("");
  const [loose, setLoose] = useState<number | "">("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const sign = kind === "damage" ? -1 : direction;
  const pcs = product ? ((Number(boxes) || 0) * product.pcs_per_box + (Number(loose) || 0)) : 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;
    setBusy(true);
    setError(null);
    setDone(null);
    const { error } = await createClient().rpc("request_adjustment", {
      p: {
        adj_type: kind,
        product_id: product.id,
        sealed_boxes_delta: sign * (Number(boxes) || 0),
        loose_pcs_delta: sign * (Number(loose) || 0),
        reason,
      },
    });
    setBusy(false);
    if (error) return setError(error.message);
    setDone(autoApproved ? "Saved and applied to stock." : "Sent to the owner/manager for approval. Stock changes once it is approved.");
    setProduct(null);
    setBoxes("");
    setLoose("");
    setReason("");
    router.refresh();
  }

  return (
    <Card title="Report damage or correct stock">
      <form onSubmit={submit} className="space-y-4 p-4">
        <div className="flex rounded-lg border border-slate-300 p-0.5">
          {([["damage", "Damaged / broken"], ["count_correction", "Stock count correction"]] as [Kind, string][]).map(([k, label]) => (
            <button key={k} type="button" onClick={() => setKind(k)}
              className={cx("flex-1 rounded-md py-2 text-sm font-medium", kind === k ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100")}>
              {label}
            </button>
          ))}
        </div>
        <ProductPicker products={products} value={product?.id ?? null} onChange={setProduct} />
        {kind === "count_correction" && (
          <Field label="The shelf has">
            <select className={inputClass} value={direction} onChange={(e) => setDirection(Number(e.target.value) as 1 | -1)}>
              <option value={-1}>Less than the system shows (remove stock)</option>
              <option value={1}>More than the system shows (add stock)</option>
            </select>
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label={kind === "damage" ? "Damaged sealed boxes" : "Sealed boxes"}>
            <input type="number" inputMode="numeric" min={0} step={1} className={inputClass} value={boxes}
              onChange={(e) => setBoxes(e.target.value === "" ? "" : Math.floor(Number(e.target.value)))} />
          </Field>
          <Field label={kind === "damage" ? "Damaged loose pieces" : "Loose pieces"}>
            <input type="number" inputMode="numeric" min={0} step={1} className={inputClass} value={loose}
              onChange={(e) => setLoose(e.target.value === "" ? "" : Math.floor(Number(e.target.value)))} />
          </Field>
        </div>
        <Field label="Reason">
          <input className={inputClass} required value={reason} onChange={(e) => setReason(e.target.value)}
            placeholder={kind === "damage" ? "e.g. Cracked in transit, rusted" : "e.g. Monthly count on 14 Dec"} />
        </Field>
        {product && pcs > 0 && (
          <p className="text-sm text-slate-600">{sign < 0 ? "−" : "+"}{count(pcs)} pcs for {product.code}{!autoApproved && " after approval"}</p>
        )}
        <ErrorBox message={error} />
        {done && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{done}</div>}
        <div className="flex justify-end">
          <button className={buttonClass("primary")} disabled={!product || pcs === 0 || !reason.trim() || busy}>
            {busy ? "Saving…" : autoApproved ? "Save" : "Send for approval"}
          </button>
        </div>
      </form>
    </Card>
  );
}
