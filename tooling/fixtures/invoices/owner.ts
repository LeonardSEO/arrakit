const referencePattern = /^[A-Za-z0-9-]{1,40}$/;

function isReference(value: unknown): value is string {
  return typeof value === "string" && referencePattern.test(value);
}

export function readInvoices(): readonly string[] | null {
  try {
    const data = window.localStorage.getItem("invoices");
    if (data === null) return [];
    const parsed: unknown = JSON.parse(data);
    if (!Array.isArray(parsed) || !parsed.every(isReference)) return null;
    const keys = new Set(parsed.map((reference) => reference.toUpperCase()));
    return keys.size === parsed.length ? parsed : null;
  } catch {
    return null;
  }
}

export type SaveResult =
  | { kind: "saved" | "duplicate" | "deleted" | "stale"; invoices: readonly string[] }
  | { kind: "invalid" | "unavailable" | "failed" };

export function saveInvoice(input: string, previous: string | null = null): SaveResult {
  const reference = input.trim();
  if (!isReference(reference)) return { kind: "invalid" };
  const invoices = readInvoices();
  if (invoices === null) return { kind: "unavailable" };
  if (previous !== null && !invoices.includes(previous)) return { kind: "stale", invoices };
  if (
    invoices.some((item) => item !== previous && item.toUpperCase() === reference.toUpperCase())
  ) {
    return { kind: "duplicate", invoices };
  }
  const next =
    previous === null
      ? [...invoices, reference]
      : invoices.map((item) => (item === previous ? reference : item));
  return persist(next, "saved");
}

export function deleteInvoice(previous: string): SaveResult {
  const invoices = readInvoices();
  if (invoices === null) return { kind: "unavailable" };
  if (!invoices.includes(previous)) return { kind: "deleted", invoices };
  return persist(
    invoices.filter((item) => item !== previous),
    "deleted",
  );
}

function persist(next: readonly string[], kind: "saved" | "deleted"): SaveResult {
  try {
    window.localStorage.setItem("invoices", JSON.stringify(next));
    return { kind, invoices: next };
  } catch {
    return { kind: "failed" };
  }
}
