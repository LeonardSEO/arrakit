const contract = `export type Repository = {
  list(): readonly string[] | null;
  add(value: string): "saved" | "duplicate" | "invalid" | "unavailable";
};

export function repository(read: () => string | null, write: (data: string) => void): Repository {
  function valid(value: unknown): value is string {
    return typeof value === "string" && /^[a-zA-Z0-9-]{1,40}$/.test(value);
  }
  function list(): readonly string[] | null {
    try {
      const value: unknown = JSON.parse(read() ?? "[]");
      if (!Array.isArray(value) || !value.every(valid)) return null;
      return new Set(value).size === value.length ? value : null;
    } catch {
      return null;
    }
  }
  return {
    list,
    add(input) {
      const value = input.trim();
      if (!valid(value)) return "invalid";
      const items = list();
      if (!items) return "unavailable";
      if (items.includes(value)) return "duplicate";
      try {
        write(JSON.stringify([...items, value]));
        return "saved";
      } catch {
        return "unavailable";
      }
    },
  };
}
`;

const tests = `import { expect, it } from "vitest";
import { repository } from "../data/contract";
import { records } from "../owner";

function memory() {
  let data: string | null = null;
  return repository(() => data, (value) => { data = value; });
}

for (const [name, store] of Object.entries({ browser: records, isolated: memory() })) {
  it(name + " saves exactly once and rejects invalid input", () => {
    expect(store.list()).toEqual([]);
    expect(store.add(" ")).toBe("invalid");
    expect(store.add(" A-1 ")).toBe("saved");
    expect(store.add("A-1")).toBe("duplicate");
    expect(store.list()).toEqual(["A-1"]);
  });
}

it("preserves unreadable data", () => {
  let data = "broken";
  const store = repository(() => data, (value) => { data = value; });
  expect(store.add("A-1")).toBe("unavailable");
  expect(data).toBe("broken");
});
`;

export function dataFiles(id, title) {
  return {
    "data/contract.ts": contract,
    "tests/repository.test.ts": tests,
    "owner.ts": `import { repository } from "./data/contract";

export const records = repository(
  () => window.localStorage.getItem("${id}"),
  (data) => window.localStorage.setItem("${id}", data),
);
`,
    "view.tsx": `import { useState } from "react";
import { records } from "./owner";

const messages = {
  invalid: "Use 1 to 40 letters, digits or hyphens.",
  unavailable: "Storage unavailable. Try again.",
  duplicate: "Already saved.",
  saved: "Saved.",
};

export default function View() {
  const [items, refresh] = useState(() => records.list());
  const [value, edit] = useState("");
  const [message, show] = useState("");
  return (
    <section>
      <h1>${title}</h1>
      <form onSubmit={(event) => {
        event.preventDefault();
        const result = records.add(value);
        show(messages[result]);
        if (result === "saved") edit("");
        refresh(records.list());
      }}>
        <label>Reference<input value={value} onChange={(event) => edit(event.target.value)} /></label>
        <button type="submit">Save reference</button>
      </form>
      <p role="status">{items === null ? messages.unavailable : message}</p>
      <ul>{items?.map((item) => <li key={item}>{item}</li>)}</ul>
    </section>
  );
}
`,
    "verification.json":
      JSON.stringify(
        {
          id,
          title,
          path: "/" + id,
          data: [],
          exceptions: [],
          steps: [
            ["fill", "Reference", "A-1"],
            ["failWrite"],
            ["click", "Save reference"],
            ["expect", "Storage unavailable. Try again."],
            ["count", "listitem", 0],
            ["click", "Save reference"],
            ["expect", "Saved."],
            ["reload"],
            ["expect", "A-1"],
            ["fill", "Reference", "A-1"],
            ["click", "Save reference"],
            ["expect", "Already saved."],
            ["count", "listitem", 1],
            ["stored", '["A-1"]'],
          ],
        },
        null,
        2,
      ) + "\n",
  };
}
