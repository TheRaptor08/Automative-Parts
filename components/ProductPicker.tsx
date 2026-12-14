"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import type { PickerProduct } from "@/lib/types";
import { boxesAndPieces } from "@/lib/format";
import { cx, inputClass } from "./ui";

/**
 * Search products by code, name or barcode. A barcode scanner that types
 * the code and presses Enter selects the product straight away.
 */
export function ProductPicker({
  products, value, onChange, autoFocus, placeholder = "Search code, name or scan barcode",
}: {
  products: PickerProduct[];
  value: string | null;
  onChange: (product: PickerProduct | null) => void;
  autoFocus?: boolean;
  placeholder?: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const selected = value ? products.find((p) => p.id === value) ?? null : null;

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products.slice(0, 30);
    const starts: PickerProduct[] = [];
    const contains: PickerProduct[] = [];
    for (const p of products) {
      const code = p.code.toLowerCase();
      if (code === q || p.barcode?.toLowerCase() === q || code.startsWith(q)) starts.push(p);
      else if (p.name.toLowerCase().includes(q) || code.includes(q)) contains.push(p);
      if (starts.length + contains.length > 60) break;
    }
    return [...starts, ...contains].slice(0, 30);
  }, [products, query]);

  useEffect(() => setHighlight(0), [query]);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  function choose(p: PickerProduct) {
    onChange(p);
    setQuery("");
    setOpen(false);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setHighlight((h) => Math.min(h + 1, matches.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const q = query.trim().toLowerCase();
      const exact = products.find((p) => p.code.toLowerCase() === q || p.barcode?.toLowerCase() === q);
      const pick = exact ?? matches[highlight];
      if (pick) choose(pick);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  if (selected) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 shadow-sm">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">
            <span className="font-mono text-slate-500">{selected.code}</span> · {selected.name}
          </div>
          <div className="text-xs text-slate-500">
            {selected.pcs_per_box} pcs/box · In stock: {boxesAndPieces(selected.sealed_boxes, selected.loose_pcs)}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onChange(null)}
          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          aria-label="Change product"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="relative" ref={boxRef}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        className={cx(inputClass, "pl-9")}
        value={query}
        autoFocus={autoFocus}
        placeholder={placeholder}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
      />
      {open && (
        <ul className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg" role="listbox">
          {matches.length === 0 && <li className="px-3 py-2 text-sm text-slate-500">No product matches “{query}”</li>}
          {matches.map((p, i) => (
            <li
              key={p.id}
              role="option"
              aria-selected={i === highlight}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(p);
              }}
              onMouseEnter={() => setHighlight(i)}
              className={cx("cursor-pointer px-3 py-2", i === highlight && "bg-brand-50")}
            >
              <div className="text-sm">
                <span className="font-mono text-slate-500">{p.code}</span> · {p.name}
              </div>
              <div className={cx("text-xs", p.total_pcs === 0 ? "text-red-600" : "text-slate-500")}>
                {p.total_pcs === 0 ? "Out of stock" : boxesAndPieces(p.sealed_boxes, p.loose_pcs)} · {p.pcs_per_box} pcs/box
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
