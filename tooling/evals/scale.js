import { spawn, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { arch, cpus, platform, release, tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const candidate = process.argv[2] === "--candidate";
const revision = candidate ? "HEAD" : (process.argv[2] ?? "HEAD");
if (!/^(HEAD|[0-9a-f]{7,40})$/.test(revision)) throw Error("Provide a trusted commit SHA or HEAD");
const commit = execFileSync("git", ["rev-parse", "--verify", revision + "^{commit}"], {
  encoding: "utf8",
}).trim();
const archive = candidate
  ? null
  : execFileSync("git", ["archive", commit], { maxBuffer: 128 * 1024 ** 2 });
const hash = (data) => createHash("sha256").update(data).digest("hex");
const feedback = process.argv[3] === "--feedback";
const output = candidate
  ? "artifacts/evals/candidate.json"
  : feedback
    ? "artifacts/evals/feedback.json"
    : "artifacts/evals/scale.json";
const time =
  existsSync("/usr/bin/time") &&
  (platform() === "darwin" ? "-l" : platform() === "linux" ? "-v" : null);
const report = {
  commit: candidate ? null : commit,
  node: process.version,
  pnpm: execFileSync("pnpm", ["--version"], { encoding: "utf8" }).trim(),
  os: [platform(), release(), arch()],
  cpu: cpus()[0]?.model,
  logicalCpus: cpus().length,
  startedAt: new Date().toISOString(),
  projects: [],
};
mkdirSync("artifacts/evals", { recursive: true });
function save() {
  writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
}

function bundle(root) {
  const dist = join(root, "apps/web/dist");
  const files = readdirSync(dist, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name))
    .sort();
  const result = { files: files.length, bytes: 0, gzipBytes: 0, sha256: null };
  const digest = createHash("sha256");
  for (const file of files) {
    const data = readFileSync(file);
    digest.update(file.slice(dist.length)).update("\0").update(hash(data));
    result.bytes += data.length;
    result.gzipBytes += gzipSync(data).length;
  }
  result.sha256 = digest.digest("hex");
  return result;
}

async function measure(cwd, gate, args) {
  const invocation = time ? ["/usr/bin/time", time, ...args] : args;
  const start = performance.now();
  const child = spawn(invocation[0], invocation.slice(1), {
    cwd,
    env: { ...process.env, BASE_SHA: "", GITHUB_SHA: candidate ? "" : commit, LC_ALL: "C" },
    timeout: 180_000,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (chunk) => {
      log = (log + chunk).slice(-6000);
    });
  const code = await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("close", resolve);
  });
  const ms = Math.round(performance.now() - start);
  const bytes = log.match(/(\d+)\s+maximum resident set size/)?.[1];
  const kib = log.match(/Maximum resident set size \(kbytes\):\s*(\d+)/)?.[1];
  const peakRssBytes = bytes ? Number(bytes) : kib ? Number(kib) * 1024 : null;
  if (code !== 0) {
    process.exitCode = 1;
    console.error(gate, log);
  }
  return { gate, ms, peakRssBytes, code };
}

async function checkFeedback(cwd, pass, run) {
  const commands = ["typecheck", "architecture"];
  pass.pairs = [];
  for (let i = 0; i < 3; i++) {
    const pair = {};
    for (const mode of i % 2 ? ["parallel", "serial"] : ["serial", "parallel"]) {
      const start = performance.now();
      const test = (gate) => run(mode + "-" + i + "-" + gate, "pnpm", gate);
      if (mode === "parallel") await Promise.all(commands.map(test));
      else for (const gate of commands) await test(gate);
      pair[mode] = Math.round(performance.now() - start);
    }
    pass.pairs.push(pair);
  }

  const dir = join(cwd, "apps/web/src/features/order-1");
  const dependency = join(dir, "send.ts");
  writeFileSync(dependency, "export const send = () => 1;\n", { flag: "wx" });
  writeFileSync(
    join(dir, "call.ts"),
    'import { send } from "./send";\nexport function execute() { send(); }\n',
    { flag: "wx" },
  );
  const lint = (...extra) => {
    const raw = execFileSync("pnpm", ["exec", "eslint", "apps/web/src", "-f", "json", ...extra], {
      cwd,
      encoding: "utf8",
      timeout: 60000,
    });
    return JSON.parse(raw);
  };
  const diagnostics = (...extra) => {
    let output;
    try {
      output = lint(...extra);
    } catch (error) {
      if (error.status !== 1) throw error;
      output = JSON.parse(error.stdout);
    }
    return output.flatMap((file) =>
      file.messages.map((m) => ({ file: file.filePath.slice(cwd.length + 1), rule: m.ruleId })),
    );
  };
  const cache = ["--cache", "--cache-strategy", "content"];
  pass.cache = { initial: diagnostics(...cache) };
  writeFileSync(dependency, "export const send = () => Promise.resolve(1);\n");
  pass.cache.afterCached = diagnostics(...cache);
  pass.cache.afterFull = diagnostics();
  if (
    pass.cache.initial.length ||
    !pass.cache.afterFull.some(
      (m) => m.file.endsWith("/call.ts") && m.rule === "@typescript-eslint/no-floating-promises",
    )
  )
    throw Error("Unexpected diagnostic control result");
  save();
}

for (const count of feedback ? [100] : [10, 50, 100, 500]) {
  const cwd = realpathSync(mkdtempSync(join(tmpdir(), "arrakit-scale-")));
  try {
    if (candidate) {
      const { collect } = await import("../distribution.js");
      const payload = collect(false);
      const digest = hash(JSON.stringify(payload));
      if (report.templateDigest && report.templateDigest !== digest)
        throw Error("Candidate changed between trials");
      report.templateDigest = digest;
      for (const [name, bytes, mode] of payload) {
        mkdirSync(join(cwd, name, ".."), { recursive: true });
        writeFileSync(join(cwd, name), Buffer.from(bytes, "base64"), { mode, flag: "wx" });
      }
    } else execFileSync("tar", ["-xf", "-"], { cwd, input: archive });
    const read = (file) => readFileSync(join(cwd, file));
    const project = {
      count,
      lock: hash(read("pnpm-lock.yaml")),
      instructionBytes: read("AGENTS.md").length,
      skillEntryBytes: JSON.parse(read("skills-lock.json")).skills.reduce(
        (sum, path) => sum + read(path).length,
        0,
      ),
      passes: [],
    };
    report.projects.push(project);
    for (const state of ["cold", "warm"]) {
      const pass = { state, results: [] };
      project.passes.push(pass);
      async function run(gate, ...args) {
        const sample = await measure(cwd, gate, args);
        pass.results.push(sample);
        console.log(count, state, gate, sample.ms, sample.code);
        save();
        return sample.code === 0;
      }
      if (!(await run("install", "pnpm", "install", "--offline", "--frozen-lockfile"))) break;
      if (
        state === "cold" &&
        !(await run(
          "generate",
          process.execPath,
          "--input-type=module",
          "-e",
          "import {generate} from '@arrakit/cli'; for (let i=1;i<=" +
            count +
            ";i++) generate(process.cwd(), 'order-'+i)",
        ))
      )
        break;
      if (feedback) {
        await checkFeedback(cwd, pass, run);
        break;
      }
      for (const gate of [
        "integrity",
        "typecheck",
        "lint",
        "architecture",
        "cruise",
        "test",
        "deadcode",
      ])
        await run(gate, "pnpm", gate);
      if (await run("build", "pnpm", "build")) pass.bundle = bundle(cwd);
      await run("verifyOne", "pnpm", "verify:feature", "order-1");
      await run(
        "tsIncremental",
        "pnpm",
        "exec",
        "tsc",
        "--noEmit",
        "-p",
        "apps/web",
        "--incremental",
        "--tsBuildInfoFile",
        ".arrakit-tmp/trial.tsbuildinfo",
      );
      await run(
        "lintCached",
        "pnpm",
        "exec",
        "eslint",
        "apps/web/src",
        "--max-warnings",
        "0",
        "--cache",
        "--cache-strategy",
        "content",
      );
      await run(
        "lintOne",
        "pnpm",
        "exec",
        "eslint",
        "apps/web/src/features/order-1",
        "--max-warnings",
        "0",
      );
      const start = performance.now();
      await Promise.all(
        ["typecheck", "architecture"].map((gate) => run(gate + "Concurrent", "pnpm", gate)),
      );
      pass.concurrentWallMs = Math.round(performance.now() - start);
      save();
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}
report.endedAt = new Date().toISOString();
save();
