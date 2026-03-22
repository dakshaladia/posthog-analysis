import { LEADERBOARD_SCHEMA_VERSION } from "../constants/artifacts.js";
import type { LeaderboardPayload } from "./types.js";

export interface LeaderboardValidationResult {
  ok: boolean;
  errors: string[];
}

/**
 * Light structural checks before publishing the dashboard input.
 */
export function validateLeaderboardPayload(
  payload: LeaderboardPayload,
): LeaderboardValidationResult {
  const errors: string[] = [];

  if (payload.schemaVersion !== LEADERBOARD_SCHEMA_VERSION) {
    errors.push(
      `schemaVersion ${payload.schemaVersion} !== ${LEADERBOARD_SCHEMA_VERSION}`,
    );
  }
  if (!payload.repoFullName?.includes("/")) {
    errors.push("repoFullName must look like owner/repo.");
  }
  if (!payload.generatedAt) errors.push("generatedAt required.");
  if (payload.topContributors.length > 5) {
    errors.push(`topContributors must have at most 5 entries; got ${payload.topContributors.length}.`);
  }
  if (payload.ranksSixToTen.length > 5) {
    errors.push("ranksSixToTen must have at most 5 entries.");
  }

  for (let i = 0; i < payload.topContributors.length; i++) {
    const row = payload.topContributors[i]!;
    if (row.rank !== i + 1) {
      errors.push(`topContributors[${i}].rank expected ${i + 1}, got ${row.rank}.`);
    }
    if (!row.login) errors.push(`topContributors[${i}] missing login.`);
  }

  const topN = payload.topContributors.length;
  for (let j = 0; j < payload.ranksSixToTen.length; j++) {
    const row = payload.ranksSixToTen[j]!;
    const expectedRank = topN + j + 1;
    if (row.rank !== expectedRank) {
      errors.push(
        `ranksSixToTen[${j}].rank expected ${expectedRank}, got ${row.rank}.`,
      );
    }
  }

  if (payload.totalContributorsRanked < payload.topContributors.length) {
    errors.push("totalContributorsRanked smaller than topContributors length.");
  }

  return { ok: errors.length === 0, errors };
}
