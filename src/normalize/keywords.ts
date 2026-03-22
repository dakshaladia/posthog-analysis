/**
 * Keyword lists for PR/issue classification per metrics.md (repo root).
 * Single source of truth for normalize + future scoring.
 */

export const HOTFIX_KEYWORDS = [
  "hotfix",
  "urgent",
  "critical",
  "emergency",
  "rollback",
] as const;

/** Business-criticality + overlap with hotfix list where noted in metrics. */
export const CRITICAL_KEYWORDS = [
  "critical",
  "urgent",
  "high-priority",
  "high priority",
  "p0",
  "p1",
  "incident",
  "outage",
  "security",
  "vulnerability",
] as const;

/** Used for rework detection (title or body). */
export const REWORK_FIX_KEYWORDS = [
  "fix",
  "bug",
  "issue",
  "problem",
] as const;

/** Path substring hints (lowercased before match). */
export const IMPORTANT_PATH_SUBSTRINGS = [
  "core",
  "api",
  "auth",
  "payment",
  "database",
  "security",
  "migration",
  "config",
] as const;

export function normalizeHaystack(title: string, body: string | null): string {
  return `${title}\n${body ?? ""}`.toLowerCase();
}

/** True if any keyword appears as a substring (case-insensitive). */
export function haystackContainsAny(
  title: string,
  body: string | null,
  keywords: readonly string[],
): boolean {
  const h = normalizeHaystack(title, body);
  return keywords.some((k) => h.includes(k.toLowerCase()));
}

export function titleContainsRevert(title: string): boolean {
  return title.toLowerCase().includes("revert");
}

export function fileTouchesImportantPath(
  filename: string,
  substrings: readonly string[] = IMPORTANT_PATH_SUBSTRINGS,
): boolean {
  const p = filename.toLowerCase();
  return substrings.some((s) => p.includes(s.toLowerCase()));
}
