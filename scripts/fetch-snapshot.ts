/**
 * Fetch GitHub data into data/snapshot.json
 * Usage: npm run fetch:snapshot
 */
import { config as loadDotenv } from "dotenv";

loadDotenv();

import { loadGitHubConfig, ConfigError } from "../src/config/index.js";
import { SNAPSHOT_JSON_PATH } from "../src/constants/artifacts.js";
import { assembleSnapshot } from "../src/fetch/assemble-snapshot.js";
import { writeSnapshot } from "../src/snapshot/write-snapshot.js";
import { validateSnapshot } from "../src/snapshot/validate-snapshot.js";

async function main(): Promise<void> {
  try {
    const cfg = loadGitHubConfig();
    console.error(`Fetching snapshot for ${cfg.repoFullName} → ${SNAPSHOT_JSON_PATH} …`);
    const snapshot = await assembleSnapshot(cfg);
    const validation = validateSnapshot(snapshot);

    for (const w of validation.warnings) {
      console.warn(`Warning: ${w}`);
    }
    if (!validation.ok) {
      for (const e of validation.errors) {
        console.error(`Error: ${e}`);
      }
      process.exitCode = 1;
      return;
    }

    await writeSnapshot(snapshot);
    console.error(
      `OK: ${validation.summary.mergedInWindowCount} merged PRs, ${validation.summary.issueCount} issues, ${validation.summary.enrichmentFullCount} fully enriched.`,
    );
  } catch (e) {
    if (e instanceof ConfigError) {
      console.error(e.message);
      process.exitCode = 1;
      return;
    }
    console.error(e);
    process.exitCode = 1;
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
