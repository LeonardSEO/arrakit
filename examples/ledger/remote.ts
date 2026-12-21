import { invoice } from "../planner/src/features/invoices/domain/invoice";
import { invoices } from "../planner/src/features/invoices/data/contract";
const headers = {
  "X-Ledger-Page": document.querySelector<HTMLMetaElement>("meta[name=session]")?.content ?? "",
};
export const { readInvoices, change } = invoices({
  async read() {
    const response = await fetch("/api/invoices", { headers });
    if (!response.ok) throw Error("Read failed");
    const rows: unknown = await response.json();
    if (!Array.isArray(rows) || !rows.every(invoice)) throw Error("Invalid invoice list");
    return rows;
  },
  async write(command) {
    const response = await fetch("/api/invoices", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify(command),
    });
    const result: unknown = await response.json();
    if (
      (response.ok && result === "saved") ||
      (response.status === 409 && (result === "duplicate" || result === "conflict"))
    )
      return result;
    throw Error("Write failed");
  },
});
