import { Suspense, use, useState } from "react";
import { money } from "../../shared/money";
import { readInvoices } from "./owner";
import { Editor } from "./editor";
import { statuses, type Invoice } from "./domain/invoice";
import { pageSize } from "../settings";

const initial = readInvoices();

function Register({
  source,
  open,
}: {
  source: ReturnType<typeof readInvoices>;
  open: (invoice: Invoice | undefined) => void;
}) {
  const rows = use(source);
  const [query, search] = useState("");
  const [status, filter] = useState("");
  const [page, go] = useState(0);
  const [size] = useState(pageSize);
  if (!rows)
    return (
      <p role="alert">
        Cannot read invoices. Check browser storage and <a href="/invoices">try again</a>.
      </p>
    );
  const filtered = rows.filter(
    (row) =>
      (!status || row.status === status) &&
      (row.customer + " " + row.reference).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const end = Math.ceil(filtered.length / size);
  return (
    <>
      <div className="title">
        <h1>Invoices</h1>
        <button className="primary" onClick={() => open(undefined)}>
          New invoice
        </button>
      </div>
      <div className="filters">
        <label>
          Search
          <input
            type="search"
            placeholder="Customer or reference"
            value={query}
            onChange={(event) => {
              search(event.target.value);
              go(0);
            }}
          />
        </label>
        <label>
          Status
          <select
            value={status}
            onChange={(event) => {
              filter(event.target.value);
              go(0);
            }}
          >
            <option value="">All statuses</option>
            {statuses.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="paper register">
        <div className="row labels">
          <span>Reference</span>
          <span>Customer</span>
          <span>Status</span>
          <span>Amount</span>
        </div>
        {filtered.slice(page * size, (page + 1) * size).map((row) => (
          <div className="row" key={row.id}>
            <button className="edit" aria-label={"Edit " + row.reference} onClick={() => open(row)}>
              {row.reference}
            </button>
            <span>{row.customer}</span>
            <span className={"tag " + row.status}>{row.status}</span>
            <strong>{money(row.totalCents)}</strong>
          </div>
        ))}
        {!filtered.length ? (
          <p role="status">{rows.length ? "No matching invoices." : "No invoices yet."}</p>
        ) : (
          <div className="pages">
            <span role="status">
              {filtered.length} {filtered.length === 1 ? "invoice" : "invoices"} · Page {page + 1}{" "}
              of {end}
            </span>
            <button disabled={!page} onClick={() => go(page - 1)}>
              Previous
            </button>
            <button disabled={page + 1 === end} onClick={() => go(page + 1)}>
              Next
            </button>
          </div>
        )}
      </div>
    </>
  );
}
export default function Invoices() {
  const [source, refresh] = useState(initial);
  const [edit, open] = useState<{ record: Invoice | undefined } | null>(null);
  const [notice, announce] = useState("");
  if (edit)
    return (
      <Editor
        previous={edit.record}
        close={(message) => {
          announce(message);
          open(null);
          refresh(readInvoices());
        }}
      />
    );
  return (
    <>
      {notice && <p role="status">{notice}</p>}
      <Suspense fallback={<p role="status">Reading invoices…</p>}>
        <Register
          source={source}
          open={(record) => {
            announce("");
            open({ record });
          }}
        />
      </Suspense>
    </>
  );
}
