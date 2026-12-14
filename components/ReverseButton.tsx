"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { buttonClass, ErrorBox, inputClass } from "./ui";

const EXPLAIN: Record<string, string> = {
  sale: "The sold boxes and pieces go back into stock. Boxes opened for this sale stay open.",
  purchase: "The received boxes and pieces are taken out of stock again. This fails if they have already been sold or opened.",
  return: "The stock change made by this return is undone.",
  box_opening: "The pieces go back into a sealed box. This fails if some of them have already been sold.",
};

export function ReverseButton({ type, id }: { type: "sale" | "purchase" | "return" | "box_opening"; id: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await createClient().rpc("reverse_document", { p_type: type, p_id: id, p_reason: reason });
    setBusy(false);
    if (error) return setError(error.message);
    setOpen(false);
    setReason("");
    router.refresh();
  }

  return (
    <>
      <button type="button" className={buttonClass("secondary", "sm")} onClick={() => setOpen(true)}>
        <RotateCcw className="h-3.5 w-3.5" /> Reverse
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-4 sm:items-center">
          <form onSubmit={submit} className="w-full max-w-md space-y-4 rounded-xl bg-white p-5 shadow-xl">
            <div>
              <h3 className="text-base font-semibold">Reverse this entry?</h3>
              <p className="mt-1 text-sm text-slate-600">{EXPLAIN[type]} Nothing is deleted: the reversal is recorded with your name.</p>
            </div>
            <textarea
              className={inputClass}
              rows={3}
              required
              autoFocus
              placeholder="Reason (required)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <ErrorBox message={error} />
            <div className="flex justify-end gap-2">
              <button type="button" className={buttonClass("secondary")} onClick={() => setOpen(false)}>Cancel</button>
              <button type="submit" className={buttonClass("danger")} disabled={busy || !reason.trim()}>
                {busy ? "Reversing…" : "Reverse entry"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
