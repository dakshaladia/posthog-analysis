import type { ContributorScore } from "../scoring/types.js";

/** E2 — One row after deterministic ordering (1-based rank). */
export type RankedContributor = ContributorScore & { rank: number };

/**
 * Serialized `data/leaderboard.json` for the dashboard (top 5 + optional 6–10).
 */
export interface LeaderboardPayload {
  schemaVersion: number;
  generatedAt: string;
  repoFullName: string;
  since: string;
  until: string;
  snapshotFetchedAt: string;
  rollupGeneratedAt: string;
  /** Human-readable cohort / methodology reminder for leaders. */
  cohortNote: string;
  /** Documents tie-breakers for reproducibility. */
  tieBreakDescription: string;
  /** Top 5 for the assignment headline. */
  topContributors: RankedContributor[];
  /** Optional context ranks 6–10 (same shape as top). */
  ranksSixToTen: RankedContributor[];
  totalContributorsRanked: number;
}
