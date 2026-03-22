import type { GitHubConfig } from "../config/types.js";
import { LEADERBOARD_SCHEMA_VERSION } from "../constants/artifacts.js";
import type { ContributorRollup } from "../normalize/types.js";
import { scoreAllContributors } from "../scoring/aggregate.js";
import { assignRanks, sortContributorsForRanking } from "./rank.js";
import type { LeaderboardPayload } from "./types.js";

const TOP_N = 5;
const RUNNER_END = 10;

export const TIE_BREAK_DESCRIPTION =
  "impact_score desc, merged_prs desc, reviews_provided desc, login asc (localeCompare)";

function buildCohortNote(
  cfg: GitHubConfig,
  rollup: ContributorRollup,
): string {
  return [
    `Repo-local impact for ${rollup.repoFullName} (not company-wide).`,
    `Window UTC: ${rollup.since} … ${rollup.until}.`,
    `${cfg.botLogins.length} bot login(s) excluded from cohort (see rollup.botsExcluded).`,
    "Shipping completion_rate uses merged-only rollup (total_prs = merged_prs; see scoring rationales).",
    "Leverage/quality depend on PR enrichment cap from snapshot fetch.",
  ].join(" ");
}

/**
 * Score all contributors, rank with tie-breaks, slice top 5 and ranks 6–10.
 */
export function buildLeaderboardPayload(
  rollup: ContributorRollup,
  cfg: GitHubConfig,
): LeaderboardPayload {
  const scored = scoreAllContributors(rollup);
  const sorted = sortContributorsForRanking(scored);
  const ranked = assignRanks(sorted);

  return {
    schemaVersion: LEADERBOARD_SCHEMA_VERSION,
    generatedAt: new Date().toISOString(),
    repoFullName: rollup.repoFullName,
    since: rollup.since,
    until: rollup.until,
    snapshotFetchedAt: rollup.snapshotFetchedAt,
    rollupGeneratedAt: rollup.generatedAt,
    cohortNote: buildCohortNote(cfg, rollup),
    tieBreakDescription: TIE_BREAK_DESCRIPTION,
    topContributors: ranked.slice(0, TOP_N),
    ranksSixToTen: ranked.slice(TOP_N, RUNNER_END),
    totalContributorsRanked: ranked.length,
  };
}
