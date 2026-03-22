/**
 * Read data/rollup.json and write data/leaderboard.json (ranked top 5 + 6–10).
 * Usage: npm run build:leaderboard
 */
import { config as loadDotenv } from "dotenv";

loadDotenv();

import fs from "node:fs/promises";
import { loadGitHubConfig, ConfigError } from "../src/config/index.js";
import { ROLLUP_JSON_PATH } from "../src/constants/artifacts.js";
import { buildLeaderboardPayload } from "../src/leaderboard/build.js";
import { validateLeaderboardPayload } from "../src/leaderboard/validate-leaderboard.js";
import { writeLeaderboardJson } from "../src/leaderboard/write-leaderboard.js";
import type { ContributorRollup } from "../src/normalize/types.js";

async function main(): Promise<void> {
  try {
    const cfg = loadGitHubConfig();
    const raw = await fs.readFile(ROLLUP_JSON_PATH, "utf8");
    const rollup = JSON.parse(raw) as ContributorRollup;

    const payload = buildLeaderboardPayload(rollup, cfg);
    const v = validateLeaderboardPayload(payload);
    if (!v.ok) {
      for (const e of v.errors) console.error(`Error: ${e}`);
      process.exitCode = 1;
      return;
    }

    await writeLeaderboardJson(payload);
    console.error(
      `OK: leaderboard → data/leaderboard.json (top ${payload.topContributors.length}, +${payload.ranksSixToTen.length} runners-up, ${payload.totalContributorsRanked} ranked total).`,
    );
  } catch (e) {
    if (e instanceof ConfigError) {
      console.error(e.message);
      process.exitCode = 1;
      return;
    }
    if ((e as NodeJS.ErrnoException).code === "ENOENT") {
      console.error(
        `Missing ${ROLLUP_JSON_PATH}. Run npm run build:rollup first.`,
      );
      process.exitCode = 1;
      return;
    }
    console.error(e);
    process.exitCode = 1;
  }
}

main();
