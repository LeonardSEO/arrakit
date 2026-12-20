import { useState, type FormEvent } from "react";
import { readInvoices, saveInvoice, deleteInvoice, type SaveResult } from "./owner";

export default function Invoices() {
  const [invoices, setInvoices] = useState(readInvoices);
  const [reference, setReference] = useState("");
  const [outcome, setOutcome] = useState<SaveResult["kind"] | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  function edit(item: string | null) {
    setEditing(item);
    setReference(item ?? "");
    setOutcome(null);
  }

  function apply(result: SaveResult) {
    setOutcome(result.kind);
    if (result.kind === "unavailable") setInvoices(null);
    if ("invoices" in result) {
      setInvoices(result.invoices);
      if (result.kind === "duplicate" && editing !== null) return;
      setEditing(null);
      setReference("");
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reference && (outcome === "saved" || outcome === "duplicate")) return;
    apply(saveInvoice(reference, editing));
  }

  return (
    <section aria-labelledby="invoice-heading">
      <h1 id="invoice-heading">Invoices</h1>
      <form onSubmit={submit}>
        <label htmlFor="invoice-reference">Invoice reference</label>
        <input
          id="invoice-reference"
          value={reference}
          onChange={(event) => {
            setReference(event.target.value);
            setOutcome(null);
          }}
          aria-required="true"
          aria-invalid={outcome === "invalid"}
          aria-describedby={outcome === "invalid" ? "invoice-error" : undefined}
        />
        <button type="submit" disabled={invoices === null}>
          {editing === null ? "Save invoice" : "Update invoice"}
        </button>
        {editing !== null && (
          <>
            <button type="button" onClick={() => edit(null)}>
              Cancel edit
            </button>
            <button
              type="button"
              disabled={invoices === null}
              onClick={() => apply(deleteInvoice(editing))}
            >
              Delete invoice
            </button>
          </>
        )}
      </form>
      {outcome === "invalid" && (
        <p id="invoice-error" role="alert">
          Use 1 to 40 letters, numbers or hyphens.
        </p>
      )}
      {outcome === "failed" && <p role="alert">Could not save invoice. Try again.</p>}
      {outcome === "saved" && <p role="status">Invoice saved.</p>}
      {outcome === "deleted" && <p role="status">Invoice deleted.</p>}
      {outcome === "stale" && <p role="alert">Invoice changed. Select it again.</p>}
      {outcome === "duplicate" && <p role="status">Invoice already saved.</p>}
      {invoices === null ? (
        <>
          <p role="alert">Could not load invoices. Try again.</p>
          <button type="button" onClick={() => setInvoices(readInvoices())}>
            Retry loading invoices
          </button>
        </>
      ) : invoices.length === 0 ? (
        <p>No invoices yet.</p>
      ) : (
        <ul aria-label="Saved invoices">
          {invoices.map((item) => (
            <li key={item}>
              <span>{item}</span>{" "}
              <button type="button" aria-label={"Edit " + item} onClick={() => edit(item)}>
                Edit
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
