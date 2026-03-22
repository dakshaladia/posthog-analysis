/**
 * Serializable snapshot of GitHub data for the analysis window.
 * @see SNAPSHOT_SCHEMA_VERSION in ../constants/artifacts.ts
 */

export interface SnapshotUserRef {
  login: string;
  id: number;
}

export interface SnapshotLabel {
  name: string;
}

export interface SnapshotPullRequestFile {
  filename: string;
  status?: string;
  additions?: number;
  deletions?: number;
}

export interface SnapshotPullReview {
  id: number;
  user: SnapshotUserRef | null;
  state:
    | "APPROVED"
    | "CHANGES_REQUESTED"
    | "COMMENTED"
    | "DISMISSED"
    | "PENDING"
    | string;
  submitted_at: string | null;
}

export interface SnapshotReviewComment {
  id: number;
  user: SnapshotUserRef | null;
  created_at: string;
}

export interface SnapshotPullRequest {
  id: number;
  number: number;
  state: string;
  title: string;
  body: string | null;
  created_at: string;
  updated_at: string;
  merged_at: string | null;
  user: SnapshotUserRef | null;
  additions: number;
  deletions: number;
  /** Present when this PR was fully enriched (reviews + comments + files). */
  enrichmentStatus: "full" | "none";
  reviews: SnapshotPullReview[];
  reviewComments: SnapshotReviewComment[];
  files: SnapshotPullRequestFile[];
}

export interface SnapshotIssue {
  id: number;
  number: number;
  state: string;
  title: string;
  body: string | null;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
  user: SnapshotUserRef | null;
  closed_by: SnapshotUserRef | null;
  labels: SnapshotLabel[];
}

export interface SnapshotMetadata {
  schemaVersion: number;
  fetchedAt: string;
  /** Inclusive window start (ISO 8601 UTC). */
  since: string;
  /** Inclusive window end (ISO 8601 UTC). */
  until: string;
  repoFullName: string;
  timezonePolicy: "UTC";
  windowDays: number;
  githubApiVersionHeader: string;
  rateLimitRemaining: number | null;
  rateLimitResetUnix: number | null;
  rateLimitLimit: number | null;
  enrichmentMaxPrs: number | null;
  enrichmentFullCount: number;
  /**
   * How issues were selected. GitHub `GET /repos/.../issues?since=` filters by
   * `updated_at >= since` (not created-only).
   */
  issuesQuerySemantics: string;
  /**
   * How merged PRs were listed. Search API is capped at 1000 results per query.
   */
  mergedPullsQuerySemantics: string;
  mergedPullsSearchTotalCount: number | null;
  mergedPullsSearchTruncated: boolean;
  /** True if any search page had `incomplete_results` (GitHub timed out slice). */
  mergedPullsSearchIncomplete: boolean;
}

export interface Snapshot {
  metadata: SnapshotMetadata;
  pullRequests: SnapshotPullRequest[];
  issues: SnapshotIssue[];
}
