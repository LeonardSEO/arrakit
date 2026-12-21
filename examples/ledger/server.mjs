import { createServer } from "node:http";
import { createHash, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { build } from "vite";
import { invoice, total } from "../planner/src/features/invoices/domain/invoice.ts";

const digest = (value) => createHash("sha256").update(value).digest("hex");
const random = () => randomBytes(32).toString("base64url");
const login =
  '<!doctype html><html lang="en"><title>Ledger login</title><main><h1>Ledger</h1><form action="/login" method="post"><label>Access key <input type="password" name="key" required></label><button>Sign in</button></form></main></html>';
const cookie = (value, age) =>
  "ledger=" + value + "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" + age;
const root = resolve(import.meta.dirname, "../planner");
const dist = resolve("artifacts/ledger/dist");
export async function buildClient() {
  await build({
    root,
    logLevel: "error",
    build: { outDir: dist, emptyOutDir: true },
    plugins: [
      {
        name: "server-backed-invoices",
        enforce: "pre",
        resolveId(id, importer) {
          if (id === "./owner" && importer?.startsWith(join(root, "src/features/invoices/")))
            return join(import.meta.dirname, "remote.ts");
        },
      },
    ],
  });
}
function database(path) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA foreign_keys=ON;
 PRAGMA busy_timeout=3000;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, credential TEXT UNIQUE NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, owner INTEGER NOT NULL REFERENCES users, expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS invoices(id INTEGER PRIMARY KEY AUTOINCREMENT, owner INTEGER NOT NULL REFERENCES users, reference TEXT NOT NULL, version INTEGER NOT NULL, payload TEXT NOT NULL, UNIQUE(owner,reference));`);
  return db;
}
function write(db, owner, command) {
  const prev = command?.previous;
  if (prev !== undefined && !invoice(prev)) return "invalid";
  if (command?.kind === "delete" && prev)
    return db
      .prepare("DELETE FROM invoices WHERE owner=? AND id=? AND version=?")
      .run(owner, prev.id, prev.version).changes
      ? "saved"
      : "conflict";
  if (command?.kind !== "save" || !command.draft) return "invalid";
  const { reference, customer, status, lines } = command.draft;
  const row = { reference, customer, status, lines };
  if (!invoice({ ...row, id: 1, version: 1, totalCents: total(lines) })) return "invalid";
  const payload = JSON.stringify({ ...row, totalCents: total(lines) });
  try {
    if (prev)
      return db
        .prepare(
          "UPDATE invoices SET reference=?,payload=?,version=version+1 WHERE owner=? AND id=? AND version=?",
        )
        .run(reference, payload, owner, prev.id, prev.version).changes
        ? "saved"
        : "conflict";
    db.prepare("INSERT INTO invoices(owner,reference,version,payload) VALUES(?,?,1,?)").run(
      owner,
      reference,
      payload,
    );
    return "saved";
  } catch (error) {
    if (error.errcode === 2067) return "duplicate";
    throw error;
  }
}
export function ledger(path) {
  const db = database(path);
  const server = createServer(async (req, res) => {
    const send = (code, body = "", type = "text/plain") => {
      res.writeHead(code, {
        "Content-Type": type,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy":
          "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'",
      });
      res.end(body);
    };
    const host = "127.0.0.1:" + req.socket.localPort;
    if (req.headers.host !== host || !["POST", "GET"].includes(req.method)) return send(403);
    const post = req.method === "POST";
    if (post && req.headers.origin !== "http://" + host) return send(403);
    try {
      let body = "";
      if (post) {
        req.setEncoding("utf8");
        for await (const part of req) {
          body += part;
          if (body.length > 65536) return send(413);
        }
      }
      const path = req.url;
      const now = Date.now();
      const token = digest(req.headers.cookie?.match(/(?:^|; *)ledger=([\w-]+)/)?.[1] ?? "");
      if (post && path === "/login") {
        const key = new URLSearchParams(body).get("key");
        const user = db.prepare("SELECT id FROM users WHERE credential=?").get(digest(key ?? ""));
        if (!user) return send(401, "Invalid key");
        const session = random();
        db.prepare("DELETE FROM sessions WHERE expires<=? OR token=?").run(now, token);
        db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
          digest(session),
          user.id,
          now + 3600000,
        );
        res.setHeader("Set-Cookie", cookie(session, 3600));
        res.setHeader("Location", "/invoices");
        return send(303);
      }
      const who = db
        .prepare("SELECT owner FROM sessions WHERE token=? AND expires>?")
        .get(token, now);
      if (!who) return post || path.startsWith("/api/") ? send(401) : send(200, login, "text/html");
      const binding = digest("page:" + token);
      if (post && path === "/logout") {
        if (new URLSearchParams(body).get("binding") !== binding) return send(403);
        db.prepare("DELETE FROM sessions WHERE token=?").run(token);
        res.setHeader("Set-Cookie", cookie("", 0));
        res.setHeader("Location", "/");
        return send(303);
      }
      if (path === "/api/invoices") {
        if (req.headers["x-ledger-page"] !== binding) return send(403);
        if (!post) {
          const rows = db
            .prepare("SELECT id,version,payload FROM invoices WHERE owner=? ORDER BY id DESC")
            .all(who.owner);
          return send(
            200,
            JSON.stringify(
              rows.map(({ id, version, payload }) => ({ ...JSON.parse(payload), id, version })),
            ),
            "application/json",
          );
        }
        if (req.headers["content-type"] !== "application/json") return send(415);
        const result = write(db, who.owner, JSON.parse(body));
        return send(
          result === "invalid" ? 400 : result === "saved" ? 200 : 409,
          JSON.stringify(result),
          "application/json",
        );
      }
      if (post) return send(404);
      if (/^\/assets\/[\w.-]+\.(js|css)$/.test(path))
        return send(
          200,
          readFileSync(join(dist, path)),
          path.endsWith(".js") ? "text/javascript" : "text/css",
        );
      if (!/^\/(invoices|customers|settings|products|dashboard)?$/.test(path)) return send(404);
      return send(
        200,
        readFileSync(join(dist, "index.html"), "utf8")
          .replace("</head>", `<meta name="session" content="${binding}"></head>`)
          .replace(
            "</body>",
            `<form action="/logout" method="post"><input type="hidden" name="binding" value="${binding}"><button>Sign out</button></form></body>`,
          ),
        "text/html",
      );
    } catch (error) {
      if (error instanceof SyntaxError || error instanceof TypeError) return send(400);
      send(500);
    }
  });
  server.once("close", () => db.close());
  function provision() {
    const key = random();
    db.prepare("INSERT INTO users(credential) VALUES(?)").run(digest(key));
    return key;
  }
  return { server, provision };
}
if (import.meta.main) {
  process.umask(0o077);
  const folder = resolve("artifacts/ledger/local");
  mkdirSync(folder, { recursive: true });
  const { server, provision } = ledger(join(folder, "ledger.sqlite"));
  if (process.argv[2] === "provision") {
    const file = join(folder, random() + ".key");
    writeFileSync(file, provision(), { flag: "wx", mode: 0o600 });
    console.log("New local account. Read its access key from", file);
  } else {
    await buildClient();
    server.listen(4810, "127.0.0.1", () => console.log("http://127.0.0.1:4810/invoices"));
  }
}
