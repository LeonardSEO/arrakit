const contract = `export type Repository = {
  list(): readonly string[] | null;
  add(value: string): "saved" | "duplicate" | "invalid" | "unavailable";
};

`;
const mapper = `export function mapRecords(value: unknown): readonly string[] {
  if (!Array.isArray(value) || !value.every(valid) || new Set(value).size !== value.length)
    throw Error("Invalid reference list");
  return value;
}

export function valid(value: unknown): value is string {
  return typeof value === "string" && /^[a-zA-Z0-9-]{1,40}$/.test(value);
}
`;

const adapter = `import type { Repository } from "./contract";
import { mapRecords, valid } from "./mapper";

export function repository(read: () => string | null, write: (data: string) => void): Repository {
  function list(): readonly string[] | null {
    try {
      const value: unknown = JSON.parse(read() ?? "[]");
      return mapRecords(value);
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
import { repository } from "../data/adapter";
import { mapRecords } from "../data/mapper";
import { service } from "../service";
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

it("rejects malformed or duplicate external records", () => {
  expect(() => mapRecords([1])).toThrow();
  expect(() => mapRecords(["A", "A"])).toThrow();
});

it("recovers from an unavailable read using an injected repository", async () => {
  let available = false;
  const store = service(repository(() => available ? '["B"]' : "broken", () => undefined));
  await store.refresh();
  expect(store.snapshot().status).toBe("error");
  available = true;
  await store.refresh();
  expect(store.snapshot()).toEqual({status:"ready",data:["B"]});
});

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
    "data/mapper.ts": mapper,
    "data/adapter.ts": adapter,
    "service.ts": `import { resource } from "@arrakit/core";
import type { Repository } from "./data/contract";

export function service(store: Repository) {
  const list = resource(() => {
    const rows = store.list();
    return rows === null ? Promise.reject(Error("Storage unavailable")) : Promise.resolve(rows);
  });
  return {
    ...list,
    add: (value: string) => {
      const result = store.add(value);
      if (result === "saved" || result === "duplicate") list.refresh(true).catch(reportError);
      return result;
    },
  };
}
`,
    "composition.ts": `import { records } from "./owner";
import { service } from "./service";

export const references = service(records);
`,
    "useReferences.ts": `import { useSyncExternalStore } from "react";
import { references } from "./composition";

const subscribe = (notify: () => void) => references.subscribe(notify);
const snapshot = () => references.snapshot();
function retry() {
  references.refresh().catch(reportError);
}

export function useReferences() {
  const state = useSyncExternalStore(subscribe, snapshot);
  return { state, add: references.add, retry };
}
`,
    "tests/repository.test.ts": tests,
    "owner.ts": `import { repository } from "./data/adapter";

export const records = repository(
  () => window.localStorage.getItem("${id}"),
  (data) => window.localStorage.setItem("${id}", data),
);
`,
    "view.tsx": `import { useState } from "react";
import { useReferences } from "./useReferences";

const messages = {
  invalid: "Use 1 to 40 letters, digits or hyphens.",
  unavailable: "Storage unavailable. Try again.",
  duplicate: "Already saved.",
  saved: "Saved.",
};

export default function View() {
  const { state, add, retry } = useReferences();
  const [value, edit] = useState("");
  const [message, show] = useState("");
  return (
    <section>
      <h1>${title}</h1>
      <form onSubmit={(event) => {
        event.preventDefault();
        const result = add(value);
        show(messages[result]);
        if (result === "saved") edit("");
      }}>
        <label>Reference<input value={value} onChange={(event) => edit(event.target.value)} /></label>
        <button type="submit" disabled={state.status !== "ready"}>Save reference</button>
      </form>
      <p role="status">{state.status === "loading" ? "Loading…" : state.status === "error" ? messages.unavailable : message}</p>
      {state.status === "error" && <button onClick={retry}>Retry</button>}
      <ul>{state.status === "ready" && state.data.map((item) => <li key={item}>{item}</li>)}</ul>
    </section>
  );
}
`,
    "FLOW.md": `# ${title}

Open /${id}. Loading disables submission. An empty list accepts the first reference.
A failed read offers Retry and leaves storage untouched. A failed write keeps the input
for resubmission. Saving clears the field and refreshes the list. Reload to verify persistence.
Repeated submissions cannot insert duplicates. This adapter assumes one browser tab.
Run pnpm verify:feature ${id} to exercise the steps in verification.json.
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
