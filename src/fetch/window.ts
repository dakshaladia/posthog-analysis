import type { GitHubConfig } from "../config/types.js";

export interface AnalysisWindow {
  /** ISO 8601 UTC */
  since: string;
  /** ISO 8601 UTC */
  until: string;
  /** YYYY-MM-DD (UTC calendar day of `since`), for search `merged:>=` */
  sinceDate: string;
  /** YYYY-MM-DD (UTC calendar day of `until`), for search `merged:<=` */
  untilDate: string;
}

/**
 * Build [since, until] where `until` is now and `since` is `windowDays` earlier, both UTC.
 */
export function computeAnalysisWindow(cfg: GitHubConfig): AnalysisWindow {
  const until = new Date();
  const since = new Date(until.getTime());
  since.setUTCDate(since.getUTCDate() - cfg.windowDays);

  return {
    since: since.toISOString(),
    until: until.toISOString(),
    sinceDate: formatUtcDate(since),
    untilDate: formatUtcDate(until),
  };
}

function formatUtcDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
