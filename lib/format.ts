const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});
const num = new Intl.NumberFormat("en-IN");

export function money(value: number | string | null | undefined) {
  return inr.format(Number(value ?? 0));
}

export function count(value: number | string | null | undefined) {
  return num.format(Number(value ?? 0));
}

/** "8 boxes + 7 pcs" */
export function boxesAndPieces(boxes: number, loose: number) {
  const b = `${count(boxes)} ${Math.abs(boxes) === 1 ? "box" : "boxes"}`;
  const p = `${count(loose)} ${Math.abs(loose) === 1 ? "pc" : "pcs"}`;
  if (!boxes) return p;
  if (!loose) return b;
  return `${b} + ${p}`;
}

/** "+2 boxes −7 pcs" for ledger rows */
export function signedMovement(boxes: number, loose: number) {
  const parts: string[] = [];
  const sign = (n: number) => (n > 0 ? "+" : "−");
  if (boxes) parts.push(`${sign(boxes)}${count(Math.abs(boxes))} ${Math.abs(boxes) === 1 ? "box" : "boxes"}`);
  if (loose) parts.push(`${sign(loose)}${count(Math.abs(loose))} pcs`);
  return parts.join(" ");
}

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const dateTimeFmt = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata",
});

export function date(value: string | null | undefined) {
  if (!value) return "";
  // plain dates (YYYY-MM-DD) are shown as they are, without timezone shifts
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(value + "T12:00:00+05:30") : new Date(value);
  return dateFmt.format(d);
}

export function dateTime(value: string | null | undefined) {
  if (!value) return "";
  return dateTimeFmt.format(new Date(value));
}

/** Today's date in India as YYYY-MM-DD */
export function todayIST() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

export function daysAgoIST(days: number) {
  const d = new Date(Date.now() - days * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
}

export function docNo(prefix: string, n: number | string) {
  return `${prefix}-${String(n).padStart(5, "0")}`;
}

export const MOVEMENT_LABELS: Record<string, string> = {
  opening: "Opening stock",
  purchase: "Purchase",
  sale: "Sale",
  box_open: "Box opened",
  sale_return: "Customer return",
  purchase_return: "Return to supplier",
  damage: "Damaged",
  adjustment: "Stock correction",
  reversal: "Reversal",
};
