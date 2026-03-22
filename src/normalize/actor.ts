import type { GitHubConfig } from "../config/types.js";

/**
 * C1 — Normalize GitHub actor identity and apply bot exclusion.
 *
 * **Null / missing users:** PRs or events with no `user.login` are excluded from
 * per-human contributor rollups (still counted implicitly nowhere — scoring layer
 * should not invent a login).
 */

export function normalizeLogin(
  login: string | null | undefined,
): string | null {
  if (login === undefined || login === null) return null;
  const t = login.trim();
  return t === "" ? null : t;
}

export function isBotLogin(
  login: string | null,
  botLogins: readonly string[],
): boolean {
  if (!login) return false;
  return botLogins.includes(login);
}

/** Human login suitable for cohort keys; excludes bots and null. */
export function isContributorLogin(
  login: string | null,
  botLogins: readonly string[],
): login is string {
  const n = normalizeLogin(login);
  return n !== null && !isBotLogin(n, botLogins);
}

export function contributorKey(
  login: string | null,
  cfg: Pick<GitHubConfig, "botLogins">,
): string | null {
  const n = normalizeLogin(login);
  if (n === null || isBotLogin(n, cfg.botLogins)) return null;
  return n;
}
