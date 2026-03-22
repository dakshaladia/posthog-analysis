import type { ClosedByResolutionSource } from "./issue-closer.js";

/** One merged PR row attributed to an author (C2 + rework flag). */
export interface NormalizedPullRow {
  number: number;
  authorLogin: string;
  mergedAt: string;
  createdAt: string;
  leadTimeHours: number;
  linesChanged: number;
  enrichmentFull: boolean;
  titleBodyHotfix: boolean;
  titleBodyCritical: boolean;
  titleRevert: boolean;
  titleBodyReworkWords: boolean;
  touchesImportantPath: boolean;
  isRework: boolean;
  changesRequestedReviewCount: number;
  longRunning: boolean;
}

export interface NormalizedReviewRow {
  prNumber: number;
  prCreatedAt: string;
  prAuthorLogin: string | null;
  reviewerLogin: string;
  submittedAt: string | null;
  state: string;
}

export interface NormalizedReviewCommentRow {
  prNumber: number;
  prCreatedAt: string;
  prAuthorLogin: string | null;
  commenterLogin: string;
  createdAt: string;
}

export interface NormalizedIssueRow {
  number: number;
  creatorLogin: string | null;
  closerLogin: string | null;
  closerResolutionSource: ClosedByResolutionSource;
  createdAt: string;
  closedAt: string | null;
  state: string;
  titleBodyCritical: boolean;
}

export interface ContributorBucket {
  login: string;
  mergedPullsAuthored: NormalizedPullRow[];
  reviewsGiven: NormalizedReviewRow[];
  reviewCommentsAuthored: NormalizedReviewCommentRow[];
  issuesCreated: NormalizedIssueRow[];
  /** Issues where this login is the resolved closer. */
  issuesClosedAsActor: NormalizedIssueRow[];
}

export interface ContributorRollup {
  schemaVersion: number;
  generatedAt: string;
  repoFullName: string;
  snapshotFetchedAt: string;
  since: string;
  until: string;
  botsExcluded: readonly string[];
  issueCloserPolicy: string;
  contributors: Record<string, ContributorBucket>;
}
