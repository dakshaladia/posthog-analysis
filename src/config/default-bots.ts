/**
 * Baseline bot / automation logins excluded from human impact rankings.
 * Override or extend via BOT_LOGINS_EXTRA in the environment.
 * @see https://docs.github.com/en/apps/creating-github-apps/about-creating-github-apps/about-creating-github-apps
 */
export const DEFAULT_BOT_LOGINS: readonly string[] = [
  "dependabot[bot]",
  "dependabot-preview[bot]",
  "renovate[bot]",
  "renovate-bot",
  "github-actions[bot]",
  "cursor[bot]",
  "copilot-pull-request-reviewer[bot]",
];
