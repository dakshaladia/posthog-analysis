import type { GitHubConfig } from "../config/types.js";
import { ROLLUP_SCHEMA_VERSION } from "../constants/artifacts.js";
import type { Snapshot, SnapshotPullRequest } from "../snapshot/types.js";
import { contributorKey } from "./actor.js";
import {
  computeAllReworkPrNumbers,
  computeLeadTimeHours,
  computeLinesChanged,
  countChangesRequestedReviews,
  derivePrKeywordFlags,
  isLongRunningPr,
} from "./derive-pr.js";
import { CRITICAL_KEYWORDS, haystackContainsAny } from "./keywords.js";
import { ISSUE_CLOSER_POLICY, resolveIssueCloserLogin } from "./issue-closer.js";
import type {
  ContributorBucket,
  ContributorRollup,
  NormalizedIssueRow,
  NormalizedPullRow,
  NormalizedReviewCommentRow,
  NormalizedReviewRow,
} from "./types.js";

function ensureBucket(
  contributors: Record<string, ContributorBucket>,
  login: string,
): ContributorBucket {
  let b = contributors[login];
  if (!b) {
    b = {
      login,
      mergedPullsAuthored: [],
      reviewsGiven: [],
      reviewCommentsAuthored: [],
      issuesCreated: [],
      issuesClosedAsActor: [],
    };
    contributors[login] = b;
  }
  return b;
}

function toPullRow(
  pr: SnapshotPullRequest,
  rework: Set<number>,
): NormalizedPullRow | null {
  const author = pr.user?.login;
  if (!author?.trim()) return null;

  if (!pr.merged_at) return null;

  const flags = derivePrKeywordFlags(pr);
  const lead = computeLeadTimeHours(pr.created_at, pr.merged_at);
  return {
    number: pr.number,
    authorLogin: author,
    mergedAt: pr.merged_at,
    createdAt: pr.created_at,
    leadTimeHours: lead,
    linesChanged: computeLinesChanged(pr.additions, pr.deletions),
    enrichmentFull: pr.enrichmentStatus === "full",
    ...flags,
    isRework: rework.has(pr.number),
    changesRequestedReviewCount: countChangesRequestedReviews(pr),
    longRunning: isLongRunningPr(lead),
  };
}

/**
 * C4 — Aggregate snapshot events per human login (bots excluded). Pure function.
 */
export function buildContributorRollup(
  snapshot: Snapshot,
  cfg: GitHubConfig,
): ContributorRollup {
  const contributors: Record<string, ContributorBucket> = {};
  const merged = snapshot.pullRequests.filter((p) => p.merged_at);

  const rework = computeAllReworkPrNumbers(merged);

  for (const pr of merged) {
    const authorKey = contributorKey(pr.user?.login ?? null, cfg);
    const row = toPullRow(pr, rework);
    if (authorKey && row) {
      ensureBucket(contributors, authorKey).mergedPullsAuthored.push(row);
    }

    if (pr.enrichmentStatus !== "full") continue;

    const prAuthorLogin = contributorKey(pr.user?.login ?? null, cfg);

    for (const r of pr.reviews) {
      const rev = contributorKey(r.user?.login ?? null, cfg);
      if (!rev) continue;
      ensureBucket(contributors, rev).reviewsGiven.push({
        prNumber: pr.number,
        prCreatedAt: pr.created_at,
        prAuthorLogin: prAuthorLogin ?? null,
        reviewerLogin: rev,
        submittedAt: r.submitted_at,
        state: r.state,
      });
    }

    for (const c of pr.reviewComments) {
      const who = contributorKey(c.user?.login ?? null, cfg);
      if (!who) continue;
      ensureBucket(contributors, who).reviewCommentsAuthored.push({
        prNumber: pr.number,
        prCreatedAt: pr.created_at,
        prAuthorLogin: prAuthorLogin ?? null,
        commenterLogin: who,
        createdAt: c.created_at,
      });
    }
  }

  for (const issue of snapshot.issues) {
    const { login: closerLogin, source: closerResolutionSource } =
      resolveIssueCloserLogin(issue);

    const issueRow: NormalizedIssueRow = {
      number: issue.number,
      creatorLogin: issue.user?.login?.trim() ?? null,
      closerLogin,
      closerResolutionSource,
      createdAt: issue.created_at,
      closedAt: issue.closed_at,
      state: issue.state,
      titleBodyCritical: haystackContainsAny(issue.title, issue.body, [
        ...CRITICAL_KEYWORDS,
      ]),
    };

    const creatorKey = contributorKey(issue.user?.login ?? null, cfg);
    if (creatorKey) {
      ensureBucket(contributors, creatorKey).issuesCreated.push(issueRow);
    }

    const closerKey = contributorKey(closerLogin, cfg);
    if (closerKey) {
      ensureBucket(contributors, closerKey).issuesClosedAsActor.push(issueRow);
    }
  }

  return {
    schemaVersion: ROLLUP_SCHEMA_VERSION,
    generatedAt: new Date().toISOString(),
    repoFullName: cfg.repoFullName,
    snapshotFetchedAt: snapshot.metadata.fetchedAt,
    since: snapshot.metadata.since,
    until: snapshot.metadata.until,
    botsExcluded: cfg.botLogins,
    issueCloserPolicy: ISSUE_CLOSER_POLICY,
    contributors,
  };
}
