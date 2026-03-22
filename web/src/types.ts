/** Mirrors `LeaderboardPayload` + nested scoring types (browser bundle; keep in sync with E). */

export interface ScorePart {
  name: string;
  weightWithinPillar: number;
  score: number;
  rationale: string;
  raw?: Record<string, number | string | boolean | null>;
}

export interface PillarResult {
  id: string;
  displayName: string;
  score: number;
  parts: ScorePart[];
}

export interface AllRawMetrics {
  shipping: Record<string, number | null>;
  ownership: Record<string, number>;
  quality: Record<string, number>;
  leverage: Record<string, number | null>;
  business: Record<string, number>;
}

export interface RankedContributor {
  rank: number;
  login: string;
  impactScore: number;
  rawMetrics: AllRawMetrics;
  pillars: {
    shipping: PillarResult;
    ownership: PillarResult;
    quality: PillarResult;
    leverage: PillarResult;
    businessCriticality: PillarResult;
  };
}

export interface LeaderboardPayload {
  schemaVersion: number;
  generatedAt: string;
  repoFullName: string;
  since: string;
  until: string;
  snapshotFetchedAt: string;
  rollupGeneratedAt: string;
  cohortNote: string;
  tieBreakDescription: string;
  topContributors: RankedContributor[];
  ranksSixToTen: RankedContributor[];
  totalContributorsRanked: number;
}
