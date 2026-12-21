export declare const featureId: RegExp;
export declare function discover<T>(
  entries: Record<string, unknown>,
  views: Record<string, () => Promise<T>>,
): readonly Readonly<{ id: string; title: string; load: () => Promise<T> }>[];
export declare function requestOwner(): {
  begin(): AbortSignal;
  finish(signal: AbortSignal): boolean;
  cancel(): void;
};
export type LoadState<T> =
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly data: T }
  | { readonly status: "error"; readonly error: unknown };
export declare function resource<T>(load: (signal: AbortSignal) => Promise<T>): {
  snapshot(): LoadState<T>;
  refresh(replace?: boolean): Promise<void>;
  subscribe(listener: () => void): () => void;
};
export declare function readJson<T>(
  url: string,
  decode: (input: unknown) => T,
  signal: AbortSignal,
  attempts?: 1 | 2 | 3,
): Promise<T>;
