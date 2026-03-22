/**
 * G3 — Print snapshot fields for given PR/issue numbers to compare with github.com UI.
 *
 * Usage:
 *   npm run spotcheck:data -- pr <n> [n...]
 *   npm run spotcheck:data -- issue <n> [n...]
 *   npm run spotcheck:data -- <n> [n...]   (legacy: treated as PR numbers)
 */
import fs from "node:fs";
import path from "node:path";

import type { Snapshot } from "../src/snapshot/types.js";

const root = process.cwd();
const snapPath = path.join(root, "data", "snapshot.json");

type Mode = "pr" | "issue";

function parseArgs(argv: string[]): { mode: Mode; nums: number[] } | null {
  if (argv.length === 0) return null;
  const a0 = argv[0].toLowerCase();
  if (a0 === "pr" || a0 === "issue") {
    const nums = argv
      .slice(1)
      .map((x) => Number.parseInt(x, 10))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (nums.length === 0) return null;
    return { mode: a0 === "issue" ? "issue" : "pr", nums };
  }
  const nums = argv
    .map((x) => Number.parseInt(x, 10))
    .filter((n) => Number.isFinite(n) && n > 0);
  if (nums.length === 0) return null;
  return { mode: "pr", nums };
}

function printUsage(): void {
  console.error(`Usage:
  npm run spotcheck:data -- pr <number> [number ...]
  npm run spotcheck:data -- issue <number> [number ...]
  npm run spotcheck:data -- <prNumber> [prNumber ...]   # legacy PR-only

Examples:
  npm run spotcheck:data -- pr 51301 51200
  npm run spotcheck:data -- issue 28440`);
}

function main(): void {
  const parsed = parseArgs(process.argv.slice(2));
  if (!parsed) {
    printUsage();
    process.exitCode = 1;
    return;
  }
  const { mode, nums } = parsed;

  if (!fs.existsSync(snapPath)) {
    console.error(`Missing ${snapPath} — run npm run fetch:snapshot first.`);
    process.exitCode = 1;
    return;
  }

  const snapshot = JSON.parse(
    fs.readFileSync(snapPath, "utf8"),
  ) as Snapshot;
  const ownerRepo = snapshot.metadata.repoFullName ?? "PostHog/posthog";
  const issuesNote = snapshot.metadata.issuesQuerySemantics ?? "(see snapshot metadata)";

  if (mode === "pr") {
    for (const n of nums) {
      const pr = snapshot.pullRequests.find((p) => p.number === n);
      if (!pr) {
        console.error(`PR #${n}: not found in snapshot (window / search cap).`);
        console.error(`  Compare manually: https://github.com/${ownerRepo}/pull/${n}`);
        continue;
      }
      console.error(`PR #${n}`);
      console.error(`  URL: https://github.com/${ownerRepo}/pull/${n}`);
      console.error(`  author: ${pr.user?.login ?? "(null)"}`);
      console.error(`  merged_at: ${pr.merged_at ?? "(null)"}`);
      console.error(`  additions/deletions: ${pr.additions} / ${pr.deletions}`);
      console.error(`  enrichment: ${pr.enrichmentStatus}`);
      console.error(`  reviews count: ${pr.reviews.length}`);
      console.error(`  review comments count: ${pr.reviewComments.length}`);
      console.error(`  files count: ${pr.files.length}`);
      console.error("  ---");
    }
    return;
  }

  console.error(`Issues in snapshot: issuesQuerySemantics = ${issuesNote}`);
  for (const n of nums) {
    const issue = snapshot.issues.find((i) => i.number === n);
    if (!issue) {
      console.error(`Issue #${n}: not found in snapshot (window / updated_at filter).`);
      console.error(`  Compare manually: https://github.com/${ownerRepo}/issues/${n}`);
      continue;
    }
    const labelNames = issue.labels.map((l) => l.name).join(", ") || "(none)";
    console.error(`Issue #${n}`);
    console.error(`  URL: https://github.com/${ownerRepo}/issues/${n}`);
    console.error(`  state: ${issue.state}`);
    console.error(`  author: ${issue.user?.login ?? "(null)"}`);
    console.error(`  created_at: ${issue.created_at}`);
    console.error(`  updated_at: ${issue.updated_at}`);
    console.error(`  closed_at: ${issue.closed_at ?? "(null)"}`);
    console.error(`  closed_by: ${issue.closed_by?.login ?? "(null)"}`);
    console.error(`  labels: ${labelNames}`);
    console.error("  ---");
  }
}

main();
