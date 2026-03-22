import { SNAPSHOT_SCHEMA_VERSION } from "../constants/artifacts.js";
import type { Snapshot } from "./types.js";

export interface SnapshotValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  summary: {
    pullRequestCount: number;
    mergedInWindowCount: number;
    issueCount: number;
    enrichmentFullCount: number;
  };
}

/**
 * Structural and light semantic checks so bad snapshots fail before scoring.
 */
export function validateSnapshot(snapshot: Snapshot): SnapshotValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!snapshot.metadata) errors.push("Missing metadata.");
  if (!Array.isArray(snapshot.pullRequests))
    errors.push("pullRequests must be an array.");
  if (!Array.isArray(snapshot.issues)) errors.push("issues must be an array.");

  if (errors.length) {
    return {
      ok: false,
      errors,
      warnings,
      summary: {
        pullRequestCount: 0,
        mergedInWindowCount: 0,
        issueCount: 0,
        enrichmentFullCount: 0,
      },
    };
  }

  const m = snapshot.metadata;
  if (m.schemaVersion !== SNAPSHOT_SCHEMA_VERSION) {
    errors.push(
      `metadata.schemaVersion is ${m.schemaVersion}, expected ${SNAPSHOT_SCHEMA_VERSION}.`,
    );
  }
  if (!m.since || !m.until) {
    errors.push("metadata.since and metadata.until are required.");
  } else if (Date.parse(m.since) > Date.parse(m.until)) {
    errors.push("metadata.since must be <= metadata.until.");
  }
  if (!m.repoFullName?.includes("/")) {
    errors.push("metadata.repoFullName must look like owner/repo.");
  }

  const sinceMs = Date.parse(m.since);
  const untilMs = Date.parse(m.until);
  let mergedInWindowCount = 0;

  for (const pr of snapshot.pullRequests) {
    if (!pr.merged_at) {
      errors.push(`PR #${pr.number} is missing merged_at (expected merged only).`);
      continue;
    }
    const mt = Date.parse(pr.merged_at);
    if (mt < sinceMs || mt > untilMs) {
      errors.push(
        `PR #${pr.number} merged_at ${pr.merged_at} is outside [since, until].`,
      );
    } else {
      mergedInWindowCount += 1;
    }
    if (pr.enrichmentStatus === "full") {
      if (!Array.isArray(pr.reviews) || !Array.isArray(pr.reviewComments) || !Array.isArray(pr.files)) {
        errors.push(`PR #${pr.number}: enrichmentStatus full but missing arrays.`);
      }
    }
  }

  if (snapshot.pullRequests.length === 0) {
    warnings.push("No merged pull requests in snapshot window (dataset may be empty).");
  }

  if (m.mergedPullsSearchTruncated) {
    warnings.push(
      "Search API hit 1000-result cap; some merged PRs in the date range may be missing.",
    );
  }

  if (m.mergedPullsSearchIncomplete) {
    warnings.push(
      "GitHub search returned incomplete_results on at least one page; re-run fetch to reduce risk of missing PRs.",
    );
  }

  if (snapshot.issues.length === 0) {
    warnings.push("No issues returned for the issues query (may be normal).");
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    summary: {
      pullRequestCount: snapshot.pullRequests.length,
      mergedInWindowCount,
      issueCount: snapshot.issues.length,
      enrichmentFullCount: m.enrichmentFullCount,
    },
  };
}
