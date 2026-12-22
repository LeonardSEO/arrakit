import assert from "node:assert/strict";
import { readFileSync, writeFileSync, lstatSync } from "node:fs";

const categories = ["architecture", "react", "typescript", "testing", "verification"];
const origins = [
  "documented-dune",
  "pstack",
  "poteto",
  "reconstructed",
  "community",
  "react",
  "original",
];
const decisions = [
  "architecture",
  "types",
  "lint",
  "structural-validation",
  "regression-test",
  "runtime-verification",
  "documentation",
  "skill",
  "accepted-limitation",
];
const text = (value) => typeof value === "string" && value.trim().length > 0;
const json = (file) => JSON.parse(readFileSync(file, "utf8"));

export function readRegistry() {
  const rules = categories.flatMap((category) => {
    const rows = json("tooling/policy/rules/" + category + ".json");
    assert.ok(
      rows.length && rows.every((r) => r.category === category),
      "Wrong or empty category " + category,
    );
    return rows;
  });
  return {
    rules,
    effective: json("tooling/policy/rules/effective.json"),
    regressions: json("tooling/policy/regressions.json"),
    sources: json("tooling/policy/references.json"),
  };
}

function local(path, purpose) {
  assert.ok(
    text(path) && path.split("/").every((p) => /^[\w.-]+$/.test(p) && p !== "." && p !== ".."),
    "Invalid " + purpose,
  );
  assert.ok(
    lstatSync(path, { throwIfNoEntry: false })?.isFile(),
    "Missing " + purpose + " " + path,
  );
  return readFileSync(path, "utf8");
}

function checkSource(row, sources) {
  const { url, timestamp } = row.source ?? {};
  const purpose = row.id + " source";
  assert.ok(text(url), purpose);
  if (url.startsWith("https://")) {
    const entry = sources.find((s) => s.url === url);
    assert.ok(entry, purpose + " is missing from references.json");
    local(entry.documentation, purpose);
    const at = new URL(url).searchParams.get("t");
    if (at && at.endsWith("s")) {
      assert.match(timestamp ?? "", /^\d+:[0-5]\d$/, purpose);
      const [m, s] = timestamp.split(":").map(Number);
      assert.equal(at, 60 * m + s + "s", purpose);
    }
    return;
  }
  const [path, fragment, ...other] = url.split("#");
  const source = local(path, purpose);
  assert.ok(
    !other.length &&
      (fragment === undefined ||
        source.split(/\r?\n/).some(
          (line) =>
            /^#+ /.test(line) &&
            line
              .replace(/^#+ /, "")
              .toLowerCase()
              .replace(/[^\w -]/g, "")
              .replaceAll(" ", "-") === fragment,
        )),
    purpose + " has no heading " + fragment,
  );
}

function checkControls(row, controls, linked) {
  if (!["tsc", "eslint"].includes(row.enforcement)) return;
  assert.ok(Object.keys(row.controls ?? {}).length, "Missing controls for " + row.id);
  for (const [id, expected] of Object.entries(row.controls)) {
    const control = controls.find((c) => c.id === id);
    assert.ok(control && id.startsWith(row.enforcement + "/"), "Missing configuration for " + id);
    assert.ok(!linked.has(id), "Duplicate or conflicting binding for " + id);
    linked.add(id);
    if (row.enforcement === "tsc") {
      assert.equal(control.value, expected, id);
      continue;
    }
    const roles = Object.keys(control.profiles).filter((p) => !p.includes("/"));
    assert.deepEqual(roles.sort(), [...row.profiles].sort(), id);
    for (const [role, config] of Object.entries(control.profiles)) {
      assert.deepEqual(config, { severity: row.severity, settings: expected }, id + " in " + role);
    }
    if (id.startsWith("eslint/arrakit/")) {
      const name = id.split("/").at(-1);
      const page = local("docs/rules/" + name + ".md", "documentation");
      assert.ok(
        page.includes("arrakit/" + name) &&
          page.includes(
            row.source.url.startsWith("https://")
              ? row.source.url
              : row.source.url.replace("docs/", "../"),
          ),
        "Stale documentation for " + id,
      );
    }
  }
}

export function validate(data) {
  const ids = new Set(),
    links = new Set(),
    descriptions = new Map(),
    examples = new Map();
  for (const row of data.rules) {
    const { id } = row;
    assert.ok(!ids.has(id), "Duplicate id " + id);
    ids.add(id);
    assert.ok(
      categories.includes(row.category) &&
        id.startsWith(row.category + "/") &&
        /^[a-z]+\/[a-z][a-z0-9-]*$/.test(id),
      "Invalid id " + id,
    );
    for (const key of [
      "title",
      "description",
      "failureMode",
      "rationale",
      "enforcement",
      "bad",
      "good",
      "testAnchor",
      "symbol",
      "limitations",
    ])
      assert.ok(text(row[key]), id + " needs " + key);
    for (const key of ["scope", "alternatives", "exceptions"])
      assert.ok(
        Array.isArray(row[key]) &&
          row[key].every(text) &&
          (key === "exceptions" || row[key].length),
        id + " needs " + key,
      );
    assert.ok(
      row.status === "implemented" && ["error", "warn"].includes(row.severity),
      id + " must describe an active control",
    );
    assert.ok(
      origins.includes(row.origin) &&
        ["primary", "local-decision", "secondary", "inferred"].includes(row.confidence),
      id + " has unknown provenance",
    );
    const statement = row.description.toLowerCase().replace(/[^a-z0-9]/g, "");
    const pair = JSON.stringify([row.bad, row.good]);
    const previous = descriptions.get(statement) ?? examples.get(pair);
    assert.ok(row.bad !== row.good, id + " needs distinct examples");
    assert.ok(!examples.has(JSON.stringify([row.good, row.bad])), "Conflicting examples for " + id);
    if (previous) {
      const same = previous.severity === row.severity && previous.enforcement === row.enforcement;
      throw Error(
        (same ? "Duplicate" : "Conflicting") + " requirements " + previous.id + " and " + id,
      );
    }
    descriptions.set(statement, row);
    examples.set(pair, row);
    checkSource(row, data.sources);
    assert.ok(
      local(row.implementation, "implementation").includes(row.symbol),
      id + " has stale implementation",
    );
    assert.ok(local(row.test, "test").includes(row.testAnchor), id + " has stale test");
    checkControls(row, data.effective.controls, links);
  }
  for (const { id } of data.effective.controls)
    if (id.startsWith("eslint/arrakit/")) assert.ok(links.has(id), "Unregistered control " + id);
  const known = new Set();
  assert.ok(data.regressions.length, "Empty regression inventory");
  for (const item of data.regressions) {
    const { id, control, bad, good, decision, cause, reviewAfter } = item;
    assert.ok(
      text(id) &&
        !known.has(id) &&
        ids.has(control) &&
        decisions.includes(decision) &&
        text(cause) &&
        /^\d{4}-\d{2}-\d{2}$/.test(reviewAfter) &&
        Number.isFinite(Date.parse(reviewAfter)) &&
        new Date(reviewAfter).toISOString().slice(0, 10) === reviewAfter &&
        bad != null &&
        good != null &&
        JSON.stringify(bad) !== JSON.stringify(good),
      "Invalid regression " + id,
    );
    known.add(id);
  }
  return data;
}

const code = (value) => "`" + value + "`";
export function render({ rules, regressions }) {
  const lines = [
    "# Engineering controls",
    "",
    "Generated by `node tooling/registry.js --write`. Review the diff independently. Run `pnpm maintainer:check` to compare these pages and the resolved settings against the active requirements.",
    "",
    "Each entry describes one adopted requirement. The [effective catalog](../../tooling/policy/rules/effective.json) includes the detailed upstream preset settings. The source identifies the principle. Arrakit owns the exact checks, scopes and exceptions.",
    "",
    "The validator checks local files, heading fragments, test and implementation markers, manifest URLs, linked settings and registered custom ESLint rules. It flags duplicate descriptions, repeated bindings and reversed examples. Semantic conflicts, remote availability and test strength require separate review.",
    "",
    "## Where checks run",
    "",
    "Maintainers validate this registry and replay its regressions with `pnpm maintainer:check`. The starter checks its own effective lint and compiler settings with `pnpm integrity`. Run browser scenarios separately. Packed consumer checks require a local pack and smoke run. The separate planner and its independent acceptance exercise belong to the Arrakit source checkout.",
    "",
    "The review job uses the reviewer list on the trusted base branch. Configure eligible maintainers in `.github/control-reviewers.json` when adopting the starter. A sole maintainer can choose solo mode there. Otherwise a protected change without an eligible approval fails the review job. Protect the base branch and require the job in the host settings for merge enforcement. A passing local check gives no assurance about hosted settings.",
    "",
    "## Regression review",
    "",
    "Record the cause and decision in [regressions.json](../../tooling/policy/regressions.json). Add broken and repaired inputs to the [replay suite](../../tooling/tests/registry.test.js). Before each review date, run `node --test tooling/tests/registry.test.js`, compare valid-case rejections and elapsed time on the same host, then check whether an existing rule also catches the fault. The replay measures fixture overhead only. Report review effort separately. Removing or changing a control, case or exception requires independent review.",
    "",
    "| Regression | Control | Cause | Decision | Review by |",
    "| --- | --- | --- | --- | --- |",
    ...regressions.map(
      (r) => "| " + [r.id, code(r.control), r.cause, r.decision, r.reviewAfter].join(" | ") + " |",
    ),
  ];
  for (const r of rules) {
    const source = r.source.url;
    const ref = source.startsWith("https://") ? source : "../../" + source;
    lines.push(
      "",
      "## " + r.title,
      "",
      [code(r.id), r.status, r.enforcement, r.severity].join(" · "),
      "",
      r.description + " " + r.failureMode + " " + r.rationale,
      "",
      "- **Scope** " + r.scope.map(code).join(", "),
      "- **Exceptions** " + (r.exceptions.join(". ") || "None"),
      "- **Avoid** " + code(r.bad),
      "- **Prefer** " + code(r.good),
      "- **Repair** " + r.alternatives.join(" "),
      "- **Limits** " + r.limitations,
      "- [" +
        [r.origin, r.confidence, r.source.timestamp].filter(Boolean).join(" · ") +
        "](" +
        ref +
        ") · [Implementation](../../" +
        r.implementation +
        ") · [Test](../../" +
        r.test +
        ")",
    );
    if (r.controls) lines.push("- **Controls** " + Object.keys(r.controls).map(code).join(", "));
  }
  return lines.join("\n") + "\n";
}

if (import.meta.main) {
  const data = validate(readRegistry());
  const path = "docs/rules/registry.md",
    page = render(data);
  if (process.argv.includes("--write")) writeFileSync(path, page);
  else if (local(path, "documentation") !== page)
    throw Error(
      "Registry documentation drift. Review the change and run node tooling/registry.js --write.",
    );
  for (const item of data.regressions)
    if (Date.parse(item.reviewAfter) <= Date.now())
      console.warn("Review regression " + item.id + " for duplicate or obsolete controls.");
  console.log(
    data.rules.length,
    "engineering requirements,",
    data.regressions.length,
    "regression pairs",
  );
}
