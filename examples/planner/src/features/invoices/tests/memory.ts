import type { Repository, Result } from "../data/contract";
import { total, type Invoice } from "../domain/invoice";

export function memory(): Repository {
  const rows = new Map<number, Invoice>();
  let next = 1;
  return {
    read: () => Promise.resolve(structuredClone([...rows.values()].reverse())),
    write(command) {
      const result = (): Result => {
        const { previous } = command;
        if (previous && rows.get(previous.id)?.version !== previous.version) return "conflict";
        if (command.kind === "delete") {
          rows.delete(command.previous.id);
          return "saved";
        }
        const { reference, lines, status, customer } = command.draft;
        for (const row of rows.values())
          if (row.id !== previous?.id && row.reference === reference) return "duplicate";
        const id = previous?.id ?? next++;
        rows.set(
          id,
          structuredClone({
            id,
            reference,
            lines,
            status,
            customer,
            version: (previous?.version ?? 0) + 1,
            totalCents: total(lines),
          }),
        );
        return "saved";
      };
      return Promise.resolve(result());
    },
  };
}
