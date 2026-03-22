/**
 * All timestamps for windows and filtering use this policy (document in snapshot metadata).
 */
export type TimezonePolicy = "UTC";

export interface GitHubConfig {
  /** Fine-grained or classic PAT; never log or send to the browser. */
  githubToken: string;
  owner: string;
  repo: string;
  repoFullName: string;
  windowDays: number;
  timezonePolicy: TimezonePolicy;
  /** Normalized REST API root, no trailing slash. */
  apiBaseUrl: string;
  /** When set, only the first N merged PRs (per fetch ordering) get full enrichment. */
  enrichmentMaxPrs: number | null;
  /**
   * Sleep after each successful GraphQL response to reduce burst traffic (secondary limits).
   * 0 disables.
   */
  graphqlPauseMs: number;
  /**
   * When GraphQL `extensions.rateLimit.remaining` is below this after a call, sleep
   * {@link graphqlCooldownMs}. 0 disables proactive cooldown.
   */
  graphqlCooldownThresholdRemaining: number;
  /** Extra sleep when remaining points drop below the threshold. */
  graphqlCooldownMs: number;
  /** Logins excluded from impact cohort (bots, automation). */
  botLogins: readonly string[];
}
