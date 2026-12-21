export type Size = 5 | 10 | 20;
export function pageSize(): Size {
  try {
    const value = localStorage.getItem("settings");
    return value === "10" ? 10 : value === "20" ? 20 : 5;
  } catch {
    return 5;
  }
}
export function save(size: Size) {
  localStorage.setItem("settings", String(size));
}
