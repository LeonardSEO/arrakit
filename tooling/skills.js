import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, sep, resolve, dirname } from "node:path";
import { existsSync } from "node:fs";

const extensions = [
  {
    repository: "https://github.com/LeonardSEO/skills",
    commit: "c8adf2b2de6e7fa598b03b52353eccbcef0686fd",
    skills: [
      "agent-browser",
      "apple-design",
      "brainstorming",
      "design-taste-frontend",
      "find-skills",
      "frontend-design",
      "grill-with-docs",
      "humanize-writing",
      "improve-codebase-architecture",
      "systematic-debugging",
      "test-driven-development",
      "unslop-design",
      "unslop-ui",
      "untangle-codebase",
      "ux-clarity",
      "vercel-react-best-practices",
      "verification-before-completion",
      "writing-plans",
    ],
    aliases: { "unslop-design": "unslop" },
    reused: ["create-verification-skill", "thermo-nuclear-code-quality-review"],
  },
  {
    repository: "https://github.com/cameronfreer/lean4-skills",
    commit: "3f913c66251b8712bb58e6ce83a453fa96e3f94f",
    skills: ["lean4"],
    path: "plugins/lean4/skills",
  },
];
const localOnly = ["new-feature", "evidence-driven-testing"];

export function checkSkill(file, text, seen) {
  const [, header, body] = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/) ?? [];
  const name = header?.match(/^name:\s*["']?([a-z0-9-]+)["']?\s*$/m)?.[1];
  if (!name || name !== file.split("/").at(-2)) throw Error("Invalid skill name in " + file);
  const hash = createHash("sha256").update(body.trim().replaceAll("\r\n", "\n")).digest("hex");
  for (const key of [name, hash]) {
    if (seen.has(key)) throw Error("Duplicate skill: " + file + " and " + seen.get(key));
    seen.set(key, file);
  }
}

export function inventory() {
  const seen = new Map();
  const files = {},
    links = [],
    skills = [];
  for (const file of readdirSync(".agents", { recursive: true, withFileTypes: true })
    .filter((x) => x.isFile())
    .map((x) => join(x.parentPath, x.name).split(sep).join("/"))
    .sort()) {
    const data = readFileSync(file);
    if (file.endsWith("/SKILL.md")) checkSkill(file, data.toString(), seen);
    if (localOnly.some((name) => file.startsWith(".agents/skills/" + name + "/"))) continue;
    files[file] = {
      sha256: createHash("sha256").update(data).digest("hex"),
      executable: Boolean(statSync(file).mode & 0o111),
    };
    if (file.endsWith("/SKILL.md")) skills.push(file);
    if (file.endsWith(".md"))
      for (const match of data
        .toString()
        .replace(/^```[^\n]*\n[\s\S]*?^```\s*$/gm, "")
        .matchAll(/\]\(([^)#:\s]+)(?:#[^)]*)?\)/g)) {
        const url = match[1];
        if (!existsSync(resolve(dirname(file), url))) links.push({ file, url });
      }
  }
  return {
    repository: "https://github.com/cursor/plugins",
    commit: "6e5454d3122958dd6a90e7299668a37cf2440ec3",
    extensions,
    skills,
    unresolvedRelativeLinks: links,
    files,
  };
}
if (import.meta.main && process.argv[2] === "--snapshot")
  writeFileSync("skills-lock.json", JSON.stringify(inventory(), null, 2) + "\n");
