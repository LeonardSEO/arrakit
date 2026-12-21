# Verification evidence and boundaries

The [verifier](../verification.md) checks a developer-authored map. Its output identifies this authority as `local-map`. The independent planner acceptance contract lives outside the feature map. Passing a developer scenario alone leaves independent acceptance unresolved.

## Observations

| Probe | Observed outcome | Scope |
| --- | --- | --- |
| `node tooling/demo.js --no-evidence` | All eight cases passed, including out-of-order dashboard results, quota failure and invoice reload | Arrakit app, Chromium, two widths |
| `ARRAKIT_BROWSER_TESTS=1 node --test tooling/tests/engine.test.js` | Six tests passed, including expected rejections | Three fast checks and three Chromium probes, each browser probe at two widths |
| Standalone CLI with a temporary static Orders page and `--evidence`, repeated with `--previous` | Both widths passed and the previous summary matched SHA-256 `00213372b4ed3982c4841d15f7cf21b5e49a6022b716d56c4b36e4785c79aee2` | Static HTML with a single heading and no Arrakit shell |

The browser tests use temporary directories. The recovery probe intercepts a 409 POST, retries successfully, checks a stored name in a second tab, and observes an empty field in a separate context. A second scenario aborts the POST. Another fixture emits an unexpected console error and requests the literal stored value "completed" for a missing key. That diagnostic must remain unexpected and the storage assertion must observe null and fail.

The visual probe first rejects missing approvals and checks for recordings on failed cases. A temporary synthetic fixture allows identical images. A change to text size then fails the comparison on both widths. These fixtures never approve product screenshots. The runner continues to the other width after a case fails, so negative tests print expected FAIL lines.

## Limitations

Automated axe checks and horizontal overflow checks cover initial and final states. Tab switching does not model simultaneous device writes. Storage operations in the map language target the feature's localStorage key. IndexedDB integrity requires a separate application probe. No real network service, server-side authorization or authenticated user identity was tested. Screenshots compare the final active tab and visible viewport. External font availability, machine image and test clock remain responsibilities of the fixture owner. The visual review reference and local report cannot independently prove approval or tamper resistance.

## Held-out evaluation

A separate author fixed [revision 1](../../acceptance/planner/contract.json) before the planner was implemented. An independent reviewer requested stronger checks on editor closure and persistence before reload, then approved the [probe and hashes](../../acceptance/planner/review.json). The [negative fixture](../../acceptance/planner/probe.test.js) deliberately reports success without a write. Chromium saw the success text, but a separate scriptless observer found zero matching invoices, so the evaluator rejected it.

The final candidate digest was `808f2e68d26276ee12a87295a1fbbdced51e52ab5f12678eadb04759e213fa30`. Both 1280 and 390 runs observed exactly one INV-4821 at 3702 cents, a conflict retaining the losing tab's draft while the database held 7560 cents, and a one-time transaction abort followed by successful keyboard retry at 2145 cents. Versions advanced from 1 to 2 to 3. See [observed outcomes](../../research/evaluations/planner.json). The evaluator and local verifier agreed on the candidate hash. The local run used distinct authors and one shared workspace. The separate CI jobs have not run here.
