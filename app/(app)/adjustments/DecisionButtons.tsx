"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { buttonClass } from "@/components/ui";

export function DecisionButtons({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(approve: boolean) {
    const note = approve ? "" : window.prompt("Why are you rejecting this? (optional)") ?? null;
    if (note === null) return;
    setBusy(true);
    setError(null);
    const { error } = await createClient().rpc("decide_adjustment", { p_id: id, p_approve: approve, p_note: note });
    setBusy(false);
    if (error) return setError(error.message);
    router.refresh();
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        <button className={buttonClass("primary", "sm")} disabled={busy} onClick={() => decide(true)}><Check className="h-3.5 w-3.5" /> Approve</button>
        <button className={buttonClass("secondary", "sm")} disabled={busy} onClick={() => decide(false)}><X className="h-3.5 w-3.5" /> Reject</button>
      </div>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
