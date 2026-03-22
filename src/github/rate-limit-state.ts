export interface RateLimitSnapshot {
  remaining: number | null;
  resetUnixSeconds: number | null;
  limit: number | null;
}

export function parseRateLimitHeaders(
  headers: Headers,
): RateLimitSnapshot {
  const remaining = headers.get("x-ratelimit-remaining");
  const reset = headers.get("x-ratelimit-reset");
  const limit = headers.get("x-ratelimit-limit");
  return {
    remaining: remaining === null ? null : Number.parseInt(remaining, 10),
    resetUnixSeconds: reset === null ? null : Number.parseInt(reset, 10),
    limit: limit === null ? null : Number.parseInt(limit, 10),
  };
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
