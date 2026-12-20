export declare const featureId: RegExp;
export declare function discover<T>(
  entries: Record<string, unknown>,
  views: Record<string, () => Promise<T>>,
): readonly Readonly<{ id: string; title: string; load: () => Promise<T> }>[];
