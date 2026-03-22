import type { ContributorScore } from "../scoring/types.js";
import type { RankedContributor } from "./types.js";

/**
 * E1 — Deterministic ordering: impact ↓, merged_prs ↓, reviews_provided ↓, login ↑.
 */
export function compareContributorsForRank(
  a: ContributorScore,
  b: ContributorScore,
): number {
  if (b.impactScore !== a.impactScore) {
    return b.impactScore - a.impactScore;
  }
  const mergedA = a.rawMetrics.shipping.merged_prs;
  const mergedB = b.rawMetrics.shipping.merged_prs;
  if (mergedB !== mergedA) return mergedB - mergedA;

  const revA = a.rawMetrics.leverage.reviews_provided;
  const revB = b.rawMetrics.leverage.reviews_provided;
  if (revB !== revA) return revB - revA;

  return a.login.localeCompare(b.login);
}

export function sortContributorsForRanking(
  scored: ContributorScore[],
): ContributorScore[] {
  return [...scored].sort(compareContributorsForRank);
}

export function assignRanks(sorted: ContributorScore[]): RankedContributor[] {
  return sorted.map((c, i) => ({
    ...c,
    rank: i + 1,
  }));
}
