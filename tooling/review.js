import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const controls =
  /^(?:\.arrakit\.json|\.github\/|\.agents\/|packages\/|acceptance\/|tooling\/|starter\/|benchmarks\/|(?:apps\/web\/)?(?:tsconfig|vite\.config|package)\.|arrakit\.adapters|eslint\.config|\.dependency-cruiser|vitest\.config|knip\.|lefthook\.|pnpm-|stryker\.|apps\/web\/src\/(?:platform\/|app\/main\.)|examples\/ledger\/|examples\/planner\/(?:check|recovery|contracts|contract-probe|eslint\.config|tsconfig|vite\.config)\.|skills-lock\.|AGENTS\.md)/;
export function protectedPath(path) {
  return (
    controls.test(path) ||
    /^examples\/planner\/src\/features\/invoices\/tests\//.test(path) ||
    /(?:^|\/)(?:verification\.json|[^/]+\.(?:test|spec)\.[cm]?[jt]sx?|__screenshots__\/.*|baselines?\/.*)$/.test(
      path,
    )
  );
}

export function requireApproval({ head, author, reviewers, reviews, isAdmin = () => false }) {
  const solo = reviewers?.mode === "solo";
  if (!head || !author || !(solo || Array.isArray(reviewers)))
    throw Error("Missing trusted revision, author or reviewer list");
  if (solo && isAdmin(author)) return "solo";
  const trusted = new Set((solo ? [] : reviewers).map((login) => login.toLowerCase()));
  const decisions = new Map();
  for (const { user, state, commit_id } of reviews) {
    if (
      !user ||
      user.type !== "User" ||
      !user.login ||
      user.login.toLowerCase() === author.toLowerCase() ||
      !(trusted.size ? trusted.has(user.login.toLowerCase()) : isAdmin(user.login))
    )
      continue;
    if (["APPROVED", "CHANGES_REQUESTED", "DISMISSED"].includes(state))
      decisions.set(user.login.toLowerCase(), state === "APPROVED" && commit_id === head);
  }
  if (![...decisions.values()].includes(true))
    throw Error(
      'A different trusted reviewer must approve this exact revision. Re-run the review job after approval. A sole maintainer can set {"mode":"solo"} in .github/control-reviewers.json on the base branch.',
    );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { pull_request: pr } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
  const head = pr.head.sha,
    base = pr.base.sha;
  if (![head, base].every((s) => /^[0-9a-f]{40}$/.test(s))) throw Error("Invalid revision");
  const paths = execFileSync(
    "git",
    ["diff", "--no-renames", "--name-only", "-z", base + "..." + head],
    { encoding: "utf8" },
  )
    .split("\0")
    .filter(protectedPath);
  if (paths.length) {
    console.log("Review required", JSON.stringify(paths));
    const reviewers = JSON.parse(readFileSync(".github/control-reviewers.json", "utf8"));
    const reviews = JSON.parse(
      execFileSync(
        "gh",
        [
          "api",
          "--paginate",
          "--slurp",
          "repos/" + process.env.GITHUB_REPOSITORY + "/pulls/" + pr.number + "/reviews",
        ],
        { encoding: "utf8" },
      ),
    ).flat();
    const admins = new Map();
    function isAdmin(login) {
      if (!admins.has(login)) {
        const path =
          "repos/" +
          process.env.GITHUB_REPOSITORY +
          "/collaborators/" +
          encodeURIComponent(login) +
          "/permission";
        try {
          const permission = execFileSync("gh", ["api", path, "--jq", ".permission"], {
            encoding: "utf8",
          }).trim();
          admins.set(login, permission === "admin");
        } catch {
          admins.set(login, false);
        }
      }
      return admins.get(login);
    }
    if (requireApproval({ head, author: pr.user.login, reviewers, reviews, isAdmin }) === "solo")
      console.log("Solo mode. An administrator changed these paths without independent review.");
  }
}
