# Publishing Arrakit

The [Publish to npm](https://github.com/LeonardSEO/arrakit/actions/workflows/publish.yml) workflow belongs to LeonardSEO/arrakit. It is excluded from generated apps.

## Release a stable version

1. Set the same new stable version in the root manifest and each public package manifest. Keep the ESLint plugin metadata in sync. Refresh the starter pins and integrity hashes using the [release checks](../docs/RELEASE.md#starter-distribution), review the distribution and licenses, then merge to main.
2. Run **Publish to npm → Run workflow** on main for a rehearsal. It runs the quality workflow, checks the ten archives and runs npm offline in dry-run mode. It cannot publish or exercise OIDC.
3. Publish a GitHub Release from that commit with the corresponding tag, for example `v0.4.0` for `0.4.0`. Use the GitHub UI or `gh release create` as a maintainer. A tag push alone, drafts and prereleases do not publish packages.
4. Check the workflow result and the provenance links on npm. Do not start a second release until the first one finishes.

The release job runs on a separate GitHub-hosted runner. It publishes only the ten archives from the successful smoke test, in dependency order, with public access, the latest tag and provenance. The registry check waits for each version, integrity value and provenance entry.

## Credentials and recovery

Each package needs an [npm trusted publisher](https://docs.npmjs.com/trusted-publishers/) for GitHub Actions, repository `LeonardSEO/arrakit`, file `publish.yml`, environment `npm`, permission `npm publish`. Keep the GitHub environment restricted to version tags. Only the publish job has `id-token: write`. No npm secret is required.

Publishing ten packages is not atomic. After a temporary failure, wait for npm to process pending versions and re-run the failed job with the same artifacts. An existing version is skipped only when the archive integrity matches, provenance is present and the version is latest. Investigate mismatches before preparing a new version. Never replace an existing release tag.
