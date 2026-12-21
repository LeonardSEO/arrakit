import { requestOwner } from "@arrakit/core";
import { useState } from "react";
import { totals } from "./api";
type State = { kind: "idle" } | { kind: "loading" } | Awaited<ReturnType<typeof totals>>;

export default function Dashboard() {
  const [result, setResult] = useState<State>({ kind: "idle" });
  const [pending, setPending] = useState(0);
  const [requests] = useState(requestOwner);
  function refresh() {
    const request = requests.begin();
    setResult({ kind: "loading" });
    setPending((n) => n + 1);
    totals(request)
      .then((value) => {
        if (requests.finish(request)) setResult(value);
        setPending((n) => n - 1);
      })
      .catch(() => {
        if (requests.finish(request)) setResult({ kind: "failed" });
        setPending((n) => n - 1);
      });
  }
  return (
    <>
      <h1>Dashboard</h1>
      <button onClick={refresh}>{result.kind === "failed" ? "Retry" : "Refresh"}</button>
      {pending > 0 && (
        <button
          onClick={() => {
            requests.cancel();
            setResult({ kind: "idle" });
          }}
        >
          Cancel requests
        </button>
      )}
      <p role="status">{pending === 0 ? "No requests pending" : pending + " pending"}</p>
      {result.kind === "loading" && <p>Loading totals</p>}
      {result.kind === "failed" && <p role="alert">Could not load totals</p>}
      {result.kind === "empty" && <p>No totals yet</p>}
      {result.kind === "loaded" && <p>Total {result.total}</p>}
    </>
  );
}
