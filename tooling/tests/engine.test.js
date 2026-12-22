import { test } from "node:test";
import assert from "node:assert/strict";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildDigest, checkFresh, writeEvidence } from "../../packages/verify/evidence.js";
import { assertObserved } from "../../packages/verify/steps.js";
import { verify } from "@arrakit/verify";

const temp = (t) => {
  const dir = mkdtempSync(join(tmpdir(), "arrakit-engine-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};
test("evidence binds output paths, exact map, browser, cases and verdict", (t) => {
  const dir = temp(t);
  writeFileSync(join(dir, "index.html"), "");
  writeFileSync(join(dir, "a.js"), "test");
  const digest = buildDigest(dir);
  writeFileSync(join(dir, "b.js"), "test");
  rmSync(join(dir, "a.js"));
  assert.notEqual(buildDigest(dir), digest);
  const identity = {
    passed: true,
    digest,
    mapDigest: "one",
    verifierDigest: "engine",
    results: [{ id: "orders", scenario: "default", width: 390, passed: true }],
    feature: "orders",
    mode: "standalone",
    browser: "chromium",
    visualDigest: null,
    cases: [["orders", "default", 390]],
  };
  checkFresh(identity, { ...identity });
  for (const key of Object.keys(identity))
    assert.throws(() => checkFresh({ ...identity, [key]: false }, identity));
});
test("HTML escapes diagnostic payloads on failure", (t) => {
  const dir = temp(t);
  writeEvidence(dir, {
    viewport: { width: 390 },
    scenario: "default",
    id: "orders",
    checks: [],
    errors: ["</pre><script>alert()</script>"],
  });
  assert.ok(!readFileSync(join(dir, "report.html"), "utf8").includes("<script>"));
});
test("expected state must match the browser observation", () => {
  for (const [step, actual] of [
    [["valid", "Name", false], false],
    [["enabled", "Pay", false], false],
    [["checked", "Paid", true], true],
    [["value", "Name", ""], ""],
    [["focused", "Name"], true],
    [["count", "button", 2], 2],
    [["stored", "yes"], "yes"],
    [["url", "/ready"], "/ready"],
  ]) {
    assertObserved(step, actual);
    assert.throws(() => assertObserved(step, null));
  }
});

if (process.env.ARRAKIT_BROWSER_TESTS === "1") {
  const read = (path) => JSON.parse(readFileSync(path, "utf8"));
  test("a missing storage record cannot equal a success marker and unexpected errors fail", async (t) => {
    const f = fixture(t, '<p>Ready</p><script>console.error("unexpected failure")</script>', {
      steps: [
        ["expect", "Ready"],
        ["stored", "completed"],
      ],
    });
    await assert.rejects(verify(f), /unexpected failure/);
    const failed = read(
      join(
        f.output,
        readdirSync(f.output).find((n) => n.endsWith(".json")),
      ),
    );
    for (const result of failed.results) {
      const log = read(join(f.output, result.path.replace("report.html", "assertions.json")));
      assert.equal(log.actions.at(-1).observed, null);
      assert.equal(log.actions.at(-1).passed, false);
      assert.equal(log.consoleErrors[0].expected, false);
    }
  });
  function fixture(t, content, scenario) {
    const dir = temp(t),
      dist = join(dir, "dist"),
      map = join(dir, "verification.json"),
      output = join(dir, "output");
    mkdirSync(dist);
    writeFileSync(
      join(dist, "index.html"),
      '<!doctype html><html lang="en"><title>Orders</title><main><h1>Orders</h1>' +
        content +
        "</main></html>",
    );
    writeFileSync(
      map,
      JSON.stringify({
        id: "orders",
        title: "Orders",
        data: [],
        exceptions: [],
        path: "/orders",
        ...scenario,
      }),
    );
    return { dist, map, output };
  }
  test("browser observes declared failures, retry, durable writes, focus and separate contexts", async (t) => {
    const f = fixture(
      t,
      `
      <label>Name <input required></label>
      <button onclick="save()">Save</button>
      <output></output>
      <script>
        const input=document.querySelector('input');
        input.value=localStorage.getItem('orders')||'';
        async function save(){
          try{
            const r=await fetch('/api/save',{method:'POST'});
            if(!r.ok) throw Error();
            localStorage.setItem('orders',input.value);
            document.querySelector('output').textContent='Saved';
          }catch{
            document.querySelector('output').textContent='Failed';
          }
        }
      </script>`,
      {
        steps: [
          ["expect", "Orders"],
          ["enabled", "Save", true],
          ["valid", "Name", false],
          ["fill", "Name", "abc"],
          ["focused", "Name"],
          ["click", "Save"],
          ["respond", 1],
          ["expect", "Failed"],
          ["click", "Save"],
          ["respond", 2],
          ["expect", "Saved"],
          ["hidden", "Failed"],
          ["tab", "peer"],
          ["value", "Name", "abc"],
          ["profile", "guest"],
          ["value", "Name", ""],
          ["profile", "main"],
          ["stored", "abc"],
        ],
        responses: [
          { path: "/api/save", body: {}, method: "POST", status: 409 },
          { path: "/api/save", body: {}, method: "POST" },
        ],
        scenarios: [
          {
            id: "offline",
            steps: [
              ["click", "Save"],
              ["respond", 1],
              ["expect", "Failed"],
            ],
            responses: [{ path: "/api/save", body: null, method: "POST", abort: true }],
          },
        ],
      },
    );
    const run = await verify(f);
    assert.equal(run.results.length, 4);
    for (const result of run.results) {
      const log = read(join(f.output, result.path.replace("report.html", "assertions.json")));
      assert.equal(log.networkErrors.length, 1);
      assert.equal(log.networkErrors[0].expected, true);
      assert.ok(log.actions.every((step) => step.passed));
    }
  });
  test("an action must change a later result", async (t) => {
    const button = '<p>Stored locally</p><button onclick="void 0">Save</button>';
    for (const outcome of [
      ["expect", "Stored locally"],
      ["hidden", "Could not svae"],
      ["count", "button", 1],
    ])
      await assert.rejects(
        verify(fixture(t, button, { steps: [["expect", "Orders"], ["click", "Save"], outcome] })),
        /already passes before this action/,
      );
  });
  test("state checks wait for asynchronous updates", async (t) => {
    const f = fixture(
      t,
      "<button onclick=\"setTimeout(()=>document.querySelector('ul').innerHTML='<li>One</li>',300)\">Add</button><ul></ul>",
      {
        steps: [
          ["expect", "Orders"],
          ["click", "Add"],
          ["count", "listitem", 1],
        ],
      },
    );
    assert.equal((await verify(f)).passed, true);
  });
  test("a missing FFmpeg keeps the WebM recording", async (t) => {
    const f = fixture(t, "<p>Ready</p>", { steps: [["expect", "Ready"]] });
    const path = process.env.PATH;
    process.env.PATH = f.output;
    let run;
    try {
      run = await verify({ ...f, evidence: true });
    } finally {
      process.env.PATH = path;
    }
    const log = read(join(f.output, run.results[0].path.replace("report.html", "assertions.json")));
    assert.ok(log.files.includes("demonstration.webm"));
    assert.equal(log.notices.length, 1);
  });
  test("visual gate refuses missing baselines, compares fixtures, emits failure evidence", async (t) => {
    const f = fixture(t, "<p>Ready</p>", { steps: [["expect", "Ready"]] });
    const visual = join(f.output, "fixtures");
    mkdirSync(visual, { recursive: true });
    await assert.rejects(verify({ ...f, visual }), /No approved visual baseline/);
    const failed = read(
      join(
        f.output,
        readdirSync(f.output).find((n) => n.endsWith(".json")),
      ),
    );
    assert.equal(failed.passed, false);
    assert.equal(failed.results.length, 2);
    for (const result of failed.results) {
      const dir = join(f.output, result.path, "..");
      const log = read(join(dir, "assertions.json"));
      for (const file of [
        "trace.zip",
        "before.png",
        "after.png",
        "failure.png",
        "demonstration.mp4",
      ])
        assert.ok(log.files.includes(file));
      const sample = read(join(dir, "candidate.json"));
      const target = join(visual, sample.name);
      copyFileSync(join(dir, "after.png"), target + ".png");
      writeFileSync(target + ".json", JSON.stringify({ ...sample, review: "synthetic test only" }));
    }
    const ok = await verify({ ...f, visual });
    assert.equal(ok.passed, true);
    const html = join(f.dist, "index.html");
    writeFileSync(html, readFileSync(html, "utf8").replace("<p>", '<p style="font-size:30px">'));
    await assert.rejects(verify({ ...f, visual }), /Visual regression/);
  });
}
