# React application

Use the Node version in `.node-version` and the pnpm version in `package.json`. Run `pnpm install --frozen-lockfile` if installation was skipped.

```sh
pnpm dev
```

## Add a feature

Run `pnpm feature:create orders`. Open `/orders`, edit the feature under `apps/web/src/features/orders/` and describe its real behavior in `verification.json`. [Architecture](docs/architecture/README.md) explains the boundaries.

For a reference list with localStorage, a memory adapter, contract tests and a browser scenario, use `pnpm feature:create invoices --data`. Only `owner.ts` writes to the feature key. This example assumes a single browser tab.

| Command | Purpose |
| --- | --- |
| `pnpm fast` | Check types and architecture |
| `pnpm check` | Check skills, policy, types, lint, dependency graphs, tests and dead code |
| `pnpm build` | Build and check React Compiler coverage |
| `pnpm browser:install` | Install Chromium once |
| `pnpm verify:feature orders` | Test one feature |
| `pnpm verify` | Test all discovered routes |
| `pnpm verify:evidence` | Capture reports and media with FFmpeg on PATH |
| `pnpm accept <dist> <suite>` | Check a build against an independently reviewed suite |
| `pnpm hooks` | Install local Git hooks after reviewing your hooks path |
| `pnpm agents:link` | Link Claude Code and OpenCode to the bundled skills |

## Before your first pull request

Set your own owners in `.github/CODEOWNERS` and eligible reviewer logins in `.github/control-reviewers.json` on the base branch. With an empty list only an independent administrator of this repository may approve, as verified through GitHub. An explicit list replaces that fallback. If you work alone, commit `{"mode":"solo"}` there to let administrators change protected paths without a second reviewer.

When you intentionally rename a test or change an expected result, CI reports the old name. Add it to `tooling/policy/retired-cases.json` in the same pull request, for example `[{"case":"path/to/file → old name","reason":"New wording"}]`.

Add your own skills in new folders under `.agents/skills`. The bundled ones stay locked.

Require quality and review checks on the host. See [independent acceptance](https://github.com/LeonardSEO/arrakit/blob/main/docs/decisions/0003-trust.md) before adding your own suite. Keep sensitive data out of [browser evidence](docs/verification.md).

Retain the [license](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md) when redistributing.
