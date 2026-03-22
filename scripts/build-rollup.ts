/**
 * Read data/snapshot.json and write data/rollup.json (contributor rollups for scoring).
 * Usage: npm run build:rollup
 */
import { config as loadDotenv } from "dotenv";

loadDotenv();

import fs from "node:fs/promises";
import { loadGitHubConfig, ConfigError } from "../src/config/index.js";
import { SNAPSHOT_JSON_PATH } from "../src/constants/artifacts.js";
import { buildContributorRollup } from "../src/normalize/rollup.js";
import { writeRollupJson } from "../src/normalize/write-rollup.js";
import type { Snapshot } from "../src/snapshot/types.js";

async function main(): Promise<void> {
  try {
    const cfg = loadGitHubConfig();
    const raw = await fs.readFile(SNAPSHOT_JSON_PATH, "utf8");
    const snapshot = JSON.parse(raw) as Snapshot;

    const rollup = buildContributorRollup(snapshot, cfg);
    await writeRollupJson(rollup);

    const n = Object.keys(rollup.contributors).length;
    console.error(
      `OK: rollup → data/rollup.json (${n} contributor login(s), schema v${rollup.schemaVersion}).`,
    );
  } catch (e) {
    if (e instanceof ConfigError) {
      console.error(e.message);
      process.exitCode = 1;
      return;
    }
    if ((e as NodeJS.ErrnoException).code === "ENOENT") {
      console.error(
        `Missing ${SNAPSHOT_JSON_PATH}. Run npm run fetch:snapshot first.`,
      );
      process.exitCode = 1;
      return;
    }
    console.error(e);
    process.exitCode = 1;
  }
}

main();
