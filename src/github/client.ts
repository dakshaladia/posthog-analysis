/**
 * GitHub REST + GraphQL client: shared auth headers, parses rate limits, retries on 429/403
 * until reset (with a hard cap) so long-running fetches survive hourly quotas.
 */
import type { GitHubConfig } from "../config/types.js";
import {
  parseRateLimitHeaders,
  sleep,
  type RateLimitSnapshot,
} from "./rate-limit-state.js";
import { GITHUB_API_VERSION, GITHUB_USER_AGENT } from "./user-agent.js";

/** Enough for one long wait until hourly reset plus a few shorter retries. */
const MAX_ATTEMPTS = 12;

/** Never sleep longer than this per wait (GitHub REST resets hourly; add slack). */
const MAX_RATE_LIMIT_SLEEP_MS = 70 * 60 * 1000;

export interface GitHubRequestInit extends Omit<RequestInit, "headers"> {
  /** Query string parameters (encoded). */
  searchParams?: Record<string, string | number | undefined>;
}

export class GitHubClient {
  private lastRateLimit: RateLimitSnapshot = {
    remaining: null,
    resetUnixSeconds: null,
    limit: null,
  };

  constructor(
    private readonly cfg: Pick<
      GitHubConfig,
      | "githubToken"
      | "apiBaseUrl"
      | "owner"
      | "repo"
      | "graphqlPauseMs"
      | "graphqlCooldownThresholdRemaining"
      | "graphqlCooldownMs"
    >,
  ) {}

  getLastRateLimit(): RateLimitSnapshot {
    return { ...this.lastRateLimit };
  }

  /**
   * POST to the GitHub GraphQL API (`/graphql`). Updates {@link getLastRateLimit} from REST
   * response headers or, when present, `extensions.rateLimit` in the JSON body.
   */
  async postGraphql<TData>(params: {
    query: string;
    variables?: Record<string, unknown>;
  }): Promise<TData> {
    const url = `${this.cfg.apiBaseUrl}/graphql`;
    const body = JSON.stringify({
      query: params.query,
      variables: params.variables ?? {},
    });

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": GITHUB_API_VERSION,
          Authorization: `Bearer ${this.cfg.githubToken}`,
          "User-Agent": GITHUB_USER_AGENT,
          "Content-Type": "application/json",
        },
        body,
      });

      this.lastRateLimit = parseRateLimitHeaders(res.headers);

      const bodyText = await res.text();
      let json: GraphqlEnvelope<TData> | null = null;
      try {
        json = JSON.parse(bodyText) as GraphqlEnvelope<TData>;
      } catch {
        // non-JSON body
      }

      if (json?.extensions?.rateLimit) {
        this.lastRateLimit = mergeGraphqlRateLimit(
          this.lastRateLimit,
          json.extensions.rateLimit,
        );
      }

      if (res.status === 200 && json !== null) {
        if (json.errors?.length) {
          const rateLimited = graphqlErrorsRateLimited(json.errors);
          if (rateLimited && attempt < MAX_ATTEMPTS) {
            const waitMs = computeRateLimitWaitMs(
              res.headers.get("retry-after"),
              this.lastRateLimit,
            );
            if (waitMs > 0) {
              if (waitMs >= 10_000) {
                console.error(
                  `[github] GraphQL rate limited; waiting ${Math.ceil(waitMs / 1000)}s …`,
                );
              }
              await sleep(waitMs);
              continue;
            }
          }
          const msg = json.errors.map((e) => e.message).join("; ");
          throw new Error(`GitHub GraphQL errors: ${msg}`);
        }
        if (json.data === undefined) {
          throw new Error("GitHub GraphQL: response missing data");
        }
        await maybeThrottleAfterGraphqlSuccess(
          this.cfg,
          json.extensions?.rateLimit,
        );
        return json.data;
      }

      const rateLimited = isRateLimitResponse(
        res.status,
        bodyText,
        this.lastRateLimit,
      );
      if (rateLimited && attempt < MAX_ATTEMPTS) {
        const waitMs = computeRateLimitWaitMs(
          res.headers.get("retry-after"),
          this.lastRateLimit,
        );
        if (waitMs > 0) {
          if (waitMs >= 10_000) {
            console.error(
              `[github] Rate limited (${res.status}); waiting ${Math.ceil(waitMs / 1000)}s …`,
            );
          }
          await sleep(waitMs);
          continue;
        }
      }

      throw new Error(
        `GitHub GraphQL HTTP ${res.status} ${res.statusText}: ${truncate(bodyText, 600)}`,
      );
    }

    throw new Error("GitHub GraphQL: exceeded retries");
  }

  /**
   * GET JSON from the GitHub REST API (path includes leading slash, e.g. `/repos/o/r/pulls`).
   */
  async getJson<T>(path: string, init: GitHubRequestInit = {}): Promise<T> {
    const url = new URL(`${this.cfg.apiBaseUrl}${path}`);
    if (init.searchParams) {
      for (const [k, v] of Object.entries(init.searchParams)) {
        if (v !== undefined) url.searchParams.set(k, String(v));
      }
    }

    const { searchParams: _sp, ...rest } = init;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const res = await fetch(url, {
        ...rest,
        method: "GET",
        headers: {
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": GITHUB_API_VERSION,
          Authorization: `Bearer ${this.cfg.githubToken}`,
          "User-Agent": GITHUB_USER_AGENT,
        },
      });

      this.lastRateLimit = parseRateLimitHeaders(res.headers);

      if (res.status === 200) {
        return (await res.json()) as T;
      }

      const retryAfterSec = res.headers.get("retry-after");
      const bodyText = await res.text();

      const rateLimited = isRateLimitResponse(
        res.status,
        bodyText,
        this.lastRateLimit,
      );

      if (rateLimited && attempt < MAX_ATTEMPTS) {
        const waitMs = computeRateLimitWaitMs(
          retryAfterSec,
          this.lastRateLimit,
        );
        if (waitMs > 0) {
          if (waitMs >= 10_000) {
            const until = new Date(Date.now() + waitMs).toISOString();
            console.error(
              `[github] Rate limited (${res.status}); waiting ${Math.ceil(waitMs / 1000)}s (until ~${until}) …`,
            );
          }
          await sleep(waitMs);
          continue;
        }
      }

      throw new Error(
        `GitHub API ${res.status} ${res.statusText} for ${url.pathname}${url.search}: ${truncate(bodyText, 500)}`,
      );
    }

    throw new Error(`GitHub API: exceeded retries for ${url.pathname}`);
  }
}

function isRateLimitResponse(
  status: number,
  bodyText: string,
  rate: RateLimitSnapshot,
): boolean {
  if (status === 429) return true;
  if (status !== 403) return false;
  if (rate.remaining === 0) return true;
  const msg = bodyText.toLowerCase();
  if (msg.includes("rate limit")) return true;
  if (msg.includes("too many requests")) return true;
  return false;
}

/**
 * GitHub signals reset via `retry-after` or `x-ratelimit-reset` (UTC epoch seconds).
 * We must wait until the window resets — capping at ~60s caused immediate re-403 loops.
 */
function computeRateLimitWaitMs(
  retryAfter: string | null,
  rate: RateLimitSnapshot,
): number {
  if (retryAfter !== null) {
    const n = Number.parseInt(retryAfter, 10);
    if (Number.isFinite(n) && n >= 0) {
      return Math.min((n + 1) * 1000, MAX_RATE_LIMIT_SLEEP_MS);
    }
  }
  if (
    rate.resetUnixSeconds !== null &&
    !Number.isNaN(rate.resetUnixSeconds)
  ) {
    const targetMs = rate.resetUnixSeconds * 1000;
    const delta = targetMs - Date.now();
    // +2s buffer after reset; floor at 1s if clock skew
    const raw = Math.max(delta + 2000, 1000);
    return Math.min(raw, MAX_RATE_LIMIT_SLEEP_MS);
  }
  return Math.min(60_000, MAX_RATE_LIMIT_SLEEP_MS);
}

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  return `${s.slice(0, max)}…`;
}

interface GraphqlEnvelope<TData> {
  data?: TData;
  errors?: { message: string; type?: string }[];
  extensions?: {
    rateLimit?: {
      limit: number;
      remaining: number;
      resetAt: string;
    };
  };
}

function graphqlErrorsRateLimited(
  errors: GraphqlEnvelope<unknown>["errors"],
): boolean {
  if (!errors?.length) return false;
  return errors.some(
    (e) =>
      e.type === "RATE_LIMITED" ||
      e.message.toLowerCase().includes("rate limit"),
  );
}

function mergeGraphqlRateLimit(
  rest: RateLimitSnapshot,
  gql: NonNullable<GraphqlEnvelope<unknown>["extensions"]>["rateLimit"],
): RateLimitSnapshot {
  if (!gql) return rest;
  const resetUnix = Date.parse(gql.resetAt) / 1000;
  return {
    remaining: gql.remaining,
    resetUnixSeconds: Number.isFinite(resetUnix) ? Math.floor(resetUnix) : rest.resetUnixSeconds,
    limit: gql.limit ?? rest.limit,
  };
}

async function maybeThrottleAfterGraphqlSuccess(
  cfg: Pick<
    GitHubConfig,
    | "graphqlPauseMs"
    | "graphqlCooldownThresholdRemaining"
    | "graphqlCooldownMs"
  >,
  rateLimit: { remaining: number } | undefined,
): Promise<void> {
  if (cfg.graphqlPauseMs > 0) {
    await sleep(cfg.graphqlPauseMs);
  }
  const rem = rateLimit?.remaining;
  if (
    cfg.graphqlCooldownThresholdRemaining > 0 &&
    rem !== undefined &&
    rem < cfg.graphqlCooldownThresholdRemaining
  ) {
    console.error(
      `[github] GraphQL points low (${rem} < ${cfg.graphqlCooldownThresholdRemaining}); cooling down ${cfg.graphqlCooldownMs}ms …`,
    );
    await sleep(cfg.graphqlCooldownMs);
  }
}
