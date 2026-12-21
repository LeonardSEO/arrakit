import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { once } from "node:events";
import assert from "node:assert/strict";

const version = JSON.parse(readFileSync("package.json")).version;

function prepare(lock, update) {
  const archives = new Map();
  const result = lock.replace(
    /^  '(@arrakit\/([a-z-]+))@([\d.]+)':\n    resolution: \{integrity: (sha512-[^}]+)\}$/gm,
    (entry, name, slug, pin, hash) => {
      const file = resolve("artifacts/packages", "arrakit-" + slug + "-" + version + ".tgz");
      const bytes = readFileSync(file);
      const integrity = "sha512-" + createHash("sha512").update(bytes).digest("base64");
      if (update || process.env.ARRAKIT_RELEASE_ARCHIVES === "true")
        assert.equal(pin, version, name + " version drift");
      if (!update && process.env.ARRAKIT_RELEASE_ARCHIVES === "true")
        assert.equal(hash, integrity, name + " archive differs from the starter lock");
      if (update || (pin === version && hash === integrity))
        archives.set("/" + name + "/-/" + slug + "-" + version + ".tgz", bytes);
      return update ? entry.replace(hash, integrity) : entry;
    },
  );
  if (update || process.env.ARRAKIT_RELEASE_ARCHIVES === "true")
    assert.equal(archives.size, 7, "Review the starter dependency set");
  return { result, archives };
}

export async function fetchStarter(project, pnpm) {
  const { archives } = prepare(readFileSync(join(project, "pnpm-lock.yaml"), "utf8"), false);
  if (archives.size !== 7) {
    pnpm("fetch", "--frozen-lockfile");
    return;
  }
  const server = createServer((request, response) => {
    const bytes = archives.get(request.url);
    if (!bytes) return response.writeHead(404).end();
    response.writeHead(200, {
      "content-type": "application/octet-stream",
      "content-length": bytes.length,
    });
    response.end(bytes);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const registry = "http://127.0.0.1:" + server.address().port + "/";
    await promisify(execFile)(
      "pnpm",
      ["fetch", "--frozen-lockfile", "--config.@arrakit:registry=" + registry],
      { cwd: project, shell: process.platform === "win32" },
    );
  } finally {
    server.close();
  }
}

if (import.meta.main) {
  const path = "starter/pnpm-lock.yaml";
  writeFileSync(path, prepare(readFileSync(path, "utf8"), true).result);
}
