# arrakit/no-product-comments

Replace product comments with enforceable intent. Encode the invariant in a type or test. Put background in an ADR.

| Avoid | Prefer |
|---|---|
| `// Do not save twice` | `if (alreadySaved) return` |

Exception for Single SPDX-License-Identifier notice. No automatic fix. Moving effects, IO or explanatory text requires a semantic decision.
