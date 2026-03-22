import type { SnapshotIssue } from "../snapshot/types.js";

/**
 * C3 — Issue closer resolution for the snapshot we already have.
 *
 * **Source:** `closed_by` on each issue as returned by
 * `GET /repos/{owner}/{repo}/issues` (see snapshot metadata `issuesQuerySemantics`).
 * GitHub omits or nulls `closed_by` for some list responses or edge cases; we do
 * **not** call the timeline API here (would be a separate fetch step).
 */

export const ISSUE_CLOSER_POLICY =
  "Use SnapshotIssue.closed_by.login when present; otherwise closer is unknown (null). No timeline backfill.";

export type ClosedByResolutionSource = "snapshot.closed_by" | "unavailable";

export function resolveIssueCloserLogin(
  issue: SnapshotIssue,
): {
  login: string | null;
  source: ClosedByResolutionSource;
} {
  const login = issue.closed_by?.login?.trim() ?? null;
  if (login) return { login, source: "snapshot.closed_by" };
  return { login: null, source: "unavailable" };
}
