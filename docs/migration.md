# Adopt Arrakit in an existing project

Choose just the packages you need. The commands below require Arrakit 0.3.0. For a local trial, install the matching [local archives](RELEASE.md) and resolve internal dependencies from the same build. The `arrakit` executable here belongs to `@arrakit/cli`. The unscoped `arrakit` package creates a new project.

## Adopt the new checks

The CLI adds a top-level `warnings` field to the init preview and JSON audit. It lists unknown source locations and newly forbidden imports separately from baseline debt. The text audit prints these findings on stderr. Existing regressions still fail. Run `pnpm exec arrakit audit --strict --json` to enforce the new rules in CI once the report is clean. This requires the updated CLI and architecture packages together.

Use `pnpm exec arrakit feature orders --data --source src` to generate a reference list with localStorage, an in-memory test adapter and Vitest contract tests in the chosen source. The host provides routing, React, Vitest with a browser-like environment and the verification runner. The generator does not edit your package manifest.

## Baseline one source tree

Run from the existing repository root with `@arrakit/cli` installed as a development dependency.

```sh
pnpm exec arrakit init --dry-run
```

Inspect the JSON report for source candidates, manifest versions, framework, TypeScript and ESLint configuration files, compatibility warnings, existing issues and a unified diff. The only proposed write is `.arrakit.json`. Detection uses local filenames and manifests as hints. It never evaluates ESLint, Vite or Next configuration. It cannot certify plugin compatibility or a working build.

The default priority is `apps/web/src`, then `src`, then a single `apps/<name>/src` or `packages/<name>/src`. For multiple applications, append the same selector, such as `--source apps/shop/src`, to both init commands. A profile covers one source tree and its dependency graph. Use separate package directories for independent profiles, accounting for imports outside those directories. In a repository with no supported source directory, skip init and use just the other packages.

```sh
pnpm exec arrakit init --apply
pnpm exec arrakit audit --json
```

Apply recalculates issues from the working tree. Compare the written file with the preview before tracking it. Reapplying preserves an existing profile and refuses to switch its source. Keep the profile under independent review. An author who can freely replace it can hide new issues. Avoid automatically accepting today's findings in CI.

| Field | Meaning | Response |
| --- | --- | --- |
| `existing` | Issues matching accepted fingerprints | Reduce in small changes |
| `new` | Current issues missing from the profile | Fix the reported code or request control review |
| `stale` | Baseline IDs no longer present | Check for a fix, path change or rule change, then remove obsolete IDs under review |

The detailed audit exits 1 for new **or** stale findings, 2 on command or configuration failure, and 0 otherwise. Plain `audit` retains the legacy array of new issues and only treats new issues as findings. Plain `init` prints the profile without applying it.

The audit checks boundaries and storage ownership without requiring every legacy folder to have a verification map. It resolves paths using the `tsconfig.json` alongside the selected `src`. A separate unreferenced app config may need manual integration. Fingerprints reflect diagnostics and occurrence counts. They cannot establish semantic identity.

## Add a feature or a single capability

```sh
pnpm exec arrakit feature tasks
```

The generator uses the selected source or accepts a final `--source src` without a profile. It creates a new `features/tasks` with metadata, a view and a minimal map. In a project with no source tree it creates the original `apps/web/src` layout. Connect the view to the host router yourself unless it already uses Arrakit discovery. Extend the scenario before shipping interactive behavior.

| Capability | Package | Integration |
| --- | --- | --- |
| Selected lint rules | `@arrakit/eslint-plugin` | Register the plugin in a narrow flat-config block and opt into individual rules. |
| Typed preset | `@arrakit/eslint-config` | Import the default function and spread `preset("src")` into a reviewed config. Check the ESLint and TypeScript peer ranges first. |
| Architecture | `@arrakit/architecture` | Call `audit(process.cwd(), { source: "src", features: false })` for current findings without a profile. |
| Feature scaffolding and baselines | `@arrakit/cli` | Use the commands above. Keep existing scripts, routing, package manager and lockfile conventions. |
| Browser evidence | `@arrakit/verify` | Supply `--dist` and `--map` for a prebuilt local SPA. See [verification](verification.md) for runtime requirements. |
| Optional agent guidance | `@arrakit/skills` | Preview a skill selection before applying. Controls work independently of installed skills. |

## Undo the profile change

Run `pnpm exec arrakit rollback` to print the generated profile and its SHA-256. Review it and append `--apply` followed by that exact digest to the same command. A changed digest, a symlink, extra fields, noncanonical formatting or a legacy profile without the generator marker prevents removal. This local check helps prevent unintended deletion. The digest cannot authenticate authorship. Restore customized profiles through version control. Generated feature files, dependencies and manual edits stay intact.

## Evidence and limits

[Adoption tests](../tooling/tests/adopt.test.js) exercise temporary Vite and Next workspace layouts, TypeScript aliases, an existing ESLint flat configuration, stale and new debt, rollback and unsafe paths. These are structural fixtures. They do not execute the Next runtime, validate framework versions or cover every monorepo convention. The browser verifier for static builds cannot establish server rendering or backend behavior.

## 0.4 data features

Use matching 0.4.x CLI and core packages. In an adopted app install a direct dependency with `pnpm add @arrakit/core@^0.4.0` first. Existing features are unchanged. Run `pnpm feature:create orders --data` for the optional service, hook, repository, mapper, composition root and FLOW.md. No service is required for ordinary pages. The new generated-client import restriction is advisory during adoption until strict mode is enabled.

## Generated clients and code size

Keep SDK output in platform/generated. Only platform/adapters and generated siblings import it. An adapter maps the external input into a typed contract. Feature code owns the decision to retry. For GET requests, readJson accepts an AbortSignal, a decoder and a limit of one to three attempts on HTTP 502, 503 or 504. Mutations never retry implicitly. Resource subscribers share an active read. Explicit replacement supersedes a stale request and the last unsubscribe aborts outstanding work.

The production lint preset limits handwritten functions to 100 and files to 350 nonblank, non-comment lines in app, features, shared and platform/adapters. Split large forms by field group. Test and generated files have separate concerns and are outside these budgets.
