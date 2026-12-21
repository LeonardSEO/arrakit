import { useState } from "react";
import { pageSize, save, type Size } from "./owner";
const sizes: Size[] = [5, 10, 20];
export default function Settings() {
  const [size, select] = useState(pageSize);
  const [message, announce] = useState("");
  function update(value: Size) {
    try {
      save(value);
      select(value);
      announce("Page size saved.");
    } catch {
      announce("Could not save page size. Check your browser settings.");
    }
  }
  return (
    <>
      <h1>Settings</h1>
      <div className="paper">
        <h2>Invoices per page</h2>
        <div className="foot">
          {sizes.map((value) => (
            <button key={value} aria-pressed={value === size} onClick={() => update(value)}>
              {value}
            </button>
          ))}
        </div>
        <p role="status">{message}</p>
        <p>
          This browser stores your invoices and preferences locally. Clearing site data removes them
          permanently.
        </p>
      </div>
    </>
  );
}
