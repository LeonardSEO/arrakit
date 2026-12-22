# Verify one behavior at a time

Run `pnpm verify` for the starter shell and every discovered feature. Use `pnpm verify:feature orders` after adding an orders feature. `pnpm verify:evidence` also records media. Install the matching Playwright Chromium build with `pnpm browser:install` and provide FFmpeg on PATH for MP4 files. Recordings stay in WebM without it. Use synthetic data throughout. Traces may contain form inputs, DOM snapshots and responses.

## Use the verifier in an existing SPA

With this checkout's `@arrakit/verify` binary and its Vite peer installed, run `arrakit-verify --dist dist --map verification.json --evidence` in the SPA. Supply a self-contained static output directory containing index.html without symlinks. The verifier serves it on loopback, visits the declared path, and checks its level-one heading against the title. This mode skips Arrakit-specific home navigation, discovery and chunk checks. External HTTP dependencies must be replaced with local assets or controlled responses. Use trusted test builds in an isolated environment.

## A map with a recovery scenario

Keep the original `steps` as the default scenario. Each additional scenario has a unique lowercase slug, its own steps and its own responses. A new browser context starts each scenario at each width. Put preconditions before actions and observable postconditions after them. This example assumes a user-triggered POST to /api/orders.

```json
{
  "id": "orders",
  "path": "/orders",
  "title": "Orders",
  "data": ["Synthetic order"],
  "exceptions": [],
  "responses": [{"path": "/api/orders", "method": "POST", "body": {"saved": true}}],
  "steps": [
    ["expect", "Ready"],
    ["click", "Save"],
    ["respond", 1],
    ["expect", "Saved"]
  ],
  "scenarios": [{
    "id": "offline",
    "responses": [
      {"path": "/api/orders", "method": "POST", "abort": true, "body": null},
      {"path": "/api/orders", "method": "POST", "body": {"saved": true}}
    ],
    "steps": [
      ["click", "Save"],
      ["respond", 1],
      ["expect", "Could not save"],
      ["click", "Retry"],
      ["respond", 2],
      ["expect", "Saved"],
      ["hidden", "Could not save"]
    ]
  }]
}
```

- See [the base operations](architecture/README.md#verification-maps) for storage, click, press, fill, checked, reload and count. Label and text matching is exact.
- Use `["enabled","Save",false]` for a named button. Use `["valid","Name",false]`, `["value","Name",""]` or `["focused","Name"]` for labelled fields. These checks, `count` and `stored` retry for up to five seconds.
- Use `["url","/orders"]` to await navigation. `hidden` waits for text to disappear or be invisible. The last click, fill or press must change at least one check that follows it, up to the next tab or profile switch. A map whose later checks all pass beforehand fails.
- `["tab","peer"]` opens or revisits a tab sharing browser storage. `["profile","guest"]` opens or revisits the main tab of an isolated browser context. New pages start on the feature route. Return with `["tab","main"]` or `["profile","main"]`. This demonstrates client isolation only.
- Requests match the declared order across tabs and profiles. Release them in any order using one-based response numbers, exactly once each. Methods include GET by default, POST, PUT, PATCH and DELETE. A path may include a query string, such as `/api/orders?page=2`. Supply a JSON body and optionally a status in the 2xx, 4xx or 5xx range. For transport failure supply `abort: true` without status. Expected HTTP failures and transport errors are recorded against the intercepted request. Other failures and unrelated console errors fail verification.

## Read the evidence

Open the run-specific HTML path printed by the command under `artifacts/verification`. The adjacent JSON lists the planned and executed cases. Each accessible case links to observations, media when enabled, and a verdict. Setup failures may produce only the top-level report. Browser failures attempt a failure screenshot, trace and video when recording. A stale report never replaces a fresh run.

The build digest covers sorted relative paths and file content hashes. Separate digests identify maps, verifier scripts and visual fixtures. Each case records `acceptanceDigest` for the expanded **local map**, whose authority is developer feedback. Independent acceptance requires separately reviewed probes. To compare with an earlier passing run, add `--previous path/to/run.json` using the same scope. The verifier checks identity, case coverage and recorded verdicts before rerunning. This detects drift and cannot authenticate a report supplied by another party.

Review `unmatchedControlHints` for visible controls inside main whose labels lacked matching actions at initial or final inspection. A match can miss defects. Unknown text, controls visible only during transitions and indirect keyboard activation limit this heuristic. Assert meaningful state changes and durable outcomes explicitly.

## Approve a visual baseline

1. Select the same OS, Chromium version and font image for capture and comparison. Bundle deterministic fonts with the app and freeze volatile data. The runner waits for fonts, disables screenshot animations, hides the caret, uses UTC, en-US, reduced motion and a light scheme. Desktop and mobile are Chromium viewports at 1280×800 and 390×844 CSS pixels.
2. Run the desired scope with `--visual path/to/baselines`. Keep that directory separate from the build and reports. Missing approvals fail the gate and produce candidate.json and after.png for each completed case.
3. Inspect the render and all behavioral checks with an independent reviewer. Only after approval, copy after.png to `<name>.png` and candidate.json to `<name>.json` in the baseline folder, using the candidate's name field. Set review to the review reference. Keep maxDiffRatio at zero unless a reviewed exception justifies a fraction below one. Include both files in the reviewed change. The runner never updates or approves baselines. Protect these files with repository review policy since a reference alone cannot establish reviewer identity.
4. Repeat the command. The report includes the approved image, current image, a changed-pixel overlay, and exact counts. Full RGBA differences above the allowed fraction fail. A different contract, browser, platform or approved image digest requires fresh review. Follow the same procedure to replace an existing baseline.
