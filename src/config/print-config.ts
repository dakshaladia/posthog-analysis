/**
 * CLI: load .env when present, print resolved config with token redacted.
 * Usage: npm run config:print
 */
import { config as loadDotenv } from "dotenv";

loadDotenv();

import {
  LEADERBOARD_JSON_PATH,
  LEADERBOARD_SCHEMA_VERSION,
  SNAPSHOT_JSON_PATH,
  SNAPSHOT_SCHEMA_VERSION,
} from "../constants/artifacts.js";
import { ConfigError, loadGitHubConfig } from "./load-config.js";

function main(): void {
  try {
    const c = loadGitHubConfig();
    const safe = {
      githubToken: "***redacted***",
      owner: c.owner,
      repo: c.repo,
      repoFullName: c.repoFullName,
      windowDays: c.windowDays,
      timezonePolicy: c.timezonePolicy,
      apiBaseUrl: c.apiBaseUrl,
      enrichmentMaxPrs: c.enrichmentMaxPrs,
      graphqlPauseMs: c.graphqlPauseMs,
      graphqlCooldownThresholdRemaining: c.graphqlCooldownThresholdRemaining,
      graphqlCooldownMs: c.graphqlCooldownMs,
      botLogins: c.botLogins,
      artifacts: {
        snapshotSchemaVersion: SNAPSHOT_SCHEMA_VERSION,
        leaderboardSchemaVersion: LEADERBOARD_SCHEMA_VERSION,
        snapshotPath: SNAPSHOT_JSON_PATH,
        leaderboardPath: LEADERBOARD_JSON_PATH,
      },
    };
    console.log(JSON.stringify(safe, null, 2));
  } catch (e) {
    if (e instanceof ConfigError) {
      console.error(e.message);
      process.exitCode = 1;
      return;
    }
    throw e;
  }
}

main();
