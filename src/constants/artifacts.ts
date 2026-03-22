import path from "node:path";

/** Bump when snapshot JSON shape changes (fetch / normalize consumers). */
export const SNAPSHOT_SCHEMA_VERSION = 1;

/** Bump when contributor rollup JSON shape changes (scoring input). */
export const ROLLUP_SCHEMA_VERSION = 1;

/** Bump when leaderboard JSON shape changes (UI consumers). */
export const LEADERBOARD_SCHEMA_VERSION = 1;

const repoRoot = process.cwd();

export const DATA_DIR = path.join(repoRoot, "data");

export const SNAPSHOT_JSON_PATH = path.join(DATA_DIR, "snapshot.json");

export const ROLLUP_JSON_PATH = path.join(DATA_DIR, "rollup.json");

export const LEADERBOARD_JSON_PATH = path.join(DATA_DIR, "leaderboard.json");
