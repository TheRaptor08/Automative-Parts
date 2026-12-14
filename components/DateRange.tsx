import { buttonClass, inputClass } from "./ui";

/** A plain GET form, so it works as a filter on any list page. */
export function DateRange({
  from, to, extra,
}: { from: string; to: string; extra?: Record<string, string | undefined> }) {
  return (
    <form className="no-print flex flex-wrap items-end gap-2" method="get">
      {extra &&
        Object.entries(extra).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      <label className="text-xs text-slate-500">
        From
        <input type="date" name="from" defaultValue={from} className={inputClass + " mt-1 w-40"} />
      </label>
      <label className="text-xs text-slate-500">
        To
        <input type="date" name="to" defaultValue={to} className={inputClass + " mt-1 w-40"} />
      </label>
      <button className={buttonClass("secondary")}>Show</button>
    </form>
  );
}
