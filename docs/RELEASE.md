# Release checks

## From a clean source checkout

Use the pinned Node and pnpm versions. Install Chromium and FFmpeg for the browser checks. Run these commands from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm browser:install
pnpm maintainer:check
pnpm build
pnpm verify:evidence
pnpm demo
pnpm test:distribution
node examples/planner/check.js
pnpm accept examples/planner/dist planner
```

The [control registry](rules/registry.md) binds 40 requirements to code, tests, decisions and resolved settings. Changes to tests, protected paths, exceptions and policies require [independent review](decisions/0003-trust.md). Check the [dependency inventory](licenses/dependencies.json), [third-party notices](../THIRD_PARTY_NOTICES.md), skill licenses and pinned revisions. Run Gitleaks and inspect both the npm file lists and nested starter payloads.

## Starter distribution

[The allowlist](../tooling/distribution.json) selects shared files and explicit application overrides under `starter/`. It also includes the pinned, licensed skills, except the optional collections named in tooling/distribution.js. A generated app uses stable registry packages. For a coordinated release, update the Arrakit pins in both starter manifests and lockfile entries. Keep the dependency graph in sync with the scoped packages. Use the official Node.js binary pinned in `.node-version` for packaging. Distribution builds can link a different zlib and change archive checksums. Run `pnpm pack:local` followed by `node tooling/starter-lock.js` to record the seven dependency archive hashes in `starter/pnpm-lock.yaml`. Run `ARRAKIT_RELEASE_ARCHIVES=true pnpm smoke` to rebuild both generators and check the pins and hashes. Repeat after any change to archive contents, including the root README.

The release test serves those exact archives over loopback during `pnpm fetch` for the Arrakit scope. It keeps the registry lockfile intact and closes the temporary server before the frozen offline install. During development, if the archives have changed since publication, regular smoke tests fetch the pinned release from npm and separately test the candidate. A release rehearsal rejects a mismatch.

The distribution test fetches the locked packages before an offline installation. For the local candidate it first resolves the archive overrides into a temporary lockfile with an isolated pnpm metadata cache. The published starter lockfile stays unchanged. The test verifies both archives, an empty app, generation, adoption and intentional failures. CI repeats this process on a clean runner. The project-specific review list starts empty. Configure it on the trusted base before opening protected pull requests.

Follow the [publishing procedure](../.github/npm-publishing.md) for a separately authorized release. Verify registry integrity, provenance and a fresh install after publication. Use the [benchmark protocol](../benchmarks/README.md) to report performance with its original inputs and limitations.
