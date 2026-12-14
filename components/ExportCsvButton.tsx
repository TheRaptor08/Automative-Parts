"use client";

import { Download } from "lucide-react";
import Papa from "papaparse";
import { buttonClass } from "./ui";

export function ExportCsvButton({ filename, rows }: { filename: string; rows: Record<string, unknown>[] }) {
  function download() {
    const csv = Papa.unparse(rows);
    // BOM so Excel opens ₹ and Indian names correctly
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <button type="button" onClick={download} disabled={!rows.length} className={buttonClass("secondary", "sm")}>
      <Download className="h-3.5 w-3.5" /> Export CSV
    </button>
  );
}
