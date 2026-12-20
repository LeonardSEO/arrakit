import { useRef, useState } from "react";
import { totals } from "./api";
type State = { kind: "idle" } | { kind: "loading" } | Awaited<ReturnType<typeof totals>>;

export default function Dashboard() {
  const [result, setResult] = useState<State>({ kind: "idle" });
  const [pending, setPending] = useState(0);
  const current = useRef(0);
  function refresh() {
    const request = ++current.current;
    setResult({ kind: "loading" });
    setPending((n) => n + 1);
    totals()
      .then((value) => {
        if (current.current === request) setResult(value);
        setPending((n) => n - 1);
      })
      .catch(() => {
        if (current.current === request) setResult({ kind: "failed" });
        setPending((n) => n - 1);
      });
  }
  return (
    <>
      <h1>Dashboard</h1>
      <button onClick={refresh}>{result.kind === "failed" ? "Retry" : "Refresh"}</button>
      <p role="status">{pending === 0 ? "No requests pending" : pending + " pending"}</p>
      {result.kind === "loading" && <p>Loading totals</p>}
      {result.kind === "failed" && <p role="alert">Could not load totals</p>}
      {result.kind === "empty" && <p>No totals yet</p>}
      {result.kind === "loaded" && <p>Total {result.total}</p>}
    </>
  );
}
