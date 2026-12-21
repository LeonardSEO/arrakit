import { test } from "node:test";
import assert from "node:assert/strict";
import { checkSkill } from "../skills.js";
import { readFileSync } from "node:fs";

const skill = (name, body) => "---\nname: " + name + "\n---\n" + body;
test("skill IDs match folders and repeated IDs or identical bodies fail", () => {
  const seen = new Map();
  checkSkill("skills/unslop/SKILL.md", skill("unslop", "Edit prose"), seen);
  checkSkill("skills/unslop-design/SKILL.md", skill("unslop-design", "Design interfaces"), seen);
  assert.throws(
    () => checkSkill("other/unslop/SKILL.md", skill("unslop", "New text"), seen),
    /Duplicate/,
  );
  assert.throws(
    () => checkSkill("skills/copy/SKILL.md", skill("copy", "Edit prose\r\n"), seen),
    /Duplicate/,
  );
  assert.throws(
    () => checkSkill("skills/wrong/SKILL.md", skill("another", "Other"), seen),
    /Invalid/,
  );
});
test("local-only additions never enter the distribution", () => {
  const { files } = JSON.parse(readFileSync("skills-lock.json", "utf8"));
  const paths = Object.keys(files);
  for (const id of ["new-feature", "evidence-driven-testing"])
    assert.ok(!paths.some((p) => p.startsWith(".agents/skills/" + id + "/")));
  for (const id of [
    "lean4",
    "create-verification-skill",
    "thermo-nuclear-code-quality-review",
    "unslop",
    "unslop-ui",
    "unslop-design",
  ])
    assert.ok(files[".agents/skills/" + id + "/SKILL.md"]);
});
