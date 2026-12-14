"use client";

import { useState } from "react";
import Papa from "papaparse";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { buttonClass, Card, ErrorBox, TableWrap, td, th, tr } from "@/components/ui";

const KNOWN = [
  "code", "name", "category", "pcs_per_box", "selling_price_box", "selling_price_piece", "purchase_price_box",
  "min_stock_pcs", "opening_boxes", "opening_loose_pcs", "vehicle_type", "compatibility", "barcode", "description",
];

type Row = Record<string, string>;
interface Result { created: number; updated: number; errors: { row: number; code: string; message: string }[] }

export function ImportForm() {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  function onFile(file: File) {
    setError(null);
    setResult(null);
    setFileName(file.name);
    Papa.parse<Row>(file, {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (h) => h.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""),
      complete: (res) => {
        const missing = ["code", "name", "category", "pcs_per_box"].filter((k) => !res.meta.fields?.includes(k));
        if (missing.length) {
          setRows([]);
          setError(`The file is missing these columns: ${missing.join(", ")}. Start from the template.`);
          return;
        }
        const clean = res.data
          .map((r) => Object.fromEntries(KNOWN.filter((k) => r[k] !== undefined).map((k) => [k, (r[k] ?? "").trim()])))
          .filter((r) => r.code);
        setRows(clean);
      },
      error: (err) => setError(err.message),
    });
  }

  async function runImport() {
    setBusy(true);
    setError(null);
    const { data, error } = await createClient().rpc("import_products", { p_rows: rows });
    setBusy(false);
    if (error) return setError(error.message);
    setResult(data as Result);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <Card title="1. Fill in the template">
        <div className="space-y-2 p-4 text-sm text-slate-600">
          <p>
            Download the template, add one row per product, and save it as CSV.{" "}
            <a href="/product-import-template.csv" download className="font-medium text-brand-700 hover:underline">Download template</a>
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li><b>category</b>: 2W (two-wheeler parts), 4W (four-wheeler parts) or MT (two-wheeler maintenance).</li>
            <li><b>opening_boxes</b> and <b>opening_loose_pcs</b>: what is on the shelf today. Used only for new product codes.</li>
            <li>If a code already exists, its name, prices and details are updated. Its stock is not touched.</li>
          </ul>
        </div>
      </Card>

      <Card title="2. Choose the file">
        <div className="p-4">
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
            className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-4 file:py-2 file:text-sm file:font-medium hover:file:bg-slate-200"
          />
          {fileName && rows.length > 0 && <p className="mt-2 text-sm text-slate-600">{rows.length} products found in {fileName}.</p>}
        </div>
        {rows.length > 0 && (
          <TableWrap>
            <table className="w-full">
              <thead>
                <tr>
                  {["code", "name", "category", "pcs_per_box", "opening_boxes", "opening_loose_pcs", "selling_price_box"].map((h) => (
                    <th key={h} className={th}>{h.replace(/_/g, " ")}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 15).map((r, i) => (
                  <tr key={i} className={tr}>
                    {["code", "name", "category", "pcs_per_box", "opening_boxes", "opening_loose_pcs", "selling_price_box"].map((h) => (
                      <td key={h} className={td}>{r[h]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length > 15 && <p className="px-4 py-2 text-xs text-slate-500">…and {rows.length - 15} more</p>}
          </TableWrap>
        )}
      </Card>

      <ErrorBox message={error} />

      {result && (
        <Card title="Import finished">
          <div className="space-y-2 p-4 text-sm">
            <p><b>{result.created}</b> new products added, <b>{result.updated}</b> updated.</p>
            {result.errors.length > 0 && (
              <>
                <p className="text-red-700">{result.errors.length} row(s) were skipped:</p>
                <ul className="list-disc space-y-1 pl-5 text-red-700">
                  {result.errors.map((e) => <li key={e.row}>Row {e.row} ({e.code || "no code"}): {e.message}</li>)}
                </ul>
              </>
            )}
          </div>
        </Card>
      )}

      <div className="flex justify-end">
        <button className={buttonClass("primary")} disabled={!rows.length || busy} onClick={runImport}>
          {busy ? "Importing…" : `Import ${rows.length || ""} products`}
        </button>
      </div>
    </div>
  );
}
