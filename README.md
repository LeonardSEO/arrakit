<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardSEO/arrakit/main/docs/media/arrakit.jpg" width="100%" alt="Arrakit. Give coding agents boundaries. Get browser evidence back.">
</p>

<p align="center">
  <a href="https://github.com/LeonardSEO/arrakit/actions/workflows/quality.yml"><img src="https://github.com/LeonardSEO/arrakit/actions/workflows/quality.yml/badge.svg?branch=main" alt="Quality workflow on main"></a>
  <a href="https://github.com/LeonardSEO/arrakit/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-12665e" alt="MIT license"></a>
  <a href="https://www.npmjs.com/package/create-arrakit"><img src="https://img.shields.io/npm/v/create-arrakit?label=npm" alt="create-arrakit on npm"></a>
</p>

<p align="center">
  <a href="#quickstart">Quickstart</a> ·
  <a href="#watch-a-feature-pass">Demo</a> ·
  <a href="#commands">Commands</a> ·
  <a href="https://github.com/LeonardSEO/arrakit/blob/main/docs/architecture/README.md">Architecture</a> ·
  <a href="https://github.com/LeonardSEO/arrakit/discussions">Discussions</a>
</p>

# Arrakit

**A React starter that checks what your coding agent changed and shows what worked in the browser.**

Give two agents separate features. Each can add a route, UI and browser scenario without editing a shared route list. If one imports the other's private code, the architecture check fails. If the screen loses a saved invoice after reload, the browser check can catch it.

## Quickstart

Use Node.js 22.24.0 and pnpm 10.34.6. Pick a new directory name. The generator installs the locked dependencies.

```sh
npx create-arrakit@latest my-app && cd my-app && pnpm dev
```

Use a shell with `&&` (including PowerShell 7). If the directory exists, pick an unused name and run the entire chain again. This avoids starting a different app after a failed scaffold. Open the URL Vite prints. The home page is deliberately empty. You choose the first feature.

### Try the lean starter from main

The npm release above still uses the 0.2.0 workspace layout. For the new application-only layout, clone this repository and run the generator from its root.

```sh
node packages/create-arrakit/index.js ../my-app
```

This creates one private application with its own lockfile and the published Arrakit packages. It includes the quality checks, agent skills and a short project guide. The planner, package sources, release tooling and benchmark data stay in this repository.

### Preview the new architecture and data generator

The source checkout includes stricter module placement and an optional data feature. The regular starter still pins the published 0.2.0 packages. To test the candidate locally, run these commands from a checkout with dependencies installed.

```sh
pnpm starter:local ../preview-app
cd ../preview-app
pnpm feature:create orders --data
pnpm check
pnpm verify:feature orders
```

This preview uses relative links to the local package archives. Keep the checkout and archives in place. Use a fresh preview after repacking. For an ordinary page, omit `--data`. See [storage and import rules](docs/architecture/README.md#allowed-imports).

## Try the independent check

In a checkout of the [v0.2.0 source](https://github.com/LeonardSEO/arrakit/tree/v0.2.0), run the browser-only [invoice planner](https://github.com/LeonardSEO/arrakit/tree/main/examples/planner) against a [reviewed acceptance contract](https://github.com/LeonardSEO/arrakit/blob/main/docs/decisions/0003-trust.md). Install workspace dependencies and Chromium first.

```sh
node examples/planner/check.js --evidence
pnpm accept examples/planner/dist planner
```

The evaluator opens two tabs, attempts a stale edit and reads IndexedDB directly. A page that reports success without writing an invoice fails. The starter stays empty. The planner lives in the source repository and is excluded from generated projects.

## Watch a feature pass

<table>
<tr>
<td width="42%" align="center">
<img src="https://raw.githubusercontent.com/LeonardSEO/arrakit/main/docs/media/invoices.gif" width="318" alt="Chromium saves an invoice, edits and deletes it, then recovers from an error and reloads the saved record.">
</td>
<td valign="top">

### Did the invoice survive a reload?

This recording comes from <code>pnpm verify:evidence --feature invoices</code> in a temporary project with the [invoice fixture](https://github.com/LeonardSEO/arrakit/tree/main/tooling/fixtures/invoices). It uses synthetic data and local browser storage.

The [verification map](https://github.com/LeonardSEO/arrakit/blob/main/tooling/fixtures/invoices/verification.json) describes the clicks, expected messages and stored value. Playwright runs the scenario at **390 and 1280 pixels**.

Run the examples from a source checkout. They stay outside your application. Install FFmpeg on your PATH for MP4 output.

```sh
pnpm browser:install
pnpm demo
```

Look in `artifacts/verification/` for the screenshots, video, trace, assertions and build digest for each run.

</td>
</tr>
</table>

## Why Arrakit?

**Features have owners.** A feature exposes its public API through `index.ts`. Importing a private module through a re-export still fails the graph check. Only the feature's storage owner can write its local key.

**The rules run even when an agent skips the instructions.** Strict TypeScript, typed ESLint and architecture checks run through `pnpm check`. A direct React effect in product code triggers [a diagnostic with alternatives](https://github.com/LeonardSEO/arrakit/blob/main/docs/rules/no-direct-use-effect.md). An adapter exception needs a specific file, API, owner, review and reason.

**A clickable screen needs a behavioral check.** The generated page starts with a heading assertion. When you add a supported interactive control, add a user action and a specific result to the map. A heading alone will no longer pass.

### How it compares

| When you need to… | Plain React + Vite | Arrakit |
| --- | --- | --- |
| Add a screen | Choose a router and registration convention | Generate a feature folder and discover it automatically |
| Keep a feature private | Define and configure import rules | Check public entry points, cycles and storage ownership |
| Review an agent's work | Set up browser checks and reporting | Run the feature map and inspect a trace or recording |
| Start small | Use the default starter files | Start with an empty app and the full set of checks |

The extra checks take time. In the [local comparison](https://github.com/LeonardSEO/arrakit/blob/main/benchmarks/README.md), Arrakit caught all ten seeded violations and the reference configuration caught two. Eight cases targeted Arrakit policies. This measures rule coverage on a selected sample. Agent productivity remains unmeasured.

## Build your first feature

```sh
pnpm feature:create orders
pnpm check
pnpm verify:feature orders
```

The generator writes three files under `apps/web/src/features/orders/`. Open `/orders` in the running app.

| File | Responsibility |
| --- | --- |
| `entrypoint.ts` | Navigation title. The folder name supplies the route. |
| `view.tsx` | Lazy-loaded React screen. |
| `verification.json` | Actions, expected results and test data. |

Add domain logic, an API client or a storage owner when the feature needs one. See the [dashboard race condition](https://github.com/LeonardSEO/arrakit/tree/main/tooling/fixtures/dashboard) for a test that deliberately delivers the oldest response last.

## Application commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | Start Vite |
| `pnpm feature:create <slug>` | Generate an isolated feature |
| `pnpm fast` | Check types and architecture concurrently |
| `pnpm accept <dist> <suite>` | Check a static build with a separately reviewed browser probe |
| `pnpm check` | Check policy integrity, types, lint, dependency graphs, tests and dead code |
| `pnpm build` | Build for production and report React Compiler coverage |
| `pnpm browser:install` | Install the matching Chromium version |
| `pnpm verify` | Run the production app and every discovered map in Chromium |
| `pnpm verify:feature <slug>` | Run one feature at both widths |
| `pnpm verify:evidence` | Add screenshots, trace and video to the reports |
| `pnpm controls:update` | Refresh the effective configuration for independent review |

<details>
<summary>Maintainer commands in the source checkout</summary>

| Command | Scope |
| --- | --- |
| `pnpm agents:link` | Link project skills for Claude Code and OpenCode |
| `pnpm hooks` | Opt into Lefthook after reviewing the Git hooks path |
| `pnpm format` | Format authored code with Oxfmt |
| `pnpm mutate` | Run Stryker on core and the invoice fixture |
| `pnpm pack:local` | Prepare local tarballs and inspect their contents |
| `pnpm benchmark` | Exercise concurrent generators and prepare the agent study schedule |
| `pnpm benchmark:compare` | Compare static controls on identical source batches |
| `pnpm benchmark:report results.json` | Validate paired agent measurements |
| `pnpm maintainer:check` | Check application quality, policy links, skill coverage and benchmark records |
| `pnpm test:packages` | Run package and tooling tests |
| `pnpm demo` | Exercise invoices, settings and dashboard in an isolated copy |
| `pnpm test:distribution` or `pnpm smoke` | Pack both starters and check a clean consumer, including intentional violations |

</details>

See [rules and fixes](https://github.com/LeonardSEO/arrakit/blob/main/docs/rules/registry.md), [browser evidence](https://github.com/LeonardSEO/arrakit/blob/main/docs/verification.md), [agent compatibility](https://github.com/LeonardSEO/arrakit/blob/main/docs/agents.md) and [evaluation methods](https://github.com/LeonardSEO/arrakit/blob/main/benchmarks/README.md).

## FAQ

### Can I use this in an existing project?

Yes. Set `arrakit_root` to the absolute path of this checkout. From your project, preview the proposed audit baseline first.

```sh
node "$arrakit_root/packages/cli/index.js" init --dry-run
node "$arrakit_root/packages/cli/index.js" init --apply
node "$arrakit_root/packages/cli/index.js" audit --json
```

Review `.arrakit.json` before tracking it. See [migration and rollback](https://github.com/LeonardSEO/arrakit/blob/main/docs/migration.md) for additional layouts. It keeps existing ESLint and package configuration intact. Review resolved fingerprints before removing them from the baseline.

### What is the difference between arrakit and create-arrakit?

`npx arrakit@latest my-app` and `npx create-arrakit@latest my-app` use the same generator. The separate [@arrakit/cli](https://www.npmjs.com/package/@arrakit/cli) package manages features and audits existing projects.

### Can I generate a project from a Git checkout?

Run `node packages/create-arrakit/index.js ../my-app` in this checkout. Use a new directory. Pass `--no-install` to defer installation. The generator copies the distribution list and locked skills, so it leaves your own features behind.

### Do I need a particular AI agent?

No. The checks run locally without model credentials. [AGENTS.md](https://github.com/LeonardSEO/arrakit/blob/main/AGENTS.md) is the shared entry point. Codex reads `.agents/skills`. Claude Code and OpenCode can use the optional links. Cursor has a project rule. In T3 Code, check discovery with the selected provider.

### Can I install just the skills?

Run `node "$arrakit_root/packages/skills/index.js"` in the target project to preview the files. Add `--apply` to install. Conflicts stop installation. To roll back, remove only newly created files after checking for local edits. The [notices](https://github.com/LeonardSEO/arrakit/blob/main/THIRD_PARTY_NOTICES.md) list the sources and exclusions.

### What does a passing check prove?

It covers the configured rules and the behavior you described. Chromium runs automated accessibility checks, but keyboard usability and assistive technology still need human review. The examples use local or mocked data. Verify your real backend separately.

## Contributing

Start with a reproducible failure. For a new rule, include a case it must reject and one it must allow. Read the [contribution guide](https://github.com/LeonardSEO/arrakit/blob/main/CONTRIBUTING.md) and [release checklist](https://github.com/LeonardSEO/arrakit/blob/main/docs/RELEASE.md).

## Acknowledgements

Lauren Tan’s work on agent-friendly architecture and verification informed Arrakit’s design. We thank the maintainers of the tools and skills credited in our [third-party notices](https://github.com/LeonardSEO/arrakit/blob/main/THIRD_PARTY_NOTICES.md).

## License

[MIT](https://github.com/LeonardSEO/arrakit/blob/main/LICENSE) for Arrakit's original code. Bundled skills and media retain [their own licenses and credits](https://github.com/LeonardSEO/arrakit/blob/main/THIRD_PARTY_NOTICES.md).
