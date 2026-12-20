export function readPreference(): boolean | "unavailable" {
  try {
    const value = window.localStorage.getItem("settings");
    if (value === null || value === "false") return false;
    if (value === "true") return true;
    return "unavailable";
  } catch {
    return "unavailable";
  }
}

export function savePreference(compact: boolean): "saved" | "failed" {
  try {
    window.localStorage.setItem("settings", String(compact));
    return "saved";
  } catch {
    return "failed";
  }
}
