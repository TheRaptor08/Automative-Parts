import type { Role } from "./permissions";

export interface Profile {
  id: string;
  full_name: string;
  email: string | null;
  role: Role;
  active: boolean;
  created_at?: string;
}

export interface StockRow {
  id: string;
  code: string;
  name: string;
  category_id: number;
  category: string;
  category_code: string;
  vehicle_type: string | null;
  compatibility: string | null;
  barcode: string | null;
  pcs_per_box: number;
  selling_price_box: number;
  selling_price_piece: number;
  min_stock_pcs: number;
  active: boolean;
  sealed_boxes: number;
  loose_pcs: number;
  total_pcs: number;
  stock_status: "ok" | "low" | "out";
}

/** The fields the product picker needs */
export type PickerProduct = Pick<
  StockRow,
  | "id" | "code" | "name" | "barcode" | "pcs_per_box" | "selling_price_box" | "selling_price_piece"
  | "sealed_boxes" | "loose_pcs" | "total_pcs" | "category_code"
> & { purchase_price_box?: number | null };

export const PICKER_COLUMNS =
  "id, code, name, barcode, pcs_per_box, selling_price_box, selling_price_piece, sealed_boxes, loose_pcs, total_pcs, category_code";

export interface Category {
  id: number;
  name: string;
  short_code: string;
}

export interface Party {
  id: string;
  name: string;
  phone: string | null;
  gstin: string | null;
  address: string | null;
  notes: string | null;
  active: boolean;
  email?: string | null;
  customer_type?: string;
}
