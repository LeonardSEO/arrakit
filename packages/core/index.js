export const featureId = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

export function discover(entries, views) {
  const ids = new Set();
  const items = Object.entries(entries).map(([path, entry]) => {
    const id = path.split("/").at(-2);
    if (!id || !featureId.test(id) || ids.has(id))
      throw Error("Invalid or duplicate feature: " + path);
    ids.add(id);
    const load = views[path.replace(/entrypoint\.ts$/, "view.tsx")];
    if (typeof load !== "function") throw Error("Add view.tsx beside " + path);
    if (typeof entry?.title !== "string" || !entry.title.trim())
      throw Error("Add a title in " + path);
    return Object.freeze({ id, title: entry.title, load });
  });
  if (items.length !== Object.keys(views).length) throw Error("Every view needs an entrypoint.ts");
  return Object.freeze(items.sort((a, b) => a.id.localeCompare(b.id, "en")));
}

export function requestOwner() {
  const active = new Map();
  let current;
  return {
    begin() {
      const controller = new AbortController();
      current = controller.signal;
      active.set(current, controller);
      return current;
    },
    finish(signal) {
      return active.delete(signal) && current === signal;
    },
    cancel() {
      const pending = [...active.values()];
      active.clear();
      for (const controller of pending) controller.abort();
    },
  };
}
export { resource, readJson } from "./resource.js";
