type Result = { kind: "loaded"; total: number } | { kind: "empty" } | { kind: "failed" };

export async function totals(signal: AbortSignal): Promise<Result> {
  try {
    const response = await fetch("/api/totals", {
      signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
    });
    if (!response.ok) return { kind: "failed" };
    const json: unknown = await response.json();
    if (
      typeof json !== "object" ||
      json === null ||
      !("totals" in json) ||
      !Array.isArray(json.totals)
    )
      return { kind: "failed" };
    const amounts: unknown[] = json.totals;
    if (amounts.length === 0) return { kind: "empty" };
    let total = 0;
    for (const amount of amounts) {
      if (typeof amount !== "number" || amount < 0 || !Number.isSafeInteger(amount))
        return { kind: "failed" };
      total += amount;
      if (!Number.isSafeInteger(total)) return { kind: "failed" };
    }
    return { kind: "loaded", total };
  } catch {
    return { kind: "failed" };
  }
}
