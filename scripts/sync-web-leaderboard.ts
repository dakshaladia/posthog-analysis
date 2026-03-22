/**
 * Ensure web/public/leaderboard.json exists for Vite:
 * 1) copy data/leaderboard.json if present
 * 2) else keep existing web/public/leaderboard.json
 * 3) else write a small demo payload (CI / first clone) from golden fixture rollup
 */
import fs from "node:fs";
import path from "node:path";

import type { GitHubConfig } from "../src/config/types.js";
import { buildLeaderboardPayload } from "../src/leaderboard/build.js";
import type { ContributorRollup } from "../src/normalize/types.js";
import { goldenHighShipping } from "../src/scoring/fixtures/golden-fixtures.js";

const root = process.cwd();
const dataLeaderboard = path.join(root, "data", "leaderboard.json");
const destDir = path.join(root, "web", "public");
const dest = path.join(destDir, "leaderboard.json");

function stubConfig(): GitHubConfig {
  return {
    githubToken: "unused-for-demo-leaderboard",
    owner: "PostHog",
    repo: "posthog",
    repoFullName: "PostHog/posthog",
    windowDays: 90,
    timezonePolicy: "UTC",
    apiBaseUrl: "https://api.github.com",
    enrichmentMaxPrs: null,
    graphqlPauseMs: 0,
    graphqlCooldownThresholdRemaining: 0,
    graphqlCooldownMs: 0,
    botLogins: ["dependabot[bot]"],
  };
}

function writeDemoLeaderboard(): void {
  const cfg = stubConfig();
  const rollup: ContributorRollup = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    repoFullName: "PostHog/posthog",
    snapshotFetchedAt: new Date().toISOString(),
    since: "2024-12-21T00:00:00.000Z",
    until: "2025-03-21T00:00:00.000Z",
    botsExcluded: [...cfg.botLogins],
    issueCloserPolicy:
      "Demo file only — replace with npm run build:leaderboard after real data.",
    contributors: {
      [goldenHighShipping.login]: goldenHighShipping,
    },
  };
  const payload = buildLeaderboardPayload(rollup, cfg);
  payload.cohortNote = `${payload.cohortNote} (This file is a CI/demo stub until you run the full pipeline.)`;
  fs.writeFileSync(dest, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  console.error(
    `[sync-web-leaderboard] Wrote demo leaderboard → ${dest} (replace with real data for production).`,
  );
}

fs.mkdirSync(destDir, { recursive: true });

if (fs.existsSync(dataLeaderboard)) {
  fs.copyFileSync(dataLeaderboard, dest);
  console.error(`[sync-web-leaderboard] Copied data/leaderboard.json → ${dest}`);
} else if (fs.existsSync(dest)) {
  console.error(
    `[sync-web-leaderboard] Keeping existing ${dest} (no data/leaderboard.json).`,
  );
} else {
  console.warn(
    "[sync-web-leaderboard] No data/leaderboard.json — writing demo stub for build.",
  );
  writeDemoLeaderboard();
}
