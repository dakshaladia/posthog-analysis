import type { GitHubClient } from "../github/client.js";
import type { GitHubConfig } from "../config/types.js";
import type { SnapshotIssue } from "../snapshot/types.js";
import type { AnalysisWindow } from "./window.js";

interface RestIssue {
  id: number;
  number: number;
  state: string;
  title: string;
  body: string | null;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
  user: { login: string; id: number } | null;
  closed_by?: { login: string; id: number } | null;
  labels: { name: string }[];
  pull_request?: { url: string } | null;
}

function repoPath(cfg: GitHubConfig): string {
  return `/repos/${cfg.owner}/${cfg.repo}`;
}

/**
 * Issues updated on or after `window.since` (GitHub `since` parameter semantics).
 * Pull requests returned by this endpoint are excluded so metrics stay issue-only.
 */
export async function fetchRepoIssuesForWindow(
  client: GitHubClient,
  cfg: GitHubConfig,
  window: AnalysisWindow,
): Promise<SnapshotIssue[]> {
  const out: SnapshotIssue[] = [];
  const perPage = 100;

  for (let page = 1; ; page++) {
    const batch = await client.getJson<RestIssue[]>(
      `${repoPath(cfg)}/issues`,
      {
        searchParams: {
          state: "all",
          since: window.since,
          per_page: perPage,
          page,
        },
      },
    );

    for (const row of batch) {
      if (row.pull_request != null) continue;

      const closedBy = row.closed_by ?? null;

      out.push({
        id: row.id,
        number: row.number,
        state: row.state,
        title: row.title,
        body: row.body,
        created_at: row.created_at,
        updated_at: row.updated_at,
        closed_at: row.closed_at,
        user: row.user
          ? { login: row.user.login, id: row.user.id }
          : null,
        closed_by: closedBy
          ? { login: closedBy.login, id: closedBy.id }
          : null,
        labels: (row.labels ?? []).map((l) => ({ name: l.name })),
      });
    }

    if (batch.length < perPage) break;
  }

  return out;
}
