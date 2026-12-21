import { customers } from "../customers";
import { products } from "../products";
import { invoice, valid, total, type Draft, type Invoice } from "./domain/invoice";

type Change =
  | { kind: "save"; draft: Draft; previous: Invoice | undefined }
  | { kind: "delete"; previous: Invoice };
type Result = "saved" | "conflict" | "duplicate";
function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("arrakit-planner", 1);
    request.onupgradeneeded = () => {
      const table = request.result.createObjectStore("invoices", {
        keyPath: "id",
        autoIncrement: true,
      });
      table.createIndex("byReference", "reference", { unique: true });
      const items = Object.entries(products);
      for (let i = 0; i < 12; i++) {
        const item = items[i % items.length];
        if (!item) throw Error("Empty catalog");
        const lines = [
          { product: item[0], price: (item[1] / 100).toFixed(2), quantity: String(1 + (i % 3)) },
        ];
        table.add({
          reference: "INV-" + String(4801 + i),
          version: 1,
          customer: customers[i % customers.length],
          status: ["Paid", "Sent", "Draft", "Paid", "Sent"][i % 5],
          lines,
          totalCents: total(lines),
        });
      }
    };
    request.onerror = () => reject(Error("Could not open database"));
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
  });
}
const database = open();
export async function readInvoices() {
  try {
    const db = await database;
    return await new Promise<readonly Invoice[]>((resolve, reject) => {
      const tx = db.transaction("invoices", "readonly");
      const read = tx.objectStore("invoices").getAll();
      tx.onabort = () => reject(Error("Read failed"));
      tx.oncomplete = () => {
        const rows: unknown[] = read.result;
        if (rows.every(invoice)) resolve(rows.toReversed());
        else reject(Error("Invalid data"));
      };
    });
  } catch {
    return null;
  }
}
export async function change(command: Change) {
  if (command.kind === "save" && !valid(command.draft)) throw Error("Invalid invoice");
  const db = await database;
  return new Promise<Result>((resolve, reject) => {
    const tx = db.transaction("invoices", "readwrite");
    const store = tx.objectStore("invoices");
    let result: Result = "conflict";
    tx.onabort = () => {
      if (tx.error?.name === "ConstraintError") resolve("duplicate");
      else reject(Error("Transaction aborted"));
    };
    tx.oncomplete = () => resolve(result);
    function write() {
      if (command.kind === "delete") store.delete(command.previous.id);
      else {
        const { reference, customer, status, lines } = command.draft;
        const row = { reference, customer, status, lines, totalCents: total(lines) };
        if (command.previous)
          store.put({ ...row, id: command.previous.id, version: command.previous.version + 1 });
        else store.add({ ...row, version: 1 });
      }
      result = "saved";
    }
    const previous = command.previous;
    if (!previous) write();
    else {
      const read = store.get(previous.id);
      read.onsuccess = () => {
        const current: unknown = read.result;
        if (invoice(current) && current.version === previous.version) write();
      };
    }
  });
}
