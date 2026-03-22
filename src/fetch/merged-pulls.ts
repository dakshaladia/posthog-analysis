/**
 * Merged PR discovery and enrichment for the analysis window.
 *
 * Flow: paginated GraphQL `search` (light fields) → sort by merge time → optional
 * batched `nodes(ids:)` for reviews, nested review comments, and files (with file
 * pagination). PRs beyond `ENRICHMENT_MAX_PRS` stay `enrichmentStatus: "none"`.
 */
import type { GitHubClient } from "../github/client.js";
import type { GitHubConfig } from "../config/types.js";
import type {
  SnapshotPullRequest,
  SnapshotPullRequestFile,
  SnapshotPullReview,
  SnapshotReviewComment,
  SnapshotUserRef,
} from "../snapshot/types.js";
import type { AnalysisWindow } from "./window.js";

/** GraphQL search returns at most 1000 results (same family as REST search). */
const MAX_SEARCH_RESULTS = 1000;
const SEARCH_PAGE_SIZE = 25;
/** Smaller batches = lower GraphQL cost per request (fewer secondary-limit spikes). */
const ENRICH_BATCH_SIZE = 10;

const QUERY_SEARCH_LIGHT = `
query MergedPrSearch($q: String!, $cursor: String) {
  rateLimit {
    limit
    remaining
    resetAt
  }
  search(query: $q, type: ISSUE, first: ${SEARCH_PAGE_SIZE}, after: $cursor) {
    issueCount
    pageInfo {
      hasNextPage
      endCursor
    }
    nodes {
      ... on PullRequest {
        id
        databaseId
        number
        title
        body
        state
        createdAt
        updatedAt
        mergedAt
        additions
        deletions
        author {
          ... on User {
            login
            databaseId
          }
          ... on Bot {
            login
          }
        }
      }
    }
  }
}
`;

const QUERY_ENRICH_BATCH = `
query EnrichPullRequests($ids: [ID!]!) {
  rateLimit {
    limit
    remaining
    resetAt
  }
  nodes(ids: $ids) {
    ... on PullRequest {
      databaseId
      number
      reviews(first: 100) {
        nodes {
          databaseId
          state
          submittedAt
          author {
            ... on User {
              login
              databaseId
            }
            ... on Bot {
              login
            }
          }
          comments(first: 100) {
            nodes {
              databaseId
              createdAt
              author {
                ... on User {
                  login
                  databaseId
                }
                ... on Bot {
                  login
                }
              }
            }
          }
        }
      }
      files(first: 100) {
        pageInfo {
          hasNextPage
          endCursor
        }
        nodes {
          path
          additions
          deletions
        }
      }
    }
  }
}
`;

const QUERY_FILES_PAGE = `
query PrFilesPage($id: ID!, $after: String!) {
  rateLimit {
    limit
    remaining
    resetAt
  }
  node(id: $id) {
    ... on PullRequest {
      number
      files(first: 100, after: $after) {
        pageInfo {
          hasNextPage
          endCursor
        }
        nodes {
          path
          additions
          deletions
        }
      }
    }
  }
}
`;

interface GqlActor {
  login?: string;
  databaseId?: number | null;
}

interface SearchLightNode {
  id: string;
  databaseId: number;
  number: number;
  title: string;
  body: string | null;
  state: string;
  createdAt: string;
  updatedAt: string;
  mergedAt: string | null;
  additions: number;
  deletions: number;
  author: GqlActor | null;
}

interface SearchLightData {
  search: {
    issueCount: number;
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
    nodes: (SearchLightNode | null)[];
  };
}

interface EnrichReviewCommentNode {
  databaseId: number;
  createdAt: string;
  author: GqlActor | null;
}

interface EnrichReviewNode {
  databaseId: number;
  state: string;
  submittedAt: string | null;
  author: GqlActor | null;
  comments: { nodes: EnrichReviewCommentNode[] };
}

interface EnrichNode {
  databaseId: number;
  number: number;
  reviews: { nodes: (EnrichReviewNode | null)[] };
  files: {
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
    nodes: { path: string; additions: number; deletions: number }[];
  };
}

interface EnrichBatchData {
  nodes: (EnrichNode | null)[];
}

interface FilesPageData {
  node: {
    number: number;
    files: {
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
      nodes: { path: string; additions: number; deletions: number }[];
    };
  } | null;
}

function actorToUserRef(a: GqlActor | null | undefined): SnapshotUserRef | null {
  if (!a?.login) return null;
  const id =
    typeof a.databaseId === "number" && Number.isFinite(a.databaseId)
      ? a.databaseId
      : 0;
  return { login: a.login, id };
}

function lightNodeToPull(
  n: SearchLightNode,
  sinceMs: number,
  untilMs: number,
): SnapshotPullRequest | null {
  if (!n.mergedAt) return null;
  const mt = Date.parse(n.mergedAt);
  if (mt < sinceMs || mt > untilMs) return null;
  return {
    id: n.databaseId,
    number: n.number,
    state: n.state,
    title: n.title,
    body: n.body,
    created_at: n.createdAt,
    updated_at: n.updatedAt,
    merged_at: n.mergedAt,
    user: actorToUserRef(n.author),
    additions: n.additions ?? 0,
    deletions: n.deletions ?? 0,
    enrichmentStatus: "none",
    reviews: [],
    reviewComments: [],
    files: [],
  };
}

function mapEnrichNodeToEnrichment(n: EnrichNode): {
  reviews: SnapshotPullReview[];
  reviewComments: SnapshotReviewComment[];
  files: SnapshotPullRequestFile[];
  filesPageInfo: { hasNextPage: boolean; endCursor: string | null };
} {
  const reviews: SnapshotPullReview[] = [];
  const reviewComments: SnapshotReviewComment[] = [];

  for (const r of n.reviews.nodes) {
    if (!r) continue;
    reviews.push({
      id: r.databaseId,
      user: actorToUserRef(r.author),
      state: r.state,
      submitted_at: r.submittedAt,
    });
    for (const c of r.comments.nodes) {
      if (!c) continue;
      reviewComments.push({
        id: c.databaseId,
        user: actorToUserRef(c.author),
        created_at: c.createdAt,
      });
    }
  }

  const files: SnapshotPullRequestFile[] = (n.files.nodes ?? []).map((f) => ({
    filename: f.path,
    additions: f.additions,
    deletions: f.deletions,
  }));

  return {
    reviews,
    reviewComments,
    files,
    filesPageInfo: {
      hasNextPage: n.files.pageInfo.hasNextPage,
      endCursor: n.files.pageInfo.endCursor,
    },
  };
}

async function appendRemainingFiles(
  client: GitHubClient,
  nodeId: string,
  pull: SnapshotPullRequest,
  endCursor: string,
): Promise<void> {
  let after = endCursor;
  for (;;) {
    const data = await client.postGraphql<FilesPageData>({
      query: QUERY_FILES_PAGE,
      variables: { id: nodeId, after },
    });
    const frag = data.node?.files;
    if (!frag) break;
    for (const f of frag.nodes ?? []) {
      pull.files.push({
        filename: f.path,
        additions: f.additions,
        deletions: f.deletions,
      });
    }
    if (!frag.pageInfo.hasNextPage || !frag.pageInfo.endCursor) break;
    after = frag.pageInfo.endCursor;
  }
}

/**
 * List merged PRs in [window.since, window.until] via GraphQL `search`, then enrich
 * the newest `enrichmentMaxPrs` (or all if null) with batched `nodes(ids:)` calls
 * (reviews, per-review comments, file list + file pagination).
 */
export async function fetchMergedPullsInWindow(
  client: GitHubClient,
  cfg: GitHubConfig,
  window: AnalysisWindow,
): Promise<{
  pulls: SnapshotPullRequest[];
  searchTotalCount: number;
  searchTruncated: boolean;
  searchIncomplete: boolean;
  enrichmentFullCount: number;
}> {
  const q = `repo:${cfg.owner}/${cfg.repo} is:pr is:merged merged:>=${window.sinceDate} merged:<=${window.untilDate}`;
  const sinceMs = Date.parse(window.since);
  const untilMs = Date.parse(window.until);

  const byNumber = new Map<number, SnapshotPullRequest>();
  const nodeIdByNumber = new Map<number, string>();

  let cursor: string | null = null;
  let searchTotalCount = 0;
  let fetched = 0;

  for (;;) {
    const data: SearchLightData = await client.postGraphql<SearchLightData>({
      query: QUERY_SEARCH_LIGHT,
      variables: { q, cursor },
    });

    if (fetched === 0) {
      searchTotalCount = data.search.issueCount;
    }

    for (const raw of data.search.nodes) {
      if (!raw) continue;
      const pr = lightNodeToPull(raw, sinceMs, untilMs);
      if (!pr) continue;
      byNumber.set(pr.number, pr);
      nodeIdByNumber.set(pr.number, raw.id);
    }

    fetched += data.search.nodes.length;
    if (!data.search.pageInfo.hasNextPage || !data.search.pageInfo.endCursor) {
      break;
    }
    if (fetched >= MAX_SEARCH_RESULTS) {
      break;
    }
    cursor = data.search.pageInfo.endCursor;
  }

  const pulls = [...byNumber.values()].sort(
    (a, b) => Date.parse(b.merged_at!) - Date.parse(a.merged_at!),
  );

  const searchTruncated = searchTotalCount > MAX_SEARCH_RESULTS;
  /** Reserved for REST-style `incomplete_results`; GraphQL path does not expose it yet. */
  const searchIncomplete = false;

  const cap =
    cfg.enrichmentMaxPrs === null
      ? pulls.length
      : Math.min(cfg.enrichmentMaxPrs, pulls.length);

  let enrichmentFullCount = 0;

  const toEnrich = pulls.slice(0, cap);
  for (let i = 0; i < toEnrich.length; i += ENRICH_BATCH_SIZE) {
    const chunk = toEnrich.slice(i, i + ENRICH_BATCH_SIZE);
    const pairs: { nodeId: string; pull: SnapshotPullRequest }[] = [];
    for (const pull of chunk) {
      const nodeId = nodeIdByNumber.get(pull.number);
      if (nodeId) pairs.push({ nodeId, pull });
    }

    if (pairs.length === 0) continue;

    const ids = pairs.map((p) => p.nodeId);
    console.error(
      `GraphQL enrich batch ${Math.floor(i / ENRICH_BATCH_SIZE) + 1} (${ids.length} PRs) …`,
    );

    const batch: EnrichBatchData = await client.postGraphql<EnrichBatchData>({
      query: QUERY_ENRICH_BATCH,
      variables: { ids },
    });

    if (batch.nodes.length !== pairs.length) {
      throw new Error(
        `GitHub GraphQL nodes length mismatch: expected ${pairs.length}, got ${batch.nodes.length}`,
      );
    }

    for (let j = 0; j < pairs.length; j++) {
      const { pull } = pairs[j]!;
      const node = batch.nodes[j];
      if (!node) {
        console.error(
          `Warning: GraphQL returned null node for PR #${pull.number}; skipping enrichment.`,
        );
        continue;
      }
      const mapped = mapEnrichNodeToEnrichment(node);
      pull.reviews = mapped.reviews;
      pull.reviewComments = mapped.reviewComments;
      pull.files = mapped.files;
      pull.enrichmentStatus = "full";
      enrichmentFullCount += 1;

      if (mapped.filesPageInfo.hasNextPage && mapped.filesPageInfo.endCursor) {
        const nodeId = nodeIdByNumber.get(pull.number);
        if (nodeId) {
          await appendRemainingFiles(
            client,
            nodeId,
            pull,
            mapped.filesPageInfo.endCursor,
          );
        }
      }
    }
  }

  for (const p of pulls) {
    if (p.enrichmentStatus !== "full") {
      p.enrichmentStatus = "none";
    }
  }

  return {
    pulls,
    searchTotalCount,
    searchTruncated,
    searchIncomplete,
    enrichmentFullCount,
  };
}
