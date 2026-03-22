import type { SnapshotPullRequest } from "../snapshot/types.js";
import {
  CRITICAL_KEYWORDS,
  HOTFIX_KEYWORDS,
  REWORK_FIX_KEYWORDS,
  fileTouchesImportantPath,
  haystackContainsAny,
  titleContainsRevert,
} from "./keywords.js";

/** C2 — Per-PR derived fields (pure, no I/O). */

const MS_PER_HOUR = 60 * 60 * 1000;
const LONG_RUNNING_DAYS = 7;

export function computeLeadTimeHours(
  createdAtIso: string,
  mergedAtIso: string,
): number {
  const delta = Date.parse(mergedAtIso) - Date.parse(createdAtIso);
  if (!Number.isFinite(delta) || delta < 0) return 0;
  return delta / MS_PER_HOUR;
}

export function computeLinesChanged(
  additions: number,
  deletions: number,
): number {
  return Math.max(0, additions) + Math.max(0, deletions);
}

export interface PrKeywordFlags {
  titleBodyHotfix: boolean;
  titleBodyCritical: boolean;
  titleRevert: boolean;
  titleBodyReworkWords: boolean;
  touchesImportantPath: boolean;
}

export function derivePrKeywordFlags(pr: SnapshotPullRequest): PrKeywordFlags {
  const touchesImportantPath =
    pr.enrichmentStatus === "full" &&
    pr.files.some((f) => fileTouchesImportantPath(f.filename));

  return {
    titleBodyHotfix: haystackContainsAny(pr.title, pr.body, [...HOTFIX_KEYWORDS]),
    titleBodyCritical: haystackContainsAny(pr.title, pr.body, [...CRITICAL_KEYWORDS]),
    titleRevert: titleContainsRevert(pr.title),
    titleBodyReworkWords: haystackContainsAny(pr.title, pr.body, [
      ...REWORK_FIX_KEYWORDS,
    ]),
    touchesImportantPath,
  };
}

export function countChangesRequestedReviews(pr: SnapshotPullRequest): number {
  if (pr.enrichmentStatus !== "full") return 0;
  return pr.reviews.filter((r) => r.state === "CHANGES_REQUESTED").length;
}

export function isLongRunningPr(leadTimeHours: number): boolean {
  return leadTimeHours > LONG_RUNNING_DAYS * 24;
}

/**
 * Rework per metrics.md: PR B qualifies if some earlier merged PR
 * A by the same author has A.merged_at < B.created_at <= A.merged_at + 7d, and B's
 * title/body contains rework fix keywords.
 */
export function computeReworkPrNumbers(
  mergedPulls: SnapshotPullRequest[],
  authorLogin: string,
): Set<number> {
  const mine = mergedPulls
    .filter(
      (p) =>
        p.merged_at &&
        p.user?.login === authorLogin,
    )
    .sort(
      (a, b) => Date.parse(a.merged_at!) - Date.parse(b.merged_at!),
    );

  const rework = new Set<number>();
  const sevenMs = 7 * 24 * 60 * 60 * 1000;

  for (let i = 0; i < mine.length; i++) {
    const b = mine[i]!;
    if (!haystackContainsAny(b.title, b.body, [...REWORK_FIX_KEYWORDS])) continue;
    const bCreated = Date.parse(b.created_at);
    for (let j = 0; j < i; j++) {
      const a = mine[j]!;
      const aMerged = Date.parse(a.merged_at!);
      if (bCreated > aMerged && bCreated <= aMerged + sevenMs) {
        rework.add(b.number);
        break;
      }
    }
  }

  return rework;
}

/** Build rework set for every author that appears on merged PRs. */
export function computeAllReworkPrNumbers(
  mergedPulls: SnapshotPullRequest[],
): Set<number> {
  const logins = new Set(
    mergedPulls.map((p) => p.user?.login).filter(Boolean) as string[],
  );
  const all = new Set<number>();
  for (const login of logins) {
    for (const n of computeReworkPrNumbers(mergedPulls, login)) {
      all.add(n);
    }
  }
  return all;
}
