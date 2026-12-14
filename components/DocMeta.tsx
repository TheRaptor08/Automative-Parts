import { dateTime } from "@/lib/format";
import type { ReactNode } from "react";

/** The "who / when / reversed" block shown on every document page. */
export function DocMeta({
  items, createdBy, createdAt, reversedBy, reversedAt, reversalReason,
}: {
  items: { label: string; value: ReactNode }[];
  createdBy?: string | null;
  createdAt: string;
  reversedBy?: string | null;
  reversedAt?: string | null;
  reversalReason?: string | null;
}) {
  return (
    <>
      {reversedAt && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Reversed by <b>{reversedBy ?? "—"}</b> on {dateTime(reversedAt)}. Reason: {reversalReason}
        </div>
      )}
      <dl className="grid gap-x-6 gap-y-3 p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
        {items.map((i) => (
          <div key={i.label}>
            <dt className="text-xs uppercase tracking-wide text-slate-500">{i.label}</dt>
            <dd className="mt-0.5 text-slate-800">{i.value || "—"}</dd>
          </div>
        ))}
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">Entered by</dt>
          <dd className="mt-0.5 text-slate-800">{createdBy ?? "—"} · {dateTime(createdAt)}</dd>
        </div>
      </dl>
    </>
  );
}
