# Ledger with a local invoice server

This optional reference uses the same invoice UI, domain validator and service contract as the browser planner. The alternative composition root selects a same-origin HTTP adapter at build time. Node runs a SQLite database with account-scoped reads, a unique reference per account and atomic version-checked updates and deletes. The server recomputes totals. Other planner preferences remain browser-local.

From the repository root with the pinned Node version, run:

```sh
node examples/ledger/server.mjs provision
node examples/ledger/server.mjs
```

Open http://127.0.0.1:4810/invoices and use the key in the newly created local file. Keep this credential private. Provision a separate key per account. The same key can sign in to two browser profiles. Reload the second profile to synchronize invoices. Concurrent edits return a conflict rather than overwriting a newer version. Logout revokes the current session. Sessions expire after an hour.

Run `node examples/ledger/check.mjs` for the HTTP and browser tests with a temporary database. Persistent demo credentials and data live under ignored artifacts/ledger/local. Never upload that directory. The starter and npm archives exclude this example.

This is a loopback reference for development. It uses experimental node:sqlite, local access keys and HTTP. Do not expose it on a network. A deployed service needs TLS, managed identity, key rotation, operational monitoring and backups. No external identity provider or multi-device network deployment is included.
