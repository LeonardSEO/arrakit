import { invoices } from "./src/features/invoices/data/contract";
import { memory } from "./src/features/invoices/tests/memory";
import { readInvoices, change } from "./src/features/invoices/owner";

async function contract(store) {
  const draft = {
    reference: "TEST-1",
    customer: "Test",
    status: "Draft",
    lines: [{ product: "A", quantity: "1", price: "2.00" }],
  };
  const save = (draft, previous) => store.change({ kind: "save", draft, previous });
  const read = async () =>
    (await store.readInvoices()).filter((row) => row.reference === draft.reference);
  const created = await save(draft);
  const duplicate = await save(draft);
  const [previous] = await read();
  const invalid = await save({ ...draft, lines: [] }, previous).then(
    () => "accepted",
    (error) => (error.message === "Invalid invoice" ? "invalid" : "unexpected"),
  );
  const [updated, conflict] = await Promise.all([
    save({ ...draft, status: "Paid" }, previous),
    save({ ...draft, status: "Sent" }, previous),
  ]);
  const [current] = await read();
  const stale = await store.change({ kind: "delete", previous });
  const deleted = await store.change({ kind: "delete", previous: current });
  return [
    created,
    duplicate,
    invalid,
    updated,
    conflict,
    current.version,
    current.status,
    stale,
    deleted,
    (await read()).length,
  ];
}

export async function exercise() {
  const adapters = {
    memory: await contract(invoices(memory())),
    indexedDB: await contract({ readInvoices, change }),
  };
  const pending = [];
  const delayed = invoices({ read: () => new Promise((resolve) => pending.push(resolve)) });
  const older = delayed.readInvoices();
  const newer = delayed.readInvoices();
  pending[1]("NEW");
  const latest = await newer;
  pending[0]("OLD");
  return { adapters, reads: [latest, await older] };
}
