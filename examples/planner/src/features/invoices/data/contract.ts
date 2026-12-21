import { valid, type Draft, type Invoice } from "../domain/invoice";

export type Change =
  | { kind: "save"; draft: Draft; previous: Invoice | undefined }
  | { kind: "delete"; previous: Invoice };
export type Result = "saved" | "conflict" | "duplicate";
export type Repository = {
  read(): Promise<readonly Invoice[] | null>;
  write(command: Change): Promise<Result>;
};

export function invoices(repository: Repository) {
  let latest: ReturnType<Repository["read"]> | undefined;
  return {
    readInvoices: () => {
      const current: ReturnType<Repository["read"]> = repository
        .read()
        .catch(() => null)
        .then((rows) => (latest === current ? rows : (latest ?? null)));
      latest = current;
      return current;
    },
    change: async (command: Change) => {
      if (command.kind === "save" && !valid(command.draft)) throw Error("Invalid invoice");
      return repository.write(command);
    },
  };
}
