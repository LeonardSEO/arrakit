import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const controls =
  /^(?:\.arrakit\.json|\.github\/|\.agents\/|packages\/|acceptance\/|tooling\/|starter\/|benchmarks\/|(?:apps\/web\/)?(?:tsconfig|vite\.config|package)\.|arrakit\.adapters|eslint\.config|\.dependency-cruiser|vitest\.config|knip\.|lefthook\.|pnpm-|stryker\.|apps\/web\/src\/(?:platform\/|app\/main\.)|examples\/planner\/(?:check|recovery|contracts|contract-probe|eslint\.config|tsconfig|vite\.config)\.|skills-lock\.|AGENTS\.md)/;
export function protectedPath(path) {
  return (
    controls.test(path) ||
    /^examples\/planner\/src\/features\/invoices\/tests\//.test(path) ||
    /(?:^|\/)(?:verification\.json|[^/]+\.(?:test|spec)\.[cm]?[jt]sx?|__screenshots__\/.*|baselines?\/.*)$/.test(
      path,
    )
  );
}

export function requireApproval({ head, author, reviewers, reviews }) {
  const decisions = new Map();
  for (const { user, state, commit_id } of reviews) {
    if (!user || user.type !== "User" || user.login === author || !reviewers.includes(user.login))
      continue;
    if (["APPROVED", "CHANGES_REQUESTED", "DISMISSED"].includes(state))
      decisions.set(user.login, state === "APPROVED" && commit_id === head);
  }
  if (![...decisions.values()].includes(true))
    throw Error(
      "A different listed reviewer must approve this exact revision. Re-run the review job after approval.",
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
    requireApproval({ head, author: pr.user.login, reviewers, reviews });
  }
}
