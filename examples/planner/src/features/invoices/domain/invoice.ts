export type Line = Readonly<{ product: string; quantity: string; price: string }>;
export type Draft = Readonly<{
  reference: string;
  customer: string;
  status: string;
  lines: readonly Line[];
}>;
export type Invoice = Draft & Readonly<{ id: number; version: number; totalCents: number }>;
export const statuses: readonly string[] = Object.freeze(["Draft", "Sent", "Paid"]);
export function subtotal({ price, quantity }: Line) {
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(price) || !/^\d{1,4}$/.test(quantity)) return 0;
  return Math.round(Number(price) * 100) * Number(quantity);
}
export function total(lines: readonly Line[]) {
  if (
    !lines.length ||
    lines.length > 20 ||
    lines.some((line) => !line.product.trim() || subtotal(line) === 0)
  )
    return 0;
  return lines.reduce((sum, line) => sum + subtotal(line), 0);
}
export function valid(draft: Draft) {
  return (
    /^[A-Z0-9][A-Z0-9-]{0,31}$/.test(draft.reference) &&
    !!draft.customer.trim() &&
    statuses.includes(draft.status) &&
    total(draft.lines) > 0
  );
}
function line(item: unknown): item is Line {
  return (
    !!item &&
    typeof item === "object" &&
    "product" in item &&
    typeof item.product === "string" &&
    "quantity" in item &&
    typeof item.quantity === "string" &&
    "price" in item &&
    typeof item.price === "string"
  );
}
function positive(value: unknown) {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}
export function invoice(row: unknown): row is Invoice {
  if (
    !row ||
    typeof row !== "object" ||
    !("id" in row && positive(row.id)) ||
    !("version" in row && positive(row.version))
  )
    return false;
  if (
    !("customer" in row && typeof row.customer === "string") ||
    !("reference" in row && typeof row.reference === "string") ||
    !("status" in row && typeof row.status === "string")
  )
    return false;
  if (!("lines" in row && Array.isArray(row.lines))) return false;
  const lines: unknown[] = Array.from(row.lines);
  return (
    lines.every(line) &&
    "totalCents" in row &&
    total(lines) === row.totalCents &&
    valid({ customer: row.customer, reference: row.reference, status: row.status, lines })
  );
}
