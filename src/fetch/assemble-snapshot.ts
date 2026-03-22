import type { GitHubConfig } from "../config/types.js";
import { SNAPSHOT_SCHEMA_VERSION } from "../constants/artifacts.js";
import { GitHubClient } from "../github/client.js";
import { GITHUB_API_VERSION } from "../github/user-agent.js";
import type { Snapshot } from "../snapshot/types.js";
import { computeAnalysisWindow } from "./window.js";
import { fetchMergedPullsInWindow } from "./merged-pulls.js";
import { fetchRepoIssuesForWindow } from "./repo-issues.js";

/**
 * Orchestrate one fetch: merged PRs (GraphQL) + issues (REST) for the UTC window in `cfg`.
 * Rate-limit snapshot in metadata reflects the last client call (typically issues).
 */
export async function assembleSnapshot(cfg: GitHubConfig): Promise<Snapshot> {
  const client = new GitHubClient(cfg);
  const window = computeAnalysisWindow(cfg);

  const {
    pulls,
    searchTotalCount,
    searchTruncated,
    searchIncomplete,
    enrichmentFullCount,
  } = await fetchMergedPullsInWindow(client, cfg, window);

  const issues = await fetchRepoIssuesForWindow(client, cfg, window);

  const rl = client.getLastRateLimit();

  return {
    metadata: {
      schemaVersion: SNAPSHOT_SCHEMA_VERSION,
      fetchedAt: new Date().toISOString(),
      since: window.since,
      until: window.until,
      repoFullName: cfg.repoFullName,
      timezonePolicy: cfg.timezonePolicy,
      windowDays: cfg.windowDays,
      githubApiVersionHeader: GITHUB_API_VERSION,
      rateLimitRemaining: rl.remaining,
      rateLimitResetUnix: rl.resetUnixSeconds,
      rateLimitLimit: rl.limit,
      enrichmentMaxPrs: cfg.enrichmentMaxPrs,
      enrichmentFullCount,
      issuesQuerySemantics:
        "GET /repos/{owner}/{repo}/issues?state=all&since={window.since}: GitHub returns issues with updated_at >= since (pull requests excluded).",
      mergedPullsQuerySemantics:
        "GraphQL: search(type:ISSUE) with repo is:pr is:merged merged:>=sinceDate merged:<=untilDate (paginated, max 1000); precise filter on mergedAt ISO; batched nodes(ids:) for reviews, review comments, and files (+ file pagination). Issues still use REST.",
      mergedPullsSearchTotalCount: searchTotalCount,
      mergedPullsSearchTruncated: searchTruncated,
      mergedPullsSearchIncomplete: searchIncomplete,
    },
    pullRequests: pulls,
    issues,
  };
}
