import { DEFAULT_BOT_LOGINS } from "./default-bots.js";
import type { GitHubConfig, TimezonePolicy } from "./types.js";

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

function requireEnv(name: string): string {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") {
    throw new ConfigError(
      `Missing required environment variable: ${name}. See .env.example.`,
    );
  }
  return raw.trim();
}

function optionalEnv(name: string): string | undefined {
  const raw = process.env[name];
  if (raw === undefined) return undefined;
  const t = raw.trim();
  return t === "" ? undefined : t;
}

function parsePositiveInt(name: string, value: string): number {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n) || n <= 0) {
    throw new ConfigError(
      `Environment variable ${name} must be a positive integer; got "${value}".`,
    );
  }
  return n;
}

function parseOptionalPositiveInt(
  name: string,
  raw: string | undefined,
): number | null {
  if (raw === undefined || raw.trim() === "") return null;
  return parsePositiveInt(name, raw.trim());
}

function parseNonNegativeInt(name: string, value: string): number {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n) || n < 0) {
    throw new ConfigError(
      `Environment variable ${name} must be a non-negative integer; got "${value}".`,
    );
  }
  return n;
}

function normalizeApiBaseUrl(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new ConfigError(
      `GITHUB_API_BASE_URL is not a valid URL: "${url}".`,
    );
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new ConfigError(
      `GITHUB_API_BASE_URL must be http(s): "${url}".`,
    );
  }
  const path = parsed.pathname.replace(/\/+$/, "");
  parsed.pathname = path || "";
  return parsed.toString().replace(/\/$/, "");
}

function parseExtraBotLogins(raw: string | undefined): string[] {
  if (raw === undefined || raw.trim() === "") return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function uniqueSorted(logins: string[]): string[] {
  return [...new Set(logins)].sort((a, b) => a.localeCompare(b));
}

/**
 * Load GitHub-related configuration from the environment.
 * Call only from server-side scripts (fetch, build); never import in browser bundles.
 *
 * @throws {ConfigError} When required variables are missing or invalid.
 */
export function loadGitHubConfig(): GitHubConfig {
  const githubToken = requireEnv("GITHUB_TOKEN");

  const owner = optionalEnv("GITHUB_OWNER") ?? "PostHog";
  const repo = optionalEnv("GITHUB_REPO") ?? "posthog";

  const windowRaw = optionalEnv("WINDOW_DAYS") ?? "90";
  const windowDays = parsePositiveInt("WINDOW_DAYS", windowRaw);

  const apiBaseUrl = normalizeApiBaseUrl(
    optionalEnv("GITHUB_API_BASE_URL") ?? "https://api.github.com",
  );

  const enrichmentMaxPrs = parseOptionalPositiveInt(
    "ENRICHMENT_MAX_PRS",
    optionalEnv("ENRICHMENT_MAX_PRS"),
  );

  const graphqlPauseRaw = optionalEnv("GITHUB_GRAPHQL_PAUSE_MS");
  const graphqlPauseMs =
    graphqlPauseRaw === undefined
      ? 200
      : parseNonNegativeInt("GITHUB_GRAPHQL_PAUSE_MS", graphqlPauseRaw);

  const graphqlCooldownThresholdRaw = optionalEnv(
    "GITHUB_GRAPHQL_COOLDOWN_THRESHOLD",
  );
  const graphqlCooldownThresholdRemaining =
    graphqlCooldownThresholdRaw === undefined
      ? 100
      : parseNonNegativeInt(
          "GITHUB_GRAPHQL_COOLDOWN_THRESHOLD",
          graphqlCooldownThresholdRaw,
        );

  const graphqlCooldownRaw = optionalEnv("GITHUB_GRAPHQL_COOLDOWN_MS");
  const graphqlCooldownMs =
    graphqlCooldownRaw === undefined
      ? 2500
      : parseNonNegativeInt("GITHUB_GRAPHQL_COOLDOWN_MS", graphqlCooldownRaw);

  const extraBots = parseExtraBotLogins(optionalEnv("BOT_LOGINS_EXTRA"));
  const botLogins = uniqueSorted([...DEFAULT_BOT_LOGINS, ...extraBots]);

  const timezonePolicy: TimezonePolicy = "UTC";

  return {
    githubToken,
    owner,
    repo,
    repoFullName: `${owner}/${repo}`,
    windowDays,
    timezonePolicy,
    apiBaseUrl,
    enrichmentMaxPrs,
    graphqlPauseMs,
    graphqlCooldownThresholdRemaining,
    graphqlCooldownMs,
    botLogins,
  };
}
