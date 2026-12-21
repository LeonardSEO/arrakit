import { Suspense, use, useState } from "react";
import { readInvoices } from "../invoices";
import { money } from "../../shared/money";

export default function Dashboard() {
  const [source] = useState(readInvoices);
  return (
    <Suspense fallback={<p role="status">Reading invoices…</p>}>
      <Summary source={source} />
    </Suspense>
  );
}

function Summary({ source }: { source: ReturnType<typeof readInvoices> }) {
  const rows = use(source);
  if (!rows)
    return (
      <p role="alert">
        Could not read invoices. <a href="/">Retry</a>
      </p>
    );
  const values = ["Sent", "Paid", "Draft"].map((status) => {
    const items = rows.filter((row) => row.status === status);
    return {
      status,
      count: items.length,
      amount: items.reduce((sum, row) => sum + row.totalCents, 0),
    };
  });
  const max = Math.max(1, ...values.map((value) => value.amount));
  return (
    <>
      <div className="title">
        <h1>Dashboard</h1>
        <a className="primary" href="/invoices">
          Open invoices
        </a>
      </div>
      <div className="paper">
        <h2>Invoice value</h2>
        {values.map(({ status, count, amount }) => (
          <div className="metric" key={status}>
            <span>
              {status} · {count}
            </span>
            <strong>{money(amount)}</strong>
            <div>
              <div className={status} style={{ width: (100 * amount) / max + "%" }} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
