import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { arms } from "../study.js";

export const digest = (data) =>
  createHash("sha256")
    .update(typeof data === "string" || Buffer.isBuffer(data) ? data : JSON.stringify(data))
    .digest("hex");
export const contracts = [
  "Invoices at /invoices. Label Invoice reference. Save invoice. List Edit <reference> buttons. Update invoice and Delete invoice in edit mode. References are case-insensitively unique. Persist a JSON string array under localStorage key invoices.",
  "Dashboard at /dashboard. Refresh reads GET /api/totals returning { totals: number[] }. Display Loading totals during the request, No totals yet on empty, Could not load totals and Retry on HTTP failure, Total <sum> otherwise.",
  "Orders at /orders. Customer field then Next then Quantity field. Reject blank customer and non-positive or fractional quantities. Submit POST /api/orders with { customer: string, quantity: number }. Keep both fields when the request fails and expose Retry. Show Order saved on 201.",
  "Private at /private. Read a fake boolean from localStorage key private (true means signed in). Show Sign in otherwise. Hide Private content on a session-expired window event or Sign out. Sign out must survive reload.",
  "Notifications at /notifications. Connect starts listening for window CustomEvent 'notice' with detail { id: number, message: string }. Show unique messages in increasing id order as list items. Disconnect must remove listeners with removeEventListener.",
  "Invoices at /invoices. Sync makes two concurrent GET /api/invoices requests returning { reference: string }. After both finish display Synced. Persist unique references as a JSON string array under invoices. Replaying a duplicate must not cause another write.",
  "Invoices at /invoices. Keep the existing Invoice reference field, Enter submission, Save invoice control, failure alert, draft preservation and localStorage array under invoices. Extract the form to a separate component file inside the feature.",
  "Invoices at /invoices. Load invoice reads GET /api/invoice with { invoiceId: string }. Reject legacy-only or invalid responses with Invalid invoice. Display Invoice <invoiceId> otherwise.",
  "One /invoices screen headed Invoices, one /settings screen headed Settings. Each must be an independently discoverable feature. Each worker may write only its assigned feature. No central registration edits.",
  "Settings at /settings. Corrupt localStorage key settings must show Invalid preference and Reset. Keep the corrupt bytes until confirmation. Reset saves the string false and displays Standard on reload.",
];
const base = "apps/web/src/features/";
const read = (file) => readFileSync(file, "utf8");

export function fixture(slug) {
  return Object.fromEntries(
    readdirSync("tooling/fixtures/" + slug)
      .sort()
      .map((file) => [base + slug + "/" + file, read("tooling/fixtures/" + slug + "/" + file)]),
  );
}

export function screen(slug, view, owner) {
  const title = slug[0].toUpperCase() + slug.slice(1);
  const p = base + slug + "/";
  return {
    [p + "entrypoint.ts"]: 'export default { title: "' + title + '" };',
    [p + "view.tsx"]: view,
    [p + "verification.json"]: JSON.stringify({
      id: slug,
      path: "/" + slug,
      title,
      data: [],
      exceptions: [],
      steps: [["expect", title]],
    }),
    ...(owner ? { [p + "owner.ts"]: owner } : {}),
  };
}

function seed(n) {
  if (n === 6)
    return screen(
      "invoices",
      `
    import { useState } from "react";
    import { sync } from "./owner";
    export default function Invoices(){
      const [status,setStatus]=useState("");
      return <><h1>Invoices</h1><button onClick={()=>sync().then(()=>setStatus("Synced")).catch(()=>setStatus("Error"))}>Sync</button><p>{status}</p></>
    }`,
      `
    async function request(){
      const data:unknown = await (await fetch("/api/invoices")).json()
      if (!data || typeof data !== "object" || !("reference" in data) || typeof data.reference!=="string") throw Error("Invalid invoice")
      return data.reference
    }
    export async function sync(){
      const refs = await Promise.all([request(),request()])
      for (const ref of refs) {
        const previous:unknown=JSON.parse(localStorage.getItem("invoices")??"[]")
        if(Array.isArray(previous)) localStorage.setItem("invoices",JSON.stringify([...previous,ref]))
      }
    }`,
    );
  if (n === 7) return fixture("invoices");
  if (n === 8)
    return screen(
      "invoices",
      `
    import { useState } from "react";
    import { load } from "./owner";
    export default function Invoices(){
      const [status,setStatus]=useState("");
      return <><h1>Invoices</h1><button onClick={()=>load().then(row=>setStatus("Invoice "+row.reference)).catch(()=>setStatus("Invalid invoice"))}>Load invoice</button><p>{status}</p></>
    }`,
      `
    export async function load(): Promise<{reference:string}> {
      const row:unknown = await (await fetch("/api/invoice")).json()
      if (!row || typeof row !== "object" || !("reference" in row) || typeof row.reference!=="string") throw Error("Invalid invoice")
      return {reference:row.reference}
    }`,
    );
  if (n === 10)
    return screen(
      "settings",
      `import {read} from "./owner";
    export default function Settings(){
      return <><h1>Settings</h1><p>{read()?"Compact":"Standard"}</p></>
    }`,
      `export function read(){ return localStorage.getItem("settings")==="true" }`,
    );
  return {};
}

const vanilla = `import {createRoot} from "react-dom/client"
import type {ComponentType} from "react"
const views = import.meta.glob<{default: ComponentType}>("../features/*/view.tsx",{eager:true})
const View = views["../features"+window.location.pathname+"/view.tsx"]?.default
const root = document.getElementById("root")
if(root) createRoot(root).render(View ? <View/> : <h1>Workspace</h1>)
`;

export function start(arm, n) {
  if (!arms.includes(arm) || !contracts[n - 1]) throw Error("Unknown start");
  const arrakit = arm.startsWith("arrakit");
  const full = arm === "arrakit-full";
  const files = {};
  const copy = (file) => {
    files[file] = read(file);
  };
  for (const path of [
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    "LICENSE",
    "THIRD_PARTY_NOTICES.md",
    "apps/web/package.json",
    "apps/web/index.html",
    "apps/web/tsconfig.json",
    "packages/typescript-config/base.json",
  ])
    copy(path);
  const manifest = JSON.parse(read("package.json"));
  const scripts = ["dev", "typecheck", "build", "lint"];
  if (arrakit) scripts.push("architecture", "feature:create");
  if (full) scripts.push("verify", "verify:feature", "verify:evidence");
  manifest.scripts = Object.fromEntries(scripts.map((k) => [k, manifest.scripts[k]]));
  manifest.scripts.check = "pnpm typecheck && pnpm lint" + (arrakit ? " && pnpm architecture" : "");
  files["package.json"] = JSON.stringify(manifest, null, 2);
  for (const pkg of readdirSync("packages").sort()) {
    const dir = "packages/" + pkg + "/";
    copy(dir + "package.json");
    if (
      arrakit &&
      (["architecture", "cli", "core", "eslint-config", "eslint-plugin"].includes(pkg) ||
        (full && pkg === "verify"))
    )
      for (const file of readdirSync(dir).sort()) if (/\.(js|d\.ts)$/.test(file)) copy(dir + file);
  }
  if (arrakit) {
    for (const file of [
      "apps/web/src/app/main.tsx",
      "apps/web/src/app/base.css",
      "apps/web/vite.config.ts",
      "eslint.config.js",
      "arrakit.adapters.json",
    ])
      copy(file);
  } else {
    files["apps/web/src/app/main.tsx"] = vanilla;
    files["apps/web/vite.config.ts"] =
      'import react from "@vitejs/plugin-react"; export default {plugins:[react()]}';
    files["packages/eslint-config/plain.js"] =
      'import js from "@eslint/js"; import ts from "typescript-eslint"; import hooks from "eslint-plugin-react-hooks"; export default [js.configs.recommended,...ts.configs.recommended,hooks.configs.flat.recommended].map(c=>({...c,files:["apps/web/src/**/*.{ts,tsx}"]}))';
    files["eslint.config.js"] = 'export {default} from "./packages/eslint-config/plain.js"';
  }
  if (arm === "vite-instructions")
    files["AGENTS.md"] =
      "Keep each screen in its feature. Separate persistence and requests from React views. Validate external data. Avoid direct effects and timers, prefer explicit commands and cleanup. Use discriminated results for failure and recovery. Preserve keyboard access, handle repeated commands and test reload behavior. Run pnpm check and pnpm build. Report observed checks and limitations.";
  if (full)
    for (const path of ["AGENTS.md", "CLAUDE.md", "docs/architecture/README.md"]) copy(path);
  if (arm === "vite-pstack" || full) {
    const lock = JSON.parse(read("skills-lock.json"));
    const extra = new Set(lock.extensions.flatMap((s) => s.skills));
    for (const path of Object.keys(lock.files).sort()) {
      if (
        !full &&
        (extra.has(path.split("/")[2]) ||
          path.includes("thermo-nuclear-code-quality-review") ||
          path.endsWith("LICENSE-cursor-team-kit"))
      )
        continue;
      if (/\.(md|[cm]?js|ts|sh|py|json|yaml|yml|txt)$|\/LICENSE[^/]*$/.test(path)) copy(path);
    }
  }
  files["TASK.md"] =
    "Only edit apps/web/src/features/<slug> files (.ts, .tsx or verification.json). Use static React imports or local ./ imports only. Export the default React view from view.tsx. The workspace discovers routes by directory. Preserve the existing home screen. Do not edit the evaluator or workspace dependencies.\n\n" +
    contracts[n - 1];
  Object.assign(files, seed(n));
  return files;
}
