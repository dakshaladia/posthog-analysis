/**
 * REST-only enrichment (reviews, review comments, files). The primary snapshot path
 * uses GraphQL batching in `merged-pulls.ts`; keep this module for one-off debugging
 * or future REST fallback.
 */
import type { GitHubClient } from "../github/client.js";
import type { GitHubConfig } from "../config/types.js";
import type {
  SnapshotPullRequest,
  SnapshotPullRequestFile,
  SnapshotPullReview,
  SnapshotReviewComment,
} from "../snapshot/types.js";

interface RestReview {
  id: number;
  user: { login: string; id: number } | null;
  state: string;
  submitted_at: string | null;
}

interface RestReviewComment {
  id: number;
  user: { login: string; id: number } | null;
  created_at: string;
}

interface RestFile {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
}

function repoPath(cfg: GitHubConfig): string {
  return `/repos/${cfg.owner}/${cfg.repo}`;
}

async function getAllPages<T>(
  client: GitHubClient,
  path: string,
  extraParams: Record<string, string> = {},
): Promise<T[]> {
  const out: T[] = [];
  const perPage = 100;
  for (let page = 1; ; page++) {
    const chunk = await client.getJson<T[]>(path, {
      searchParams: {
        ...extraParams,
        per_page: perPage,
        page,
      },
    });
    out.push(...chunk);
    if (chunk.length < perPage) break;
  }
  return out;
}

export async function enrichPullRequest(
  client: GitHubClient,
  cfg: GitHubConfig,
  prNumber: number,
): Promise<{
  reviews: SnapshotPullReview[];
  reviewComments: SnapshotReviewComment[];
  files: SnapshotPullRequestFile[];
}> {
  const base = `${repoPath(cfg)}/pulls/${prNumber}`;

  const rawReviews = await getAllPages<RestReview>(
    client,
    `${base}/reviews`,
  );

  const rawComments = await getAllPages<RestReviewComment>(
    client,
    `${base}/comments`,
  );

  const rawFiles = await getAllPages<RestFile>(client, `${base}/files`);

  const reviews: SnapshotPullReview[] = rawReviews.map((r) => ({
    id: r.id,
    user: r.user ? { login: r.user.login, id: r.user.id } : null,
    state: r.state,
    submitted_at: r.submitted_at,
  }));

  const reviewComments: SnapshotReviewComment[] = rawComments.map((c) => ({
    id: c.id,
    user: c.user ? { login: c.user.login, id: c.user.id } : null,
    created_at: c.created_at,
  }));

  const files: SnapshotPullRequestFile[] = rawFiles.map((f) => ({
    filename: f.filename,
    status: f.status,
    additions: f.additions,
    deletions: f.deletions,
  }));

  return { reviews, reviewComments, files };
}

/** Apply full enrichment to the first `maxFull` PRs (already sorted newest merge first). */
export async function enrichPullRequestsWithCap(
  client: GitHubClient,
  cfg: GitHubConfig,
  pulls: SnapshotPullRequest[],
  enrichmentMaxPrs: number | null,
): Promise<{ enrichmentFullCount: number }> {
  const cap =
    enrichmentMaxPrs === null ? pulls.length : Math.min(enrichmentMaxPrs, pulls.length);

  let enrichmentFullCount = 0;
  for (let i = 0; i < pulls.length; i++) {
    const p = pulls[i]!;
    if (i < cap) {
      if (i === 0 || (i + 1) % 10 === 0 || i === cap - 1) {
        console.error(
          `Enriching PR ${i + 1}/${cap} (#${p.number}) …`,
        );
      }
      const { reviews, reviewComments, files } = await enrichPullRequest(
        client,
        cfg,
        p.number,
      );
      p.reviews = reviews;
      p.reviewComments = reviewComments;
      p.files = files;
      p.enrichmentStatus = "full";
      enrichmentFullCount += 1;
    } else {
      p.enrichmentStatus = "none";
    }
  }

  return { enrichmentFullCount };
}
