import { useState } from "react";
import { customers } from "./index";

export default function Customers() {
  const [query, search] = useState("");
  const matches = customers.filter((name) =>
    name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <h1>Customers</h1>
      <label>
        Find customer
        <input type="search" value={query} onChange={(event) => search(event.target.value)} />
      </label>
      <ul className="paper">
        {matches.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
      {!matches.length && <p role="status">No matching customers.</p>}
    </>
  );
}
